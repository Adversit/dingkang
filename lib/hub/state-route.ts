import { moduleById } from './catalog';
import {
  failure, HubError, json, moduleId, readJson, readState, readStateRevision,
  requireMutation, requireUser, stateHistory, writeState,
} from './server';

type StateParams = { moduleId: string } | { gameId: string };
type Context = { params: Promise<StateParams> };

/** Route params come from the router. Query keys and bodies cannot change the target. */
function resolveModule(params: StateParams) {
  if ('moduleId' in params) return moduleId(params.moduleId);
  if (params.gameId === 'jlu-campus') {
    throw new HubError('吉大校园漫游使用 /api/games/jlu-campus/* 多人接口。', 400);
  }
  const id = moduleId(params.gameId);
  if (moduleById(id)?.category !== 'games') throw new HubError('未知游戏模块。', 404);
  return id;
}

export async function GET(request: Request, context: Context) {
  try {
    const owner = requireUser(request).userId;
    const id = resolveModule(await context.params);
    const query = new URL(request.url).searchParams;
    const history = query.getAll('history');
    const revisions = query.getAll('revision');
    if (history.length + revisions.length > 1) throw new HubError('请只指定一次历史列表或版本号。');
    if (history.length) {
      if (history[0] !== '1') throw new HubError('查询历史列表请使用 history=1。');
      return json(await stateHistory(owner, id));
    }
    if (!revisions.length) return json(await readState(owner, id));
    const [revision] = revisions;
    if (!/^\d+$/.test(revision)) throw new HubError('版本号无效。');
    return json(await readStateRevision(owner, id, Number(revision)));
  } catch (error) {
    return failure(error);
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const owner = requireUser(request).userId;
    requireMutation(request);
    const id = resolveModule(await context.params);
    const query = new URL(request.url).searchParams;
    if (query.has('history') || query.has('revision')) throw new HubError('历史版本只读。请携带当前版本号保存。');
    return json(await writeState(owner, id, await readJson(request)));
  } catch (error) {
    return failure(error);
  }
}
