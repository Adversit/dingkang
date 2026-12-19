import { requireUser, requireMutation, listFiles, uploadFile, json, failure, HubError } from '@/lib/hub/server';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  try {
    const owner = requireUser(req).userId;
    const params = new URL(req.url).searchParams;
    const modules = params.getAll('moduleId'), names = params.getAll('q'), cursors = params.getAll('before');
    if (modules.length > 1) throw new HubError('一次只能筛选一个模块。');
    if (names.length > 1 || cursors.length > 1) throw new HubError('请只提供一个搜索词和一个翻页位置。');
    return json(await listFiles(owner, modules[0], { q: names[0], before: cursors[0] }));
  }
  catch (error) { return failure(error); }
}
export async function POST(req: Request) {
  try { const owner = requireUser(req).userId; requireMutation(req); return json({ file: await uploadFile(req, owner) }, 201); }
  catch (error) { return failure(error); }
}
