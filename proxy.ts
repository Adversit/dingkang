import { NextResponse, type NextRequest } from 'next/server';
import type { CookieOptions } from '@supabase/ssr';
import { isEndedSession, isOwnerAccount, isVercelWorkspace, sessionCookie, workspaceAuth } from '@/lib/platform/supabase-auth';

const userIdHeader = 'oai-authenticated-user-id';
const emailHeader = 'oai-authenticated-user-email';
const fullNameHeader = 'oai-authenticated-user-full-name';
const nameEncodingHeader = 'oai-authenticated-user-full-name-encoding';

function sessionUnavailable() {
  return NextResponse.json({ error: '暂时无法核实账号，请稍后重试。' }, {
    status: 503, headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function proxy(request: NextRequest) {
  if (!isVercelWorkspace()) return NextResponse.next();

  const requestHeaders = new Headers(request.headers);
  for (const name of [userIdHeader, emailHeader, fullNameHeader, nameEncodingHeader, 'cf-connecting-ip']) {
    requestHeaders.delete(name);
  }

  const cookieUpdates = new Map<string, {value: string; options: CookieOptions}>();
  const hasSession = request.cookies.getAll().some(({ name }) =>
    name === sessionCookie || name.startsWith(sessionCookie + '.'),
  );
  const { pathname } = request.nextUrl;
  const authRoute = pathname.startsWith('/auth/workspace') || pathname === '/signin-with-chatgpt' || pathname === '/signout-with-chatgpt';
  if (hasSession && !authRoute) {
    const sessionProbe = pathname === '/api/hub/session';
    const auth = workspaceAuth({
      getAll: () => request.cookies.getAll(),
      setAll(updates) {
        for (const { name, value, options } of updates) {
          request.cookies.set(name, value);
          cookieUpdates.set(name, {value, options});
        }
      },
    });
    if (!auth && sessionProbe) return sessionUnavailable();
    if (auth) {
      let result;
      try {
        result = await auth.auth.getUser();
      } catch (error) {
        if (sessionProbe) return sessionUnavailable();
        throw error;
      }
      const { data: { user }, error } = result;
      if (sessionProbe && error && !isEndedSession(error)) {
        return sessionUnavailable();
      }
      if (!error && isOwnerAccount(user)) {
        requestHeaders.set(userIdHeader, user.id);
        requestHeaders.set(emailHeader, user.email);
      }
    }
  }

  const cookie = request.headers.get('cookie');
  if (cookie) requestHeaders.set('cookie', cookie);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, {value, options}] of cookieUpdates) response.cookies.set(name, value, options);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets/|apps/).*)'],
};
