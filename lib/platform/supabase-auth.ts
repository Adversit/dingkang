import { createServerClient, type CookieMethodsServer, type SetAllCookies } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { AuthError, User } from '@supabase/supabase-js';

export const sessionCookie = 'workspace-auth';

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
  return Boolean(owner && user?.email_confirmed_at && user.email?.toLowerCase() === owner && (!id || id === user.id));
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

/** Supabase writes its cookie during exchange. Keep it private until the owner check passes. */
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
