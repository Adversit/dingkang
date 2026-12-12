import { cookies } from 'next/headers';
import type { User } from '@supabase/supabase-js';
import { isOwnerAccount, ownerEmail } from '@/lib/platform/supabase-auth';

export const chatgptProvider = 'custom:chatgpt';
const returnCookie = '__Host-workspace-chatgpt-return';
const cookieOptions = { secure: true, httpOnly: true, sameSite: 'lax', path: '/' } as const;

// Next can preserve the incoming URL without the rewrite destination's query.
export function workspaceAction(url: URL) {
  if (url.pathname === '/signin-with-chatgpt') return 'signin';
  if (url.pathname === '/signout-with-chatgpt') return 'signout';
  return url.searchParams.get('action');
}

export function returnPath(value: string | null) {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\n\r\t]/.test(value)) return '/';
  const origin = 'https://workspace.invalid';
  const url = new URL(value, origin);
  // Check the normalized path too. Dot-segments can turn a local prefix into "//".
  if (url.origin !== origin || /^\/(?:\/|auth(?:\/|$)|api(?:\/|$)|callback|signin-with-chatgpt|signout-with-chatgpt)/i.test(url.pathname)) return '/';
  const path = url.pathname + url.search + url.hash;
  return path.length <= 2048 ? path : '/';
}

export function redirectTo(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

/** A configured callback is an explicit deployment opt-in, never derived from arbitrary Host headers. */
export function chatgptConfig(url: URL) {
  const callback = process.env.WORKSPACE_CHATGPT_CALLBACK_URL;
  const supabase = process.env.SUPABASE_URL;
  if (url.protocol !== 'https:' || callback !== url.origin + '/auth/workspace/callback') return null;
  if (!ownerEmail() || !process.env.WORKSPACE_OWNER_ID?.trim() || !supabase || !process.env.SUPABASE_PUBLISHABLE_KEY) return null;
  const provider = new URL(supabase);
  if (provider.protocol !== 'https:') return null;
  return { callback, providerOrigin: provider.origin };
}

export function isChatgptOwner(user: User | null) {
  return isOwnerAccount(user) && user.identities?.some(identity => {
    const data = identity.identity_data;
    return identity.provider === chatgptProvider && identity.user_id === user.id &&
      data?.email_verified === true && typeof data.email === 'string' && data.email.toLowerCase() === ownerEmail();
  });
}

export async function rememberReturn(path: string) {
  (await cookies()).set(returnCookie, path, { ...cookieOptions, maxAge: 600 });
}

export async function takeReturn() {
  const jar = await cookies();
  const saved = jar.get(returnCookie);
  if (!saved) return null;
  jar.set(returnCookie, '', { ...cookieOptions, maxAge: 0 });
  return returnPath(saved.value);
}
