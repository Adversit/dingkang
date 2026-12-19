import { chatgptConfig, workspaceAction } from './login';

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const styles = `
@font-face{font-family:Manrope;src:url('/assets/hub/fonts/manrope-latin.woff2') format('woff2');font-display:swap}
@font-face{font-family:Harbor;src:url('/assets/hub/fonts/noto-sans-sc-subset.woff2') format('woff2');font-display:swap}
*{box-sizing:border-box}
body{--bg:#0b191e;--ink:#f4faf8;--dim:#b2c4c8;--line:#46565d;--input:#13262c;--accent:#d7f957;--on-accent:#10201b;--art:url('/assets/hub/night-harbor.webp');--focus:#a6ecf0;margin:0;display:grid;grid-template-columns:55% 45%;min-height:100dvh;color:var(--ink);background:var(--bg);font:16px/1.6 Manrope,Harbor,"PingFang SC","Microsoft YaHei",sans-serif;color-scheme:dark}
body.cozy,body.classic{--ink:#1d3041;--dim:#56697a;--bg:#fcfbf7;--line:#b4bdc7;--accent:#185dac;--on-accent:#fff;--input:#fff;--focus:#1758ab;color-scheme:light}
body.cozy{--ink:#382c23;--dim:#695647;--line:#cebdac;--bg:#fffaf1;--accent:#964421;--art:url('/assets/hub/cozy/island-v2.webp');--focus:#a5530a}
body.kinetic{--bg:#080c19;--input:#10192c;--line:#414e6c;--accent:#7dd7ff;--on-accent:#061834;--art:repeating-radial-gradient(ellipse at 92% 46%,#1b3158 0,#090f21 12%,#3b84c7 12.1%,#101f42 12.4%,#080b14 23%)}
.scene{background:var(--art) center/cover no-repeat}
.classic .scene{filter:grayscale(.75);opacity:.68}
main{align-self:center;width:min(100%,490px);padding:48px clamp(28px,4.6vw,54px);margin:auto}
h1{margin:28px 0 26px;font-weight:650;font-size:clamp(28px,2.65vw,40px);line-height:1.3;letter-spacing:.01em}
label{display:block;margin:0 0 18px}
input,button{display:block;width:100%;min-height:50px;padding:12px 16px;font:inherit;line-height:1.4;border-radius:12px;color:inherit}
input{background:var(--input);border:1px solid var(--line);margin-top:6px}
button{border:0;background:var(--accent);color:var(--on-accent);font-weight:650;cursor:pointer}
button:hover{filter:brightness(1.08)}
a{color:var(--dim);text-decoration:none;display:inline-flex;min-height:44px;align-items:center;gap:8px}
a:hover{text-decoration:underline}
:focus-visible{outline:3px solid var(--focus);outline-offset:4px}
p{margin:0 0 22px;color:var(--dim)}
[role=alert]{color:inherit;border-left:3px solid var(--accent);padding:4px 12px}
.oauth{background:#fff;color:#121212;border:1px solid #a7adb1}
.note{font-size:14px;margin:10px 0 24px}
summary{cursor:pointer;min-height:44px;color:var(--dim)}
@media(max-width:760px){
 body{grid-template-columns:1fr;grid-template-rows:clamp(100px,23dvh,220px) 1fr}
 .scene{background-position:center 59%}
 main{align-self:start;padding:22px 26px 40px;margin:0 auto}
 h1{margin:12px 0 22px}
}
@media(max-height:540px){body{grid-template-columns:1fr;grid-template-rows:auto}.scene{display:none}main{padding-block:16px}h1{margin:4px 0 16px}}
`;

export function loginPage(url: URL, path: string, issue = '', status = 200, cleared = false) {
  const signout = workspaceAction(url) === 'signout';
  const provider = signout ? null : chatgptConfig(url);
  const style = new URL(path, url).searchParams.get('style') ?? '';
  const theme = ['classic', 'cozy', 'kinetic'].includes(style) ? style : 'night-harbor';
  const title = cleared ? '本机已退出' : signout ? '退出工作空间' : provider && provider.members ? '登录工作空间' : '站主登录';
  const target = escapeHtml(path);
  const guest = !signout && !cleared && !provider?.members;
  const returnField = `<input type="hidden" name="return_to" value="${target}">`;
  const oauth = provider ? `<form method="post" action="/auth/workspace?action=chatgpt">
    ${returnField}
    <button data-oai-siwc-button class="oauth" type="submit" name="consent" value="link">使用 ChatGPT 继续</button>
    <p class="note">${provider.members
      ? '用自己的 ChatGPT 登录，日历、文件和存档各自保存。继续即同意关联同一已验证邮箱的账号。'
      : '此入口供站主使用。继续即同意将同一已验证邮箱的 ChatGPT 身份关联到原账号。'}</p>
  </form>` : '';
  const fields = signout ? '<p>退出本设备上的账号，云端存档会保留。</p>' : `
    <label>邮箱<input type="email" name="email" autocomplete="username" required></label>
    <label>密码<input type="password" name="password" autocomplete="current-password" maxlength="512" required></label>`;
  return new Response(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · 丁康的工作空间</title><style>${styles}</style></head>
<body class="${theme}"><div class="scene" aria-hidden="true"></div>
<main><a href="${target}"><span aria-hidden="true">←</span>返回工作空间</a>
<h1>${title}</h1>
${issue ? `<p role="alert">${escapeHtml(issue)}</p>` : ''}
${oauth}
${guest ? '<p>当前只开放站主登录。访客可直接试玩、制作作品，并把结果下载到自己的设备。</p>' : ''}
${provider && !cleared ? '<details><summary>站主邮箱登录</summary>' : ''}
${cleared ? '' : `<form method="post" action="/auth/workspace?action=${signout ? 'signout' : 'signin'}">
${returnField}${fields}
<button type="submit">${signout ? '确认退出' : provider ? '使用邮箱登录' : '登录'}</button></form>`}
${provider && !cleared ? '</details>' : ''}
</main></body></html>`, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': `default-src 'none'; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; form-action 'self'${provider ? ' ' + provider.providerOrigin + ' https://auth.openai.com' : ''}; frame-ancestors 'self'; base-uri 'none'`,
    },
  });
}
