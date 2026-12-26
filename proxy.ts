import { NextResponse, type NextRequest } from 'next/server';
import type { CookieOptions } from '@supabase/ssr';
import { chatgptConfig, isEndedSession, isVercelWorkspace, sessionCookie, workspaceAccount, workspaceAuth } from '@/lib/platform/supabase-auth';

const userIdHeader = 'oai-authenticated-user-id';
const emailHeader = 'oai-authenticated-user-email';
const fullNameHeader = 'oai-authenticated-user-full-name';
const nameEncodingHeader = 'oai-authenticated-user-full-name-encoding';

// Only audited routes may see a member identity. New billing and administrative
// endpoints remain private until their data and cost boundaries are reviewed.
const privateDataRoutes = new Set([
  '/api/hub/session', '/api/hub/health',
  '/api/hub/calendar', '/api/hub/export', '/api/hub/import', '/api/hub/files',
  '/api/m/wandeng-evening/state', '/api/m/wandeng-evening/action',
]);

function privateDataRoute(path: string) {
  return privateDataRoutes.has(path) || /^\/api\/hub\/(files|state)\/[a-z0-9-]+$/.test(path) ||
    /^\/api\/games\/[a-z0-9-]+\/state$/.test(path);
}

function memberRoute(path: string) {
  return privateDataRoute(path) || ['/api/hub/catalog', '/api/games', '/api/hub/feedback', '/api/hub/feedback/session'].includes(path) ||
    /^\/api\/(campus|games\/jlu-campus)\/[a-zA-Z0-9_/-]+$/.test(path);
}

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
  const { pathname, searchParams } = request.nextUrl;
  const sessionProbe = pathname === '/api/hub/session';
  const publicDisplay = pathname === '/meet' || (
    pathname === '/' && searchParams.get('space') === 'portfolio' &&
    searchParams.get('view') === 'show' && !searchParams.has('app')
  );
  let denied = false;
  const authRoute = pathname.startsWith('/auth/workspace') || pathname === '/signin-with-chatgpt' || pathname === '/signout-with-chatgpt';
  if (hasSession && !authRoute && !publicDisplay) {
    const auth = workspaceAuth({
      getAll: () => request.cookies.getAll(),
      setAll(updates) {
        for (const { name, value, options } of updates) {
          request.cookies.set(name, value);
          cookieUpdates.set(name, {value, options});
        }
      },
    });
    // A transient verification failure must not trigger the clients' signed-out cleanup.
    const needsIdentity = privateDataRoute(pathname);
    if (!auth && needsIdentity) return sessionUnavailable();
    if (auth) {
      let result;
      try {
        result = await auth.auth.getUser();
      } catch (error) {
        if (needsIdentity) return sessionUnavailable();
        throw error;
      }
      const { data: { user }, error } = result;
      if (needsIdentity && error && !isEndedSession(error)) {
        return sessionUnavailable();
      }
      const account = !error && workspaceAccount(user, request.nextUrl);
      if (account && (account.owner || memberRoute(pathname))) {
        requestHeaders.set(userIdHeader, account.id);
        requestHeaders.set(emailHeader, account.email);
      } else if (account && pathname.startsWith('/api/')) {
        denied = true;
      }
    }
  }

  const cookie = request.headers.get('cookie');
  if (cookie) requestHeaders.set('cookie', cookie);
  const response = denied
    ? NextResponse.json({error: '此功能仅向站主开放。'}, {status: 403, headers: {'Cache-Control': 'private, no-store'}})
    : NextResponse.next({ request: { headers: requestHeaders } });
  if (sessionProbe) {
    response.headers.set('X-Workspace-Login', chatgptConfig(request.nextUrl)?.members ? 'chatgpt' : 'owner');
  }
  for (const [name, {value, options}] of cookieUpdates) response.cookies.set(name, value, options);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets/|apps/).*)'],
};
