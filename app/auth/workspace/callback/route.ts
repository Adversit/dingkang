import { isVercelWorkspace, pendingWorkspaceLogin, workspaceAccount } from '@/lib/platform/supabase-auth';
import { chatgptConfig, redirectTo, takeReturn } from '../login';
import { loginPage } from '../screen';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!isVercelWorkspace() || !chatgptConfig(url)) return new Response(null, { status: 404 });
  const path = await takeReturn();
  const code = url.searchParams.get('code');
  if (!path || !code || url.searchParams.has('error')) {
    return loginPage(url, path ?? '/', '授权已取消或过期，请重新登录。', 400);
  }

  try {
    const { client, commit } = await pendingWorkspaceLogin();
    if (!client) return loginPage(url, path, '登录服务正在配置。', 503);
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error || !data.session) return loginPage(url, path, '授权未完成，请重新登录。', 401);
    if (!workspaceAccount(data.user, url, 'chatgpt')) return loginPage(url, path, '无法确认账号归属，请核对登录方式。', 403);
    commit();
    return redirectTo(path);
  } catch {
    return loginPage(url, path, '暂时无法完成授权，可使用邮箱登录。', 503);
  }
}
