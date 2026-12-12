import { cookies } from 'next/headers';
export { chatgptConfig, chatgptProvider } from '@/lib/platform/supabase-auth';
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
