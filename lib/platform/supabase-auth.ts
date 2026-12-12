import { createServerClient, type CookieMethodsServer, type SetAllCookies } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { AuthError, User } from '@supabase/supabase-js';

export const sessionCookie = 'workspace-auth';
export const chatgptProvider = 'custom:chatgpt';
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
type Site = Pick<URL, 'origin' | 'protocol'>;

export function isVercelWorkspace() {
  return process.env.WORKSPACE_TARGET === 'vercel' || process.env.VERCEL === '1';
}

export function ownerEmail() {
  return process.env.WORKSPACE_OWNER_EMAIL?.trim().toLowerCase();
}

export function workspaceAuth(cookieMethods: CookieMethodsServer) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !ownerEmail()) return null;
  return createServerClient(url, key, {
    cookies: cookieMethods,
    cookieOptions: {
      name: sessionCookie,
      secure: new URL(url).protocol === 'https:' && process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    },
  });
}

export function isOwnerAccount(user: User | null | undefined): user is User & {email: string} {
  const owner = ownerEmail();
  const id = process.env.WORKSPACE_OWNER_ID?.trim();
  if (process.env.WORKSPACE_CHATGPT_MEMBERS === 'true' && !uuid.test(id ?? '')) return false;
  return Boolean(owner && user?.email_confirmed_at && user.email?.toLowerCase() === owner && (!id || id === user.id));
}

/** Only the explicitly configured site may begin, accept or reuse public OAuth sessions. */
export function chatgptConfig(site: Site) {
  const callback = process.env.WORKSPACE_CHATGPT_CALLBACK_URL;
  const supabase = process.env.SUPABASE_URL;
  if (site.protocol !== 'https:' || callback !== site.origin + '/auth/workspace/callback') return null;
  if (!ownerEmail() || !uuid.test(process.env.WORKSPACE_OWNER_ID?.trim() ?? '') ||
    !supabase || !URL.canParse(supabase) || !process.env.SUPABASE_PUBLISHABLE_KEY) return null;
  const provider = new URL(supabase);
  if (provider.protocol !== 'https:') return null;
  return {callback, providerOrigin: provider.origin, members: process.env.WORKSPACE_CHATGPT_MEMBERS === 'true'};
}

/** Supabase owns the external subject → account mapping. Never infer it from user_metadata. */
export function workspaceAccount(user: User | null, site: Site, source: 'session' | 'chatgpt' = 'session') {
  if (!user?.email || !user.email_confirmed_at || !uuid.test(user.id)) return null;
  const owner = isOwnerAccount(user);
  if (!owner || source === 'chatgpt') {
    const config = chatgptConfig(site);
    if (!config) return null;
    const email = user.email.toLowerCase();
    if (!owner && (!config.members || user.id === process.env.WORKSPACE_OWNER_ID?.trim() ||
      email === ownerEmail() || email === process.env.FEEDBACK_OWNER_EMAIL?.trim().toLowerCase() ||
      user.identities?.length !== 1)) return null;
    const identities = user.identities?.filter(identity => identity.provider === chatgptProvider);
    if (identities?.length !== 1) return null;
    const [identity] = identities;
    const claims = identity.identity_data;
    if (identity.user_id !== user.id || typeof identity.id !== 'string' || !identity.id.trim() ||
      claims?.email_verified !== true || typeof claims.email !== 'string' || claims.email.toLowerCase() !== email) return null;
  }
  return {id: user.id, email: user.email, owner};
}

const endedSessionCodes = new Set([
  'bad_jwt', 'session_not_found', 'session_expired', 'refresh_token_not_found', 'refresh_token_already_used',
]);

export function isEndedSession(error: AuthError) {
  return error.name === 'AuthSessionMissingError' || endedSessionCodes.has(error.code ?? '');
}

export async function serverWorkspaceAuth() {
  const jar = await cookies();
  return workspaceAuth({
    getAll: () => jar.getAll(),
    setAll(updates) {
      for (const { name, value, options } of updates) jar.set(name, value, options);
    },
  });
}

/** Supabase writes its cookie during exchange. Commit only after checking the workspace identity. */
export async function pendingWorkspaceLogin() {
  const jar = await cookies();
  const pending: Parameters<SetAllCookies>[0] = [];
  const client = workspaceAuth({
    getAll: () => jar.getAll(),
    setAll(updates) { pending.push(...updates); },
  });
  return {
    client,
    commit() {
      for (const { name, value, options } of pending) jar.set(name, value, options);
    },
  };
}
