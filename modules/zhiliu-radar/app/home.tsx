'use client';
import { moduleSignInPath } from '@/lib/hub/auth-path';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FileText,
  LoaderCircle,
  Download,
  Plus,
  Radar,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  shanghaiDate,
  type Event,
  type Source,
} from '@/modules/zhiliu-radar/lib/domain';

import {downloadText, useDraftGuard} from '@/components/tool-draft';
import {Press, PressActions, PressInput, PressLead, PressMark, usePressDesk} from './press';
import {clipEvent, digestInfo, pressMarkdown, type DigestRow} from '../lib/press';

type View = 'feed' | 'digests' | 'sources';
type Access = 'guest' | 'restricted';
type Snapshot = {
  events:Event[]; sources:Source[]; digests:DigestRow[];
  today?:string; model?:{connected:boolean};
};
type SourceInput = Pick<Source,'name'|'url'|'kind'|'category'|'quality'> & {official:boolean};
type Actions = {
  'model-summary':{itemId:string};
  'digest-create':{date:string;count:number};
  'digest-save':{id:string;content:string};
  'source-import-aihot':Record<string,never>;
  'source-add':{source:SourceInput};
  'source-test':{source:SourceInput};
  'source-toggle':{id:string;enabled:boolean};
  feedback:{id:string;kind:'saved'|'read'|'useful';active:boolean};
};
type ActionResult = {message?:string;error?:string;count?:number};
type Collection = ActionResult & (
  {busy:true} | {busy?:false;inserted:number;completedSources:number;totalSources:number;hasMore:boolean;cycleId?:string}
);

const radarPath = '/api/m/zhiliu-radar/radar';
async function readSnapshot(signal?:AbortSignal):Promise<Snapshot | Access> {
  const response = await fetch(radarPath,{cache:'no-store',signal});
  if (response.status===401) return 'guest';
  if (response.status===403) return 'restricted';
  const json:Snapshot & {error?:string} = await response.json();
  if (!response.ok || !Array.isArray(json.events) || !Array.isArray(json.sources) || !Array.isArray(json.digests)) {
    throw new Error(json.error || '暂时无法读取知流数据，请稍后重试。');
  }
  return json;
}

const NO_EVENTS:Event[]=[];
const NO_DIGESTS:DigestRow[]=[];

const CATEGORY_BADGE: Record<string, string> = {
  'AI 产品': 'badge-purple',
  'Agent 工程': 'badge-blue',
  '软件工程': 'badge-emerald',
  '北京招聘': 'badge-amber',
  '一人公司': 'badge-rose',
};

function makeReqId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), x =>
    x.toString(16).padStart(2, '0'),
  ).join('');
}

