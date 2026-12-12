/** This URL is native on Sites and rewritten to the workspace form on Vercel. */
export function moduleSignInPath(moduleId: string) {
  return '/signin-with-chatgpt?return_to=' + encodeURIComponent('/?app=' + encodeURIComponent(moduleId));
}
