import { requireUser, requireMutation, listFiles, uploadFile, json, failure, HubError } from '@/lib/hub/server';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  try {
    const owner = requireUser(req).userId;
    const modules = new URL(req.url).searchParams.getAll('moduleId');
    if (modules.length > 1) throw new HubError('一次只能筛选一个模块。');
    return json(await listFiles(owner, modules[0]));
  }
  catch (error) { return failure(error); }
}
export async function POST(req: Request) {
  try { const owner = requireUser(req).userId; requireMutation(req); return json({ file: await uploadFile(req, owner) }, 201); }
  catch (error) { return failure(error); }
}