function formatPubDate(iso: string | null | undefined, today: string): string {
  if (!iso) return '近期';
  const d = shanghaiDate(iso);
  if (d === today) {
    return (
      '今天 ' +
      new Date(iso).toLocaleTimeString('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    );
  }
  return d.slice(5).replace('-', '月') + '日';
}

export default function Home() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [view, setView] = useState<View>('feed');
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState<Access | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [delivered, setDelivered] = useState('');
  const [busy, setBusy] = useState('');
  const [collectProgress, setCollectProgress] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Feed filters
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('全部');
  const [filterMode, setFilterMode] = useState<'today' | 'all' | 'saved' | 'unread'>('today');
  const [summaryItemId, setSummaryItemId] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Digest state
  const [selectedDigestId, setSelectedDigestId] = useState<string>('');
  const [digestDraft, setDigestDraft] = useState<string>('');
  const [editingDigest, setEditingDigest] = useState(false);

  // New source form
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceCategory, setSourceCategory] = useState<string>(CATEGORIES[0]);

  const applySnapshot = useCallback((value:Snapshot | Access, initialize:boolean) => {
    if (typeof value === 'string') {
      setAccess(value);
      setData(null);
      return;
    }
    setData(value);
    if (initialize && value.digests.length) {
      setSelectedDigestId(value.digests[0].id);
      setDigestDraft(value.digests[0].content);
    }
    return value;
  },[]);

  async function load() {
    return applySnapshot(await readSnapshot(), !selectedDigestId);
  }

  useEffect(() => {
    const request = new AbortController();
    readSnapshot(request.signal)
      .then(value => { if (!request.signal.aborted) applySnapshot(value,true); })
      .catch(error => {
        if (!request.signal.aborted) setError(error instanceof Error ? error.message : '加载失败');
      })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return ()=>request.abort();
  }, [applySnapshot]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  async function act<A extends keyof Actions>(action:A, payload:Actions[A], notice:string) {
    if (busy) return null;
    if (action==='model-summary' && !window.confirm('向已连接的模型提交这条内容并生成摘要？可能产生模型费用。')) return null;
    setBusy(action);
    if ('itemId' in payload) setSummaryItemId(payload.itemId);
    setError('');
    try {
      const res = await fetch(radarPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, requestId: makeReqId(), ...payload }),
      });
      if (res.status === 401 || res.status === 403) {
        setError(res.status === 401 ? '登录已失效，请复制未保存的编辑后重新登录。' : '当前账号无权执行此操作。');
        return null;
      }
      const result:ActionResult = await res.json();
      if (!res.ok) throw new Error(result.error || '请求未完成');
      const fresh = await load();
      setToast(action==='source-test' && typeof result.count==='number' ?
        notice+' · 识别 '+result.count+' 条' : result.message || notice);
      return { result, fresh };
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败');
      return null;
    } finally {
      setBusy('');
      setSummaryItemId('');
    }
  }

  async function ingestAll() {
    if (busy) return;
    setBusy('ingest');
    setError('');
    setCollectProgress('正在连接信源…');
    let cycleId: string | undefined;
    let inserted = 0;
    try {
      for (let batch = 0; batch < 80; batch++) {
        const res = await fetch(radarPath, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: batch === 0 && !data?.sources?.length ? 'initialize' : 'ingest',
            requestId: makeReqId(),
            cycleId,
          }),
        });
        if (res.status === 401 || res.status === 403) return applySnapshot(res.status===403?'restricted':'guest',false);
        const r:Collection = await res.json();
        if (!res.ok) throw new Error(r.error || '采集失败');
        if (r.busy) {
          setToast(r.message || '后台正在采集');
          break;
        }
        inserted += r.inserted || 0;
        setCollectProgress(`正在采集 (${r.completedSources || 0}/${r.totalSources || 0})`);
        if (!r.hasMore) {
          setToast(`采集完成 · 新增 ${inserted} 条资讯`);
          break;
        }
        cycleId = r.cycleId;
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '采集中断，可稍后重试');
      await load().catch(() => {});
    } finally {
      setBusy('');
      setCollectProgress('');
    }
  }

  const events: Event[] = data?.events || NO_EVENTS;
  const sources: Source[] = data?.sources || [];
  const digests = useMemo(()=>(data?.digests || NO_DIGESTS).map(digestInfo),[data]);
  const today: string = data?.today || shanghaiDate();

  const native = useMemo(()=>picked.flatMap(id => {
    const event = events.find(item=>item.id===id);
    return event ? [clipEvent(event)] : [];
  }),[events,picked]);
  const desk = usePressDesk(native);
  const selectedArticles = desk.selected;
  const headline = desk.title.trim() || '知流选读 · '+today;
  const undelivered = !!desk.error || (!!selectedArticles.length &&
    pressMarkdown(headline,selectedArticles,desk.sample,desk.lead)!==delivered);

  function clearSelection() {
    if (undelivered && (desk.modified || desk.material) &&
        !window.confirm('这份选编还有未导出的修改，确定清空吗？')) return;
    setPicked([]);
    desk.clear();
    setDelivered('');
  }

  const filteredEvents = useMemo(() => {
    return events
      .filter(e => {
        if (filterMode === 'today' && (!e.latest || shanghaiDate(e.latest) !== today)) return false;
        if (category !== '全部' && e.category !== category) return false;
        if (filterMode === 'saved' && !e.feedback.includes('saved')) return false;
        if (filterMode === 'unread' && e.feedback.includes('read')) return false;
        if (query.trim()) {
          const text = (
            e.displayTitle +
            ' ' +
            e.summary +
            ' ' +
            e.items.flatMap(i => i.sources.map(s => s.name)).join(' ')
          ).toLowerCase();
          if (!text.includes(query.trim().toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => b.score - a.score);
  }, [events, category, filterMode, query, today]);

  const activeEvent = useMemo(
    () => events.find(e => e.id === selectedId) || null,
    [events, selectedId],
  );

  const activeDigest = useMemo(
    () => digests.find(d => d.id === selectedDigestId) || digests[0] || null,
    [digests, selectedDigestId],
  );

  const changed = !!activeDigest && digestDraft !== (activeDigest.content || '');
  useDraftGuard(changed || undelivered);
  function confirmReplace() {
    return !changed || window.confirm('这份简报有未保存的编辑。确定切换吗？');
  }

  function toggleFeedback(e: Event, kind: 'saved' | 'read' | 'useful') {
    const active = !e.feedback.includes(kind);
    void act(
      'feedback',
      { id: e.id, kind, active },
      active ? (kind === 'saved' ? '已加入收藏' : '已标记') : '已取消标记',
    );
  }

  const brand = <div className="zl-brand-group">
    <span className="zl-brand-icon"><Radar size={22} /></span>
    <h1>知流</h1>
  </div>;

  if (access) return <Press restricted={access === 'restricted'}/>;
  if (!data) {
    return <div className="zl-shell">
      <header className="zl-header">{brand}</header>
      <main className="zl-main">
        <section className="zl-empty-card zl-access" role={loading ? 'status' : 'alert'}>
          {loading ? <>
            <LoaderCircle size={28} className="spin" />
            <h2>正在读取情报…</h2>
          </> : <>
            <AlertCircle size={32} />
            <h2>暂时无法读取情报</h2>
            <p>请检查网络连接后重试。</p>
            <button type="button" className="zl-btn" onClick={() => window.location.reload()}>重新连接</button>
          </>}
        </section>
      </main>
    </div>;
  }

  return (
    <div className="zl-shell">
      <header className="zl-header">
        {brand}

        <nav className="zl-tabs" aria-label="知流主视图">
          {([['today','今日精选'],['all','全部情报'],['saved','收藏夹'],['sources','信源管理']] as const).map(([id,label]) => {
            const active = id === 'sources' ? view === 'sources' : view === 'feed' && filterMode === id;
            return <button type="button" key={id} aria-pressed={active} className={active?'active':''} onClick={() => {
              if (id === 'sources') setView('sources'); else {setFilterMode(id);setView('feed');}
            }}>{label}</button>;
          })}
        </nav>

        <div className="zl-actions"><button type="button" className="zl-btn" aria-pressed={view === 'digests'} onClick={() => setView('digests')}><FileText size={16}/>每日简报</button>
          {view === 'feed' && !!events.length &&
          <button
            type="button"
            className="zl-btn primary"
            disabled={!!busy}
            onClick={ingestAll}
          >
            {busy === 'ingest' ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <RefreshCw size={16} />
            )}
            <span>{busy === 'ingest' ? collectProgress || '采集中…' : '更新情报'}</span>
          </button>}
        </div>
      </header>

      <main className="zl-main">
        {error && (
          <div className="zl-alert" role="alert">
            <AlertCircle size={18} />
            <span>
              {error}
              {error.includes('登录') && (
                <>
                  {' '}
                  ·{' '}
                  <a href={moduleSignInPath('zhiliu-radar')} target="_top">
                    登录工作空间
                  </a>
                </>
              )}
            </span>
            <button type="button" onClick={() => setError('')} aria-label="关闭提示">
              <X size={16} />
            </button>
          </div>
        )}

        {/* 视图 1：情报流 */}
        {view === 'feed' && (
          <div className="zl-feed-container">
            <div className="zl-frontpage">
              <h2>{filterMode === 'saved' ? '收藏夹' : filterMode === 'unread' ? '未读' : filterMode === 'today' ? '今日精选' : '全部情报'}</h2>
              <div className="zl-date"><PressMark/><time dateTime={today}>{today}</time></div>
            </div>
            <details className="zl-local-upload">
              <summary>加入本地稿件{desk.material && ' · '+(desk.error?'检查格式':desk.format)}</summary>
              <PressInput desk={desk}/>
              {!!desk.omit.length && <button className="zl-btn" type="button" onClick={desk.restore}>恢复移除的本地稿件</button>}
            </details>
            {selectedArticles.length>0 && <section className="zl-feed-clips" aria-label="选编简报">
              <details className="zl-edition">
                <summary>调整顺序与摘要</summary>
                <label>简报标题<input value={desk.title} placeholder={headline} maxLength={80}
                  onChange={e=>desk.setTitle(e.target.value)}/></label>
                <PressLead desk={desk}/>
                {selectedArticles.map((item,i)=><section key={item.key}>
                  <strong>{i+1}. {item.title}</strong>
                  <div className="zl-sort">
                    <button type="button" disabled={i===0} onClick={()=>desk.move(i,i-1)}
                      aria-label={'上移第'+(i+1)+'条'}><ArrowUp size={18}/></button>
                    <button type="button" disabled={i===selectedArticles.length-1} onClick={()=>desk.move(i,i+1)}
                      aria-label={'下移第'+(i+1)+'条'}><ArrowDown size={18}/></button>
                    <button type="button" aria-label={'移除第'+(i+1)+'条'}
                      onClick={()=>{
                        if (item.lines?.length) desk.removeLocal(item);
                        setPicked(picked.filter(id=>id!==item.key));
                      }}><X size={18}/></button>
                  </div>
                  <textarea aria-label={'第'+(i+1)+'条摘要'} rows={2} value={item.summary}
                    onChange={e=>desk.edit(item.key,e.target.value)}/>
                  <small>{item.sources.map(url=>new URL(url).hostname).join(' · ') || '未附链接'}</small>
                </section>)}
                <p>调整仅用于本次导出，保留原始情报。</p>
                <button type="button" className="zl-btn" onClick={clearSelection}>清空选择</button>
              </details>
              <PressActions title={headline} lead={desk.lead} selected={desk.error?[]:selectedArticles} sample={desk.sample} onDelivered={setDelivered}/>
            </section>}
            <details className="zl-toolbar-card"><summary>搜索与筛选</summary>
              <div className="zl-category-pills" role="tablist" aria-label="情报分类">
                {['全部', ...CATEGORIES].map(cat => (
                  <button
                    key={cat}
                    type="button"
                    className={category === cat ? 'active' : ''}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="zl-filter-row">
                <label className="zl-search">
                  <Search size={17} />
                  <input
                    type="text"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="搜索模型、Agent、工具或来源名称…"
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery('')} aria-label="清除搜索">
                      <X size={15} />
                    </button>
                  )}
                </label>

                <button className="zl-btn" aria-pressed={filterMode === 'unread'} onClick={() => setFilterMode(filterMode === 'unread' ? 'all' : 'unread')}>只看未读</button>
              </div>
            </details>

            {loading || busy === 'ingest' ? (
              <div className="zl-empty-card" role="status"><h3>{busy ? collectProgress : '正在同步情报…'}</h3><div className="zl-skeleton" aria-hidden="true"/>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="zl-empty-card">
                <Radar size={36} />
                <h3>{sources.length === 0 ? '还没有配置情报信源' : '当前筛选下暂无情报'}</h3>
                <p>
                  {sources.length === 0
                    ? '点击下方按钮一键导入精选 AI 信源并抓取最新动态。'
                    : '可以切换分类筛选，或点击右上角「更新情报」。'}
                </p>
                <div className="zl-empty-actions">
                  {!events.length ? <button type="button" className="zl-btn primary" disabled={!!busy} onClick={ingestAll}><Sparkles size={16}/>一键接入推荐信源并立即采集</button>
                  : <button type="button" className="zl-btn" onClick={() => {setQuery('');setCategory('全部');setFilterMode('all');}}>查看全部情报</button>}
                </div>
              </div>
            ) : (
              <div className="zl-cards-grid">
                {filteredEvents.map(ev => {
                  const sourceNames = [
                    ...new Set(ev.items.flatMap(i => i.sources.map(s => s.name))),
                  ];

                  const isSaved = ev.feedback.includes('saved');
                  const isRead = ev.feedback.includes('read');
                  const pickedHere = picked.includes(ev.id);

                  return (
                    <article
                      key={ev.id}
                      className={`zl-event-card ${isRead ? 'is-read' : ''}`}
                    >
                      <div className="zl-card-head">
                        <span className={`zl-badge ${CATEGORY_BADGE[ev.category] || 'badge-blue'}`}>
                          {ev.category}
                        </span>
                        <span className="zl-card-date">
                          {formatPubDate(ev.latest, today)} · {sourceNames.slice(0, 2).join(' / ')}
                        </span>

                      </div>

                      <button
                        type="button"
                        className="zl-card-title"
                        onClick={() => setSelectedId(ev.id)}
                      >
                        <span>{ev.displayTitle}</span>
                        <ArrowUpRight size={19} />
                      </button>

                      <p className={"zl-card-summary" + (summaryItemId && ev.items.some(item => item.id === summaryItemId) ? ' zl-skeleton' : '')}>{ev.summary}</p>

                      <div className="zl-card-foot">
                        <div className="zl-card-btns">
                          <button type="button" aria-pressed={pickedHere} className={pickedHere?'active':''}
                            onClick={()=>setPicked(pickedHere ? picked.filter(id=>id!==ev.id) : [...picked,ev.id])}>
                            {pickedHere?<Check size={16}/>:<Plus size={16}/>}
                            {pickedHere?'已选编':'加入选编'}
                          </button>
                          <button
                            type="button"
                            className={isSaved ? 'active' : ''}
                            disabled={!!busy}
                            onClick={() => toggleFeedback(ev, 'saved')}
                          >
                            <Bookmark size={15} />
                            <span>{isSaved ? '已收藏' : '收藏'}</span>
                          </button>
                          {data.model?.connected && ev.items[0]?.id && (
                            <button
                              type="button"
                              disabled={!!busy}
                              onClick={() =>
                                void act(
                                  'model-summary',
                                  { itemId: ev.items[0].id },
                                  'AI 摘要已更新',
                                )
                              }
                            >
                              <Sparkles size={15} />
                              <span>AI 提炼</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 视图 2：每日简报 */}
        {view === 'digests' && (
          <div className="zl-digest-workspace">
            <aside className="zl-digest-sidebar">
              <div className="zl-digest-create-box">
                <h3>今日选读</h3>
                <p>按评分选取今天发布的前 8 条情报。</p>
                <button
                  type="button"
                  className="zl-btn primary full"
                  disabled={!!busy}
                  onClick={async () => {
                    if (!confirmReplace()) return;
                    const res = await act(
                      'digest-create',
                      { date: today, count: 8 },
                      '今日简报已生成',
                    );
                    if (res?.fresh?.digests?.[0]) {
                      setSelectedDigestId(res.fresh.digests[0].id);
                      setDigestDraft(res.fresh.digests[0].content || '');
                    }
                  }}
                >
                  <Sparkles size={16} />
                  <span>整理今日简报</span>
                </button>
              </div>

              <div className="zl-digest-list">
                {digests.length === 0 ? (
                  <p className="zl-muted">暂无历史简报，点击上方按钮即可生成第一份。</p>
                ) : (
                  digests.map(d => (
                    <button
                      key={d.id}
                      type="button"
                      className={`zl-digest-item ${activeDigest?.id === d.id ? 'active' : ''}`}
                      onClick={() => {
                        if (d.id === selectedDigestId || !confirmReplace()) return;
                        setSelectedDigestId(d.id);
                        setDigestDraft(d.content || '');
                        setEditingDigest(false);
                      }}
                    >
                      <strong>{d.title}</strong>
                      <span>{d.date} · {d.count===null ? '来源数量待核对' : d.count+' 条精选'}</span>
                    </button>
                  ))
                )}
              </div>
            </aside>

            <section className="zl-digest-main">
              {activeDigest ? (
                <>
                  <div className="zl-digest-toolbar">
                    <div>
                      <h2>{activeDigest.title}</h2>
                      {changed && <span>尚未保存</span>}
                    </div>
                    <div className="zl-digest-actions">
                      <button type="button" className="zl-btn" onClick={()=>downloadText('知流简报.md',digestDraft)}>
                        <Download size={16}/> 下载
                      </button>
                      <button
                        type="button"
                        className="zl-btn"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(digestDraft);
                            setToast('已复制简报 Markdown');
                          } catch {
                            setToast('无法访问剪贴板，请下载文件。');
                          }
                        }}
                      >
                        <Copy size={15} />
                        <span>复制 Markdown</span>
                      </button>
                      <button
                        type="button"
                        className="zl-btn"
                        onClick={() => {
                          setEditingDigest(!editingDigest);
                        }}
                      >
                        <span>{editingDigest ? '预览简报' : '编辑内容'}</span>
                      </button>
                      {(editingDigest || changed) && (
                        <button
                          type="button"
                          className="zl-btn primary"
                          disabled={!!busy}
                          onClick={async () => {
                            const saved = await act(
                              'digest-save',
                              { id: activeDigest.id, content: digestDraft },
                              '简报已保存',
                            );
                            if (saved) setEditingDigest(false);
                          }}
                        >
                          <Check size={15} />
                          <span>保存简报</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {editingDigest ? (
                    <textarea
                      className="zl-digest-editor"
                      value={digestDraft}
                      onChange={e => setDigestDraft(e.target.value)}
                    />
                  ) : (
                    <pre className="zl-digest-preview">{digestDraft}</pre>
                  )}
                </>
              ) : (
                <div className="zl-empty-card">
                  <FileText size={34} />
                  <h3>还没有简报</h3>
                  <p>点击左侧「整理今日简报」，自动汇总今日最重要的 AI 进展。</p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 视图 3：信源管理 */}
        {view === 'sources' && (
          <div className="zl-sources-workspace">
            <div className="zl-source-top-grid">
              <details className="zl-source-custom"><summary>手动添加 RSS / Atom 信源</summary><form
                className="zl-source-form-card"
                onSubmit={async e => {
                  e.preventDefault();
                  if (!sourceName.trim() || !sourceUrl.trim()) return;
                  const added = await act(
                    'source-add',
                    {
                      source: {
                        name: sourceName.trim(),
                        url: sourceUrl.trim(),
                        category: sourceCategory,
                        kind: 'rss',
                        quality: 20,
                        official: false,
                      },
                    },
                    '新信源已添加',
                  );
                  if (added) {
                    setSourceName('');
                    setSourceUrl('');
                  }
                }}
              >
                <h3>添加自定义 RSS / Atom 信源</h3>
                <div className="zl-form-row">
                  <input
                    type="text"
                    placeholder="信源名称（如 OpenAI Blog）"
                    value={sourceName}
                    onChange={e => setSourceName(e.target.value)}
                    required
                  />
                  <input
                    type="url"
                    placeholder="订阅地址 https://..."
                    value={sourceUrl}
                    onChange={e => setSourceUrl(e.target.value)}
                    required
                  />
                  <select
                    value={sourceCategory}
                    onChange={e => setSourceCategory(e.target.value)}
                  >
                    {CATEGORIES.map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="zl-btn primary" disabled={!!busy}>
                    <Plus size={16} />
                    <span>添加信源</span>
                  </button>
                </div>
              </form></details>

              <div className="zl-source-quick-card">
                <h3>一键导入精选 AI 信源库</h3>
                <p>包含主流大模型实验室、Agent 框架与开发者社区官方订阅。</p>
                <button
                  type="button"
                  className="zl-btn"
                  disabled={!!busy}
                  onClick={() =>
                    void act('source-import-aihot', {}, '已导入精选 AI 信源')
                  }
                >
                  <Sparkles size={16} />
                  <span>导入精选 AI 信源</span>
                </button>
              </div>
            </div>

            <div className="zl-sources-grid">
              {sources.map(src => (
                <div
                  key={src.id}
                  className={`zl-source-card ${src.enabled ? '' : 'disabled'}`}
                >
                  <div className="zl-source-head">
                    <div>
                      <strong>{src.name}</strong>
                      <span className="zl-source-cat">{src.category}</span>
                    </div>
                    <button
                      type="button"
                      className={`zl-switch ${src.enabled ? 'on' : ''}`}
                      disabled={!!busy}
                      onClick={() =>
                        void act(
                          'source-toggle',
                          { id: src.id, enabled: !src.enabled },
                          src.enabled ? '已暂停该信源' : '已启用该信源',
                        )
                      }
                      aria-label={src.enabled ? '暂停信源' : '启用信源'}
                    >
                      <i />
                    </button>
                  </div>
                  <p className="zl-source-url">{src.url}</p>
                  <div className="zl-source-foot">
                    <span>
                      {src.last_error
                        ? `最近异常：${src.last_error.slice(0, 40)}`
                        : src.last_success
                          ? '状态正常'
                          : '待首次采集'}
                    </span>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() =>
                        void act('source-test', {source:{
                          name:src.name,url:src.url,kind:src.kind,category:src.category,
                          quality:src.quality,official:!!src.official,
                        }}, '测试连接完成')
                      }
                    >
                      测试连通
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* 右侧详情抽屉 */}
      {activeEvent && (
        <div className="zl-drawer-backdrop" onClick={() => setSelectedId(null)}>
          <aside
            className="zl-drawer"
            onClick={e => e.stopPropagation()}
            aria-label="情报详情"
          >
            <div className="zl-drawer-head">
              <span className={`zl-badge ${CATEGORY_BADGE[activeEvent.category] || 'badge-blue'}`}>
                {activeEvent.category}
              </span>
              <button
                type="button"
                className="zl-icon-btn"
                onClick={() => setSelectedId(null)}
                aria-label="关闭详情"
              >
                <X size={20} />
              </button>
            </div>
            <h2>{activeEvent.displayTitle}</h2>
            <button className="zl-btn" disabled={!!busy} onClick={() => toggleFeedback(activeEvent,'read')}>{activeEvent.feedback.includes('read') ? '标为未读' : '标为已读'}</button>
            <p className="zl-drawer-summary">{activeEvent.summary}</p>
            {activeEvent.reason && (
              <div className="zl-drawer-reason">
                <strong>推荐理由：</strong>
                <span>{activeEvent.reason}</span>
              </div>
            )}

            <div className="zl-drawer-sources">
              <h3>报道来源 ({activeEvent.items.length})</h3>
              {activeEvent.items.map(item => (
                <div key={item.id} className="zl-drawer-item">
                  <div>
                    <strong>{item.title}</strong>
                    <p className={summaryItemId === item.id ? 'zl-skeleton' : undefined}>{item.model_summary || item.excerpt}</p>
                  </div>
                  <div className="zl-drawer-item-actions">
                    {data.model?.connected && <button
                      type="button"
                      className="zl-btn"
                      disabled={!!busy}
                      onClick={() =>
                        void act('model-summary', { itemId: item.id }, '已生成 AI 摘要')
                      }
                    >
                      <Sparkles size={14} />
                      <span>AI 提炼</span>
                    </button>}
                    <a
                      href={item.canonical_url || item.raw_url}
                      target="_blank"
                      rel="noreferrer"
                      className="zl-btn primary"
                    >
                      <span>阅读原文</span>
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {toast && (
        <div className="zl-toast" role="status">
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
