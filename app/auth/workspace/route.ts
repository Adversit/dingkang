import {
  isEndedSession, isOwnerAccount, isVercelWorkspace, ownerEmail, pendingWorkspaceLogin, serverWorkspaceAuth, workspaceAccount,
} from '@/lib/platform/supabase-auth';
import { chatgptConfig, chatgptProvider, redirectTo, rememberReturn, returnPath, workspaceAction } from './login';
import { loginPage } from './screen';

export const dynamic = 'force-dynamic';

const unavailable = '账号服务暂时不可用，请稍后重试。';
const invalid = '邮箱或密码无效。';

export async function GET(request: Request) {
  if (!isVercelWorkspace()) return new Response(null, { status: 404 });
  const url = new URL(request.url);
  const path = returnPath(url.searchParams.get('return_to'));
  const signout = workspaceAction(url) === 'signout';
  const client = await serverWorkspaceAuth();
  if (!client) return loginPage(url, path, '登录服务正在配置。', 503);

  try {
    const { data, error } = await client.auth.getUser();
    if (error && !isEndedSession(error)) return loginPage(url, path, unavailable, 503);
    if (Boolean(!error && workspaceAccount(data.user, url)) !== signout) return redirectTo(path);
    return loginPage(url, path);
  } catch {
    return loginPage(url, path, unavailable, 503);
  }
}

async function logout(url: URL, path: string) {
  const client = await serverWorkspaceAuth();
  if (!client) return loginPage(url, path, unavailable, 503);
  const { error } = await client.auth.signOut({ scope: 'local' });
  const checked = await client.auth.getUser();
  if (checked.data.user || (checked.error && !isEndedSession(checked.error))) {
    return loginPage(url, path, '暂时无法确认退出，请重试。', 503);
  }
  if (error && !isEndedSession(error)) return loginPage(url, path, '服务器尚未确认撤销此次会话。', 503, true);
  return redirectTo(path);
}

export async function POST(request: Request) {
  if (!isVercelWorkspace()) return new Response(null, { status: 404 });
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/x-www-form-urlencoded') {
    return new Response(null, { status: 415 });
  }

  const form = await request.formData();
  const path = returnPath(String(form.get('return_to') ?? ''));
  const action = workspaceAction(url);
  try {
    if (action === 'signout') return await logout(url, path);
    const { client, commit } = await pendingWorkspaceLogin();
    if (!client) return loginPage(url, path, '登录服务正在配置。', 503);

    if (action === 'chatgpt') {
      const config = chatgptConfig(url);
      if (!config || form.get('consent') !== 'link') return loginPage(url, path, '请使用下方可用的登录方式。', 400);
      const { data, error } = await client.auth.signInWithOAuth({
        provider: chatgptProvider,
        options: { redirectTo: config.callback, skipBrowserRedirect: true },
      });
      if (error || !data.url) return loginPage(url, path, unavailable, 503);
      const destination = new URL(data.url);
      if (destination.origin !== config.providerOrigin || destination.pathname !== '/auth/v1/authorize' ||
          destination.searchParams.get('provider') !== chatgptProvider ||
          destination.searchParams.get('redirect_to') !== config.callback) return loginPage(url, path, unavailable, 503);
      await rememberReturn(path);
      commit();
      return redirectTo(destination.href);
    }

    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const password = String(form.get('password') ?? '');
    if (email !== ownerEmail() || !password || password.length > 512) return loginPage(url, path, invalid, 401);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error && (!error.status || error.status >= 500 || error.status === 429)) return loginPage(url, path, unavailable, 503);
    if (error || !data.session || !isOwnerAccount(data.user)) return loginPage(url, path, invalid, 401);
    commit();
    return redirectTo(path);
  } catch {
    return loginPage(url, path, unavailable, 503);
  }
}
