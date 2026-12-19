import type {conversations, memories, pages, preferences, runs} from '../db/schema';
import type {MODES, Msg as ContextMessage} from '../lib/context';
import type {providerStatus} from '../lib/provider';

export type Tab = 'today' | 'chat' | 'journal' | 'settings';
export type Mode = typeof MODES[number];
export type Msg = ContextMessage & {id: string; conversation?: string; partial?: boolean};
export type Conversation = Pick<typeof conversations.$inferSelect, 'id' | 'created' | 'title' | 'mood'> & {mode: Mode};
type Page = Pick<typeof pages.$inferSelect, 'id' | 'date' | 'mood' | 'title' | 'content' | 'sources'>;
type Memory = Pick<typeof memories.$inferSelect, 'id' | 'type' | 'topic' | 'content' | 'sources' | 'expires' | 'updated'>;
type Run = Pick<typeof runs.$inferSelect, 'id' | 'status' | 'model' | 'duration'> & {
  input_tokens: number | null;
  output_tokens: number | null;
};

// handleState returns SQL column names. Keep the wire names for preference edits and exports.
type Preferences = Pick<typeof preferences.$inferSelect, 'history' | 'memory' | 'consent' | 'nickname' | 'tone'> & {
  owner?: string;
  reply_length: string;
};
export type EveningState = {
  preferences: Preferences;
  memories: Memory[];
  pages: Page[];
  conversations: Conversation[];
  messages: Msg[];
  runs: Run[];
  provider: Pick<ReturnType<typeof providerStatus>, 'configured' | 'model'>;
  exported_at?: string;
};
export const empty: EveningState = {
  preferences: {history: 1, memory: 1, consent: 0, nickname: '', tone: 'warm', reply_length: 'normal'},
  memories: [], pages: [], conversations: [], messages: [], runs: [],
  provider: {configured: false, model: null},
};

type DeleteKind = 'memory' | 'page' | 'conversation';
export type Action =
  | {action: 'page.save'; id: string; date: string; title: string; content: string; sources: string[]; mood: string}
  | {action: 'memory.save'; id?: string; type: string; topic: string; content: string; sources: string[]; expires: string | null; confirmed: true}
  | {action: 'delete.all'; confirmation: string}
  | {action: 'run.cancel'; requestId: string}
  | {action: 'memory.delete'; id: string; full: boolean}
  | {action: 'page.delete' | 'conversation.delete'; id: string}
  | {action: 'settings'; nickname: string; tone: string; replyLength: string; consent: boolean; memory: boolean; history: boolean};

export type Modal =
  | {kind: 'page'; data?: Partial<Page>; sources?: string[]}
  | {kind: 'memory'; data?: Partial<Memory>; sources?: string[]}
  | {kind: 'sources'; data: Memory}
  | {kind: 'delete'; data: {kind: DeleteKind; id: string}}
  | {kind: 'all' | 'privacy'};

export type StreamEvent =
  | {type: 'meta'; conversation: string | null; userMessage: string; assistantMessage: string}
  | {type: 'delta'; delta: string}
  | {type: 'done'}
  | {type: 'error'; code: string};

export function editorFor(modal?: Modal, today = '', mood = '') {
  const memory = modal?.kind === 'memory' ? modal.data : undefined;
  const page = modal?.kind === 'page' ? modal.data : undefined;
  return {
    id: memory?.id ?? page?.id ?? '',
    title: page?.title || '给今天留一页',
    date: page?.date || today,
    mood: page ? page.mood ?? '' : mood,
    type: memory?.type || '偏好',
    topic: memory?.topic || '',
    expires: memory?.expires?.slice(0,10) ?? '',
    content: memory?.content ?? page?.content ?? '',
    sources: (modal?.kind === 'memory' || modal?.kind === 'page') ? modal.sources ?? [] : [],
    confirmation: '',
    full: false,
  };
}

export function viewFrom(params: URLSearchParams): Tab {
  const view = params.get('view');
  if (view === 'settings' || view === 'journal' || view === 'chat') return view;
  return 'today';
}

export async function readReply(response: Response): Promise<Record<string, unknown>> {
  if (response.status === 401) throw Error('AUTH_REQUIRED');
  if (response.status === 403) throw Error('ACCESS_DENIED');
  const data = await response.json() as Record<string, unknown> | null;
  if (!data || !response.ok) throw Error(typeof data?.error === 'string' ? data.error : 'STORAGE_UNAVAILABLE');
  return data;
}

export function sourceIds(raw: string): string[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.some(id => typeof id !== 'string')) throw Error('STORAGE_UNAVAILABLE');
  return value;
}

export async function readState(response: Response, account?: string | null): Promise<EveningState> {
  const state = await readReply(response) as Partial<EveningState>;
  const prefs = state.preferences;
  if (!prefs || typeof state.provider?.configured !== 'boolean' ||
      ![prefs.history, prefs.memory, prefs.consent].every(flag => flag === 0 || flag === 1) ||
      ![state.pages, state.memories, state.conversations, state.messages, state.runs].every(Array.isArray)) {
    throw Error('STORAGE_UNAVAILABLE');
  }
  if (prefs.owner && account && prefs.owner !== account) throw Error('AUTH_REQUIRED');
  const full = state as EveningState;
  // A damaged source list must never turn into an uncredited excerpt during editing.
  for (const record of [...full.pages, ...full.memories]) sourceIds(record.sources);
  return full;
}
