'use client';
import { moduleSignInPath } from '@/lib/hub/auth-path';

import React, { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  CheckCheck,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePenLine,
  Files,
  FileText,
  FlaskConical,
  FolderOpen,
  History,
  LoaderCircle,
  LogIn,
  Plus,
  Quote,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  dimensions,
  duplicatePaper,
  emptyState,
  Evidence,
  exportMarkdown,
  kindNames,
  mergePaper,
  normalizeDOI,
  now,
  Paper,
  Project,
  ResearchState,
  SourceFile,
  uid,
} from '@/modules/zhizheng-research/lib/domain';
import { demoFiles, demoState } from '@/modules/zhizheng-research/lib/demo';
import {
  blankCard,
  cardFields,
  paperContext,
  readingStatus,
  sourceSignature,
  splitTerms,
  synthesize,
} from '@/modules/zhizheng-research/lib/study';
import type { ReadingCard } from '@/modules/zhizheng-research/lib/study-schema';
import PDFReader, { inspectPDF } from './pdf-reader';

import {EvidenceSpread} from './evidence-spread';
import {deskDirty, LocalPicker, LocalReview} from './local-review';
import type {Desk} from '../lib/local-excerpts';
import {projectItem, request, responses, type ModelState, type ProjectItem} from '../lib/workbench-contract';
import {citeEvidence, pastedSource} from '../lib/citation';
import {downloadText as download} from '@/components/tool-draft';

type ActiveTab = 'library' | 'reading' | 'synthesis' | 'compare';

function withCards(state:ResearchState, pending:ReadonlyMap<string,ReadingCard>) {
  if (!pending.size) return state;
  return {...state,readingCards:[
    ...state.readingCards.filter(card=>!pending.has(card.paperId)),...pending.values(),
  ]};
}

const initialEvidence = (paperId: string, file?: SourceFile, page = 1): Evidence => ({
  id: uid(),
  paperId,
  fileId: file?.id ?? '',
  fileHash: file?.hash ?? '',
  page,
  printedPage: '',
  section: '',
  quote: '',
  note: '',
  kind: 'fact',
  dimension: 'method',
  selector: '',
  version: 1,
  updatedAt: now(),
  publishedAt: '',
  cutoff: '',
  period: '',
  currency: '',
  unit: '',
});

function TagChips({ label, values, onChange }: {label: string; values: string[]; onChange: (values:string[]) => void}) {
  const [input, setInput] = useState('');
  function commit() {
    if (!input.trim()) return;
    onChange(splitTerms([...values,input].join(','))); setInput('');
  }
  return <div className="zz-chip-field"><span>{label}</span><div>
    {values.map(term => <button key={term} type="button" aria-label={`移除${term}`} onClick={() => onChange(values.filter(t => t !== term))}>{term} ×</button>)}
    <input aria-label={`添加${label}`} placeholder="输入后按回车" value={input} onChange={e=>setInput(e.target.value)} onBlur={commit}
      onKeyDown={e=>{if(!e.nativeEvent.isComposing && ['Enter',',','，'].includes(e.key)){e.preventDefault();commit();}}}/>
  </div></div>;
}

export default function Workbench() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('library');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<SourceFile[]>([]);
  const [saveError, setSaveError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [auth, setAuth] = useState<boolean | null>(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [demo, setDemo] = useState(false);
  const [restricted, setRestricted] = useState(false);
  const volatile = useRef(false);
  const editedNotes = useRef(new Map<string,string>());
  const [paste, setPaste] = useState({title:'',quote:''});
  const pasteDirty = useRef(false);
  const [review,setReview] = useState<Desk|null>(null);
  const localDirty = useRef(false);
  const localOpen = activeTab==='compare'&&!!review;
  function changeReview(next:Desk|null) {
    localDirty.current=!!next&&deskDirty(next);
    allowedToLeave.current=false;
    setReview(next);
  }
  function editPaste(draft:typeof paste) {
    pasteDirty.current = !!draft.title.trim() || !!draft.quote.trim();
    setPaste(draft);
  }
  const unsavedSynthesis = useRef(false);
  const unsavedEvidence = useRef(false);
  const hasUnsavedChanges = () => volatile.current || !!editedNotes.current.size ||
    pasteDirty.current || localDirty.current || unsavedEvidence.current || unsavedSynthesis.current;
  const allowedToLeave = useRef(false);
  const [modal, setModal] = useState('');
  const [model, setModel] = useState<ModelState>({ configured: false });

  // Library & Search state
  const [paperId, setPaperId] = useState('');
  const [requestedPage, setPage] = useState(1);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Paper[]>([]);

  // Reading & Evidence state
  const [cardDraft, setCardDraft] = useState<ReadingCard | null>(null);
  const queuedProject = useRef<string | null>(null);
  const queuedCards = useRef(new Map<string, ReadingCard>());
  const savingCards = useRef<Promise<boolean>|null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [draftStatus, setDraftStatus] = useState('');
  const [notesOpen, setNotesOpen] = useState(true);
  const [evidenceDraft, setEvidenceDraft] = useState<Evidence | null>(null);
  const [readingPaneMode, setReadingPaneMode] = useState<'card' | 'evidence'>('card');

  // Synthesis & AI state
  const [selectedSynthesisPapers, setSelectedSynthesisPapers] = useState<string[]>([]);
  const [synthesisTitle, setSynthesisTitle] = useState('跨论文研究综述');
  const [synthesisBody, setSynthesisBody] = useState('');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiTask, setAiTask] = useState<'reading' | 'synthesis' | 'directions' | 'replication'>('synthesis');
  const [aiOutput, setAiOutput] = useState('');

  const createRequest = useRef('');
  const projectRef = useRef(project);
  const loadingProject = useRef(false);
  const inFlight = useRef(false);
  const bibInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);

  const state = project?.state ?? emptyState();
  const selectedPaper = useMemo(
    () => state.papers.find((p) => p.id === paperId) ?? state.papers[0] ?? null,
    [state.papers, paperId],
  );
  const currentFile = useMemo(
    () => files.find((f) => f.id === selectedPaper?.fileId),
    [files, selectedPaper],
  );
  const pageLimit = currentFile?.pages ?? 5000;
  const page = Math.min(requestedPage, pageLimit);
  const paperEvidence = useMemo(
    () => state.evidence.filter((e) => e.paperId === selectedPaper?.id),
    [state.evidence, selectedPaper],
  );

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(''), 4200);
  };

  const connect=useEffectEvent(loadProjects);
  useEffect(() => {
    const controller=new AbortController();
    void connect(controller.signal);
    return ()=>controller.abort();
  }, []);

  function publish(snapshot:Project) {
    projectRef.current=snapshot;
    setProject(snapshot);
    if (snapshot.id!=='demo') {
      const summary=projectItem(snapshot);
      setProjects(items=>items.some(p=>p.id===snapshot.id)
        ?items.map(p=>p.id===snapshot.id?summary:p)
        :[summary,...items]);
    }
  }

  function focusPaper(snapshot:Project, id:string, atPage?:number) {
    const paper=snapshot.state.papers.find(p=>p.id===id)??snapshot.state.papers[0];
    const card=paper && ((queuedProject.current===snapshot.id?queuedCards.current.get(paper.id):undefined)
      ?? snapshot.state.readingCards.find(c=>c.paperId===paper.id) ?? blankCard(paper.id));
    setPaperId(paper?.id??'');
    setCardDraft(card??null);
    setPage(atPage??card?.lastPage??1);
  }

  function openSnapshot(snapshot:Project, attachments:SourceFile[]) {
    const next=snapshot.state;
    publish(snapshot);
    setFiles(attachments);
    setDemo(snapshot.id==='demo');
    setDraftStatus('');
    setSaveError('');
    setError('');
    focusPaper(snapshot,next.papers[0]?.id??'');
    volatile.current = false;
    unsavedEvidence.current = false;
    unsavedSynthesis.current = false;
    editedNotes.current.clear();
    editPaste({title:'',quote:''});
    changeReview(null);
    setAiOutput('');
    setAiQuestion('');
    setSearchQuery('');
    setSearchResults([]);
    setLibraryQuery('');
    setEvidenceDraft(null);
    setSelectedSynthesisPapers(next.syntheses[0]?.paperIds ?? next.papers.slice(0,5).map(p=>p.id));
    setSynthesisBody(next.syntheses[0]?.body || '');
    setSynthesisTitle(next.syntheses[0]?.title || '跨论文研究综述');
  }

  function beginEvidence(next:Evidence) {
    if (unsavedEvidence.current && !confirm('要放弃当前摘录并开始另一条吗？')) return;
    unsavedEvidence.current=false;
    setEvidenceDraft(next);
  }

  function switchPaper(id:string) {
    if (selectedPaper?.id===id) return true;
    if (unsavedEvidence.current && !window.confirm('当前摘录尚未保存，确定切换文献吗？')) return false;
    unsavedEvidence.current = false;
    setEvidenceDraft(null);
    if (project) focusPaper(project,id);
    return true;
  }

  async function loadProjects(signal?:AbortSignal) {
    setLoading(true);
    try {
      const data=await request(responses.list,'/api/m/zhizheng-research/workspace',{signal});
      if (signal?.aborted) return;
      setProjects(data.projects);
      setAuth(true);
      request(responses.model,'/api/m/zhizheng-research/ai',{signal})
        .then(config=>{if (!signal?.aborted) setModel(config);})
        .catch(()=>{if (!signal?.aborted) setModel({configured:false, unavailable:true});});
      if (data.projects.length) await loadProject(data.projects[0].id,signal);
    } catch (e) {
      if (signal?.aborted) return;
      const status = (e as {status?:number}).status;
      if (status === 401 || status === 403) {
        setAuth(false);
        setRestricted(status === 403);
        await openDemo();
        return;
      }
      setAuth(null);
      setError((e as Error).message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  async function loadProject(id: string, signal?:AbortSignal) {
    if (busy || loadingProject.current || inFlight.current) {
      notify('正在保存，请稍候切换课题');
      return;
    }
    if (queuedCards.current.size && !await flushCards()) return;
    if (hasUnsavedChanges() && !confirm('当前修改尚未带走，确定切换吗？')) return;
    loadingProject.current=true;
    setBusy(true);
    try {
      const data=await request(responses.details(id),'/api/m/zhizheng-research/workspace?id='+encodeURIComponent(id),{signal});
      if (!signal?.aborted) openSnapshot(data.project,data.files);
    } catch (e) {
      if (!signal?.aborted) {
        setError((e as Error).message);
        if (!projectRef.current) setAuth(null);
      }
    } finally {
      loadingProject.current=false;
      if (!signal?.aborted) setBusy(false);
    }
  }

  async function openDemo() {
    if (busy || inFlight.current || (queuedCards.current.size && !await flushCards())) return;
    if (hasUnsavedChanges() && !confirm('当前摘录尚未带走，确定重新加载示例吗？')) return;
    const s = demoState();
    openSnapshot({id:'demo',revision:1,updatedAt:now(),state:s},demoFiles);
    setActiveTab('compare');
  }

  async function persist(next:ResearchState, target=project) {
    if (!target || target.id!==projectRef.current?.id || target.revision!==projectRef.current.revision)
      throw new Error('课题已更新，请核对本次修改后重试。');
    if (inFlight.current) throw new Error('上一项修改正在保存，请稍候');
    const pending=new Map(queuedProject.current===target.id ? queuedCards.current : undefined);
    if (pending.size) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      next=withCards(next,pending);
    }
    inFlight.current=true;
    setSaving(true);
    try {
      const demoProject=target.id==='demo';
      const receipt=demoProject ? {revision:target.revision+1,updatedAt:now()}
        :await request(responses.saved(target.revision),'/api/m/zhizheng-research/workspace',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'save',id:target.id,revision:target.revision,state:next}),
        });
      if (projectRef.current?.id!==target.id) return;
      if (demoProject) volatile.current=true;
      publish({...target,state:next,...receipt});
      setSaveError('');
      setError('');
      if (pending.size) {
        // An edit made while the request was outstanding supersedes only its own card.
        for (const [id,card] of pending) if (queuedCards.current.get(id)===card) queuedCards.current.delete(id);
        setDraftStatus(queuedCards.current.size?'草稿待保存':demoProject?'示例草稿已更新':'草稿已自动保存');
      }
    } catch (error) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (queuedCards.current.size) setDraftStatus('草稿待重试');
      setSaveError((error as {status?:number}).status===409?'保存冲突':'尚未确认保存');
      throw error;
    } finally {
      inFlight.current=false;
      setSaving(false);
    }
  }

  async function runAction(fn: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function addPapersToLibrary(incoming: Paper[]) {
    if (!project) {
      openDemo();
      return;
    }
    const merged = [...state.papers];
    let duplicates = 0;
    for (const p of incoming) {
      const old = duplicatePaper(merged, p);
      if (old) {
        merged[merged.indexOf(old)] = mergePaper(old, p);
        duplicates++;
      } else {
        merged.push(p);
      }
    }
    await persist({ ...state, papers: merged });
    if (!paperId && merged.length && projectRef.current) focusPaper(projectRef.current,merged[0].id);
    setModal('');
    notify(`已加入文献库（新增 ${incoming.length - duplicates} 篇，合并重复 ${duplicates} 篇）`);
  }

  async function uploadFile(file: File, kind: string, extra: Record<string, unknown> = {}) {
    if (!project || demo) throw new Error('请先选择课题，或在证据对照中使用本机摘录。');
    const form = new FormData();
    form.set('file', file);
    form.set('kind', kind);
    form.set('projectId', project.id);
    Object.entries(extra).forEach(([k, v]) => form.set(k, String(v)));
    const data = await request(responses.upload(project.id),'/api/m/zhizheng-research/files', {
      method: 'POST',
      body: form,
    });
    setFiles((prev) => (prev.some((f) => f.id === data.file.id) ? prev : [...prev, data.file]));
    return data.file;
  }

  async function handlePDFUpload(file: File) {
    if (!selectedPaper) throw new Error('请先选择一篇文献');
    const meta = await inspectPDF(file);
    const uploaded = await uploadFile(file, 'pdf', meta);
    await persist({
      ...state,
      papers: state.papers.map((p) =>
        p.id === selectedPaper.id
          ? { ...p, fileId: uploaded.id, readStatus: 'fulltext', updatedAt: now() }
          : p,
      ),
    });
    setPage(1);
    notify(`已绑定 PDF 全文（共 ${meta.pages} 页）`);
  }

  async function flushCards(): Promise<boolean> {
    if (savingCards.current) return savingCards.current;
    const target=projectRef.current;
    if (!queuedCards.current.size) return true;
    if (!target || queuedProject.current!==target.id || inFlight.current) return false;
    savingCards.current=persist(target.state,target)
      .then(()=>!queuedCards.current.size)
      .catch(cause=>{setError((cause as Error).message); return false;})
      .finally(()=>{savingCards.current=null;});
    return savingCards.current;
  }

  async function removePaper(paper:Paper) {
    const pending=selectedPaper?.id===paper.id && unsavedEvidence.current;
    if (!confirm(pending ? '这篇文献还有未保存的摘录，确定放弃摘录并移除文献吗？'
      : `确定从当前课题移除《${paper.title}》吗？`)) return;
    if (!await flushCards()) return;
    const owner=projectRef.current;
    if (!owner || owner.id!==project?.id) return;
    const next={...owner.state,papers:owner.state.papers.filter(item=>item.id!==paper.id)};
    await persist(next,owner);
    if (selectedPaper?.id===paper.id) {
      unsavedEvidence.current=false;
      setEvidenceDraft(null);
      focusPaper({...owner,state:next},next.papers[0]?.id??'');
    }
    setSelectedSynthesisPapers(ids=>ids.filter(id=>id!==paper.id));
    notify('已移除该文献');
  }

  function editReadingCard(patch: Partial<ReadingCard>) {
    if (!cardDraft || !selectedPaper) return;
    const next = { ...cardDraft, lastPage:page, ...patch, updatedAt:now() };
    setCardDraft(next);
    if (queuedProject.current !== projectRef.current?.id) {
      queuedCards.current.clear();
      queuedProject.current = projectRef.current?.id ?? null;
    }
    queuedCards.current.set(selectedPaper.id,next);
    setDraftStatus('草稿待保存');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const saveWhenReady = () => {
      if (inFlight.current) {saveTimer.current = setTimeout(saveWhenReady,240);return;}
      void flushCards();
    };
    saveTimer.current = setTimeout(saveWhenReady,650);
  }

  const prepareLeave=useEffectEvent(async () => {
      if (inFlight.current || !await flushCards()) return false;
      allowedToLeave.current = !hasUnsavedChanges() || window.confirm('还有摘录和笔记只留在本页，确定离开吗？');
      return allowedToLeave.current;
  });
  useEffect(() => {
    const canLeave = () => prepareLeave();
    const cancel = () => {allowedToLeave.current = false;};
    const warn = (event: BeforeUnloadEvent) => {
      if (!allowedToLeave.current && (hasUnsavedChanges() || queuedCards.current.size || inFlight.current)) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.HubCancelLeave = cancel;
    window.addEventListener('input',cancel);
    window.HubBeforeLeave = canLeave;
    window.addEventListener('beforeunload',warn);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if(window.HubBeforeLeave===canLeave) delete window.HubBeforeLeave;
      if(window.HubCancelLeave===cancel) delete window.HubCancelLeave;
      window.removeEventListener('input',cancel);
      window.removeEventListener('beforeunload',warn);
    };
  },[]);

  async function saveEvidence() {
    if (!selectedPaper || !evidenceDraft) return;
    if (selectedPaper.id!==evidenceDraft.paperId) throw new Error('当前文献已变更，请重新核对摘录的出处。');
    if (!evidenceDraft.quote.trim()) throw new Error('请填写原文摘录内容');
    const old = state.evidence.find((e) => e.id === evidenceDraft.id);
    const item: Evidence = {
      ...evidenceDraft,
      paperId: selectedPaper.id,
      version: old ? old.version + 1 : 1,
      updatedAt: now(),
      selector: evidenceDraft.quote.slice(0, 500),
    };
    await persist({
      ...state,
      evidence: old ? state.evidence.map((x) => (x.id === item.id ? item : x)) : [...state.evidence, item],
    });
    unsavedEvidence.current=false;
    setEvidenceDraft(null);
    notify(old ? '原文证据已更新' : '原文证据已保存');
  }

  async function handleRuleSynthesize() {
    const ids = selectedSynthesisPapers.filter(id=>state.papers.some(p=>p.id===id));
    if (!ids.length) {
      notify('请先在文献库中添加至少一篇论文');
      return;
    }
    if (unsavedSynthesis.current && !confirm('重新整理会替换未保存的综述，确定继续吗？')) return;
    if (!await flushCards()) return;
    const saved=projectRef.current;
    if (!saved || saved.id!==project?.id) return;
    const generated = synthesize(saved.state, ids);
    unsavedSynthesis.current=true;
    setSynthesisBody(demo ? generated.replace(/\s+\[(?:paper|evidence):[^\]]+\]/gu,'') : generated);
    notify('已按精读卡与原文证据生成结构化对比综述');
  }

  async function saveSynthesisDoc() {
    const ids = selectedSynthesisPapers.filter(id=>state.papers.some(p=>p.id===id));
    if (!ids.length) throw new Error('请至少勾选一篇文献');
    if (!synthesisBody.trim()) throw new Error('综述内容不能为空');
    const item = {
      id: state.syntheses[0]?.id || uid(),
      title: synthesisTitle.trim() || '跨论文研究综述',
      paperIds: ids,
      body: synthesisBody,
      origin: 'manual' as const,
      sourceSignature: sourceSignature(withCards(state,queuedCards.current), ids),
      updatedAt: now(),
    };
    await persist({
      ...state,
      syntheses: [item, ...state.syntheses.filter((s) => s.id !== item.id)],
    });
    unsavedSynthesis.current=false;
    notify(demo?'综述已保留在本页':'研究综述已保存到当前课题');
  }

  async function askAI() {
    if (!project || demo) {
      throw new Error('AI 学术助手需要正式课题。请先点击右上角「+ 新建课题」再调用模型。');
    }
    const ids = selectedSynthesisPapers.filter(id=>state.papers.some(p=>p.id===id));
    if (!ids.length) throw new Error('请先勾选要分析的文献');
    if (!model.configured) throw new Error('当前没有可用的研究模型。');
    if (!confirm('将向模型提交 '+ids.length+' 篇文献的题名、摘要、摘录与阅读卡，可能产生费用。确定继续吗？')) return;
    if (!await flushCards()) return;
    const saved=projectRef.current;
    if (saved?.id!==project.id) return;
    const material = paperContext(saved.state, ids);
    const res = await request(responses.answer,'/api/m/zhizheng-research/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: project.id,
        task: aiTask,
        question: aiQuestion.trim() || '请归纳这些论文的核心问题、方法异同与研究局限。',
        text: material || '尚无详细摘录，请结合论文题目分析。',
        consent: true,
        requestId: uid(),
      }),
    });
    setAiOutput(res.text);
    notify('AI 研究分析已完成');
  }

  function readSource(ev: Evidence, edit: boolean) {
    if (unsavedEvidence.current && !confirm('要放弃当前未保存的摘录并打开此处吗？')) return;
    unsavedEvidence.current=false;
    setToast('');
    if (!project) return;
    focusPaper(project,ev.paperId,ev.page);
    setActiveTab('reading');
    setNotesOpen(true);
    setReadingPaneMode('evidence');
    setEvidenceDraft(edit ? {...ev} : null);
  }

  function pasteExcerpt() {
    const title = paste.title.trim();
    const quote = paste.quote.trim();
    if (!demo || !title || !quote || !project) return;
    const paper:Paper = {id:uid(),title,abstract:quote,authors:'',year:'',source:pastedSource,doi:'',
      fileId:'',verified:false,readStatus:'abstract',updatedAt:now()};
    const entry:Evidence = {...initialEvidence(paper.id),quote,section:'手动摘录'};
    editedNotes.current.set(entry.id,entry.note);
    const snapshot={...project,state:{...state,papers:[paper,...state.papers],evidence:[entry,...state.evidence]}};
    publish(snapshot);
    if (!selectedPaper) focusPaper(snapshot,paper.id);
    editPaste({title:'',quote:''});
    return entry;
  }

  function deliveredNotes(entries:Evidence[]) {
    for (const entry of entries) {
      if (editedNotes.current.get(entry.id)===entry.note) editedNotes.current.delete(entry.id);
    }
  }

  function annotateDemo(ev: Evidence, text: string) {
    if (!demo || !project) return;
    editedNotes.current.set(ev.id, text);
    publish({...project,state:{...state,
      evidence:state.evidence.map(row=>row.id===ev.id?{...row,note:text}:row),
    }});
  }

  async function copyEvidence(ev: Evidence) {
    const text = citeEvidence(ev, state.papers.find(p=>p.id === ev.paperId), files, demo);
    try {
      await navigator.clipboard.writeText(text);
      notify('已复制原文、出处和批注');
    } catch {
      download('知证引用.md', text);
      notify('无法访问剪贴板，已请求下载引用。');
    }
    deliveredNotes([ev]);
  }

  async function handleExport(kind: 'md' | 'bib' | 'backup') {
    if (!project) return;
    const draft=withCards(state,queuedCards.current);
    if (kind === 'md') {
      const content =
        synthesisBody.trim() ||
        exportMarkdown(draft, files);
      download(`${state.title || '知证研究综述'}.md`, content);
    } else if (kind === 'bib') {
      const b = await import('@/modules/zhizheng-research/lib/bibliography');
      download('references.bib', b.toBibtex(state.papers), 'text/plain;charset=utf-8');
    } else {
      download(
        `${state.title || '知证课题备份'}.json`,
        JSON.stringify({project:{...project,state:draft},files,exportedAt:now()}, null, 2),
        'application/json',
      );
      if (demo) deliveredNotes(state.evidence);
      if (demo && !queuedCards.current.size && !inFlight.current && !evidenceDraft &&
        synthesisBody === state.syntheses[0]?.body && synthesisTitle === state.syntheses[0]?.title) volatile.current = false;
    }
    notify(kind==='backup'&&draft!==state?'已请求下载，含未同步的精读卡。':'已请求下载文件');
  }

  const filteredPapers = useMemo(
    () =>
      state.papers.filter((p) =>
        `${p.title} ${p.authors} ${p.year} ${p.doi}`.toLowerCase().includes(libraryQuery.toLowerCase()),
      ),
    [state.papers, libraryQuery],
  );

  function tab(key:ActiveTab) {
    const active=key===activeTab;
    return {
      role:'tab', id:'zz-'+key, 'aria-selected':active, 'aria-controls':'zz-panel',
      tabIndex:active?0:-1, className:active?'zz-tab is-active':'zz-tab',
      onClick:()=>setActiveTab(key),
    };
  }
  function navigateTabs(event:React.KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const tabs=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]'));
    const at=tabs.indexOf(event.target as HTMLButtonElement);
    if (at<0) return;
    const to=event.key==='Home'?0:event.key==='End'?tabs.length-1
      :event.key==='ArrowRight'?(at+1)%tabs.length
      :event.key==='ArrowLeft'?(at+tabs.length-1)%tabs.length:-1;
    if (to<0) return;
    event.preventDefault();
    tabs[to].focus();
    tabs[to].click();
  }
  const panel={role:'tabpanel', id:'zz-panel', 'aria-labelledby':'zz-'+activeTab};
  const issue=error && (auth || demo) && (
    <div className="zz-alert is-error" role="alert">
      <AlertTriangle size={18} />
      <span>{error}</span>
      <button type="button" aria-label="关闭错误提示" onClick={() => setError('')}>
        <X size={16} />
      </button>
    </div>
  );
  const signIn = <a className="zz-btn" href={moduleSignInPath('zhizheng-research')} target="_top">
    <LogIn size={17} /> 登录工作空间
  </a>;
  return (
    <div className="zz-shell">
      <div className={'zz-topline'+(demo&&!auth?' is-guest':'')}>
      <header className="zz-header">
        <div className="zz-brand">
          <span className="zz-brand-icon">
            <BookMarked size={22} />
          </span>
          <div className="zz-brand-title">
            <h1>知证</h1>
            <span>文献阅读台</span>
          </div>
        </div>

        {!loading && (auth || demo) && <div className="zz-header-controls">
          {auth && <div className="zz-project-switcher">
            <FolderOpen size={16} />
            <select
              aria-label="切换研究课题" disabled={busy || saving}
              value={project?.id || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'demo') openDemo();
                else if (val) loadProject(val);
              }}
            >
              {!project && <option value="">选择或新建课题…</option>}
              {demo && <option value="demo">示例课题：{state.title}</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (v{p.revision})
                </option>
              ))}
            </select>
          </div>}

          {auth && <details className="zz-project-options">
            <summary>课题管理</summary>
            <div onClick={e=>e.currentTarget.closest('details')?.removeAttribute('open')}>
              <button className="zz-btn" onClick={()=>setModal('new')} disabled={busy}>
                <Plus size={16}/>新建课题
              </button>
              {!demo && <button className="zz-btn" disabled={busy} onClick={openDemo}>
                <FlaskConical size={16}/>加载示例课题
              </button>}
            </div>
          </details>}
          {!localOpen&&<button
            className="zz-btn"
            disabled={!project}
            onClick={() => setModal('export')}
          >
            <Download size={16} />
            导出
          </button>}
        </div>}
      </header>

      {/* Source reading and comparison use the same project. */}
      {!loading && (auth || demo) && <div className="zz-nav-bar">
        <div className="zz-tabs" role="tablist" aria-label="研究工具" onKeyDown={navigateTabs}>
          <button {...tab('compare')}>
            <Quote size={17}/>证据对照
          </button>
          <button {...tab('library')}>
            <BookOpen size={17} />
            <span>文献库</span>
            <em className="zz-count">{state.papers.length}</em>
          </button>

          <button {...tab('reading')}>
            <FilePenLine size={17} />
            <span>精读</span>
            <em className="zz-count">{state.evidence.length}</em>
          </button>

          <button {...tab('synthesis')}>
            <Files size={17} />
            <span>综述</span>
            <em className="zz-count">{state.syntheses.length}</em>
          </button>
        </div>

        {!demo && !localOpen && <div className="zz-status-pill" role="status">
          {saving ? (
            <>
              <LoaderCircle size={15} className="zz-spin" />
              <span>正在保存…</span>
            </>
          ) : saveError ? (
            <><AlertTriangle size={15}/><span>{saveError} · 本地版本 v{project?.revision}</span></>
          ) : draftStatus==='草稿待保存' ? (
            <span>{draftStatus}</span>
          ) : (
            <>
              <CheckCheck size={15} />
              <span>
                {project
                    ? `已同步 · 版本 v${project.revision}`
                    : '未选择课题'}
              </span>
            </>
          )}
        </div>}
      </div>}

      </div>
      {/* Alerts */}
      {(!modal || modal==='export') && issue}

      {demo && !localOpen && (
        <div className="zz-alert is-demo">
          <FlaskConical size={17} />
          <span>
            {state.papers.some(p=>p.source===pastedSource)?'摘录和批注只留在本页。':'原创设计说明，修改只留在本页。'}{restricted && '云端课题仅对站主开放。'}
          </span>
          {auth ? <button className="zz-btn is-small is-primary" onClick={() => setModal('new')}>
            创建正式课题 <ArrowRight size={14} />
          </button> : !restricted && signIn}
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={bibInput}
        type="file"
        accept=".bib,.ris,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            runAction(async () => {
              if (f.size > 1500000) throw new Error('文献文件上限 1.5 MB');
              const { importReferences } = await import('@/modules/zhizheng-research/lib/bibliography');
              const parsed = importReferences(await f.text(), f.name);
              await addPapersToLibrary(parsed);
            });
          }
          e.target.value = '';
        }}
      />
      <input
        ref={pdfInput}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) runAction(() => handlePDFUpload(f));
          e.target.value = '';
        }}
      />

      {/* Empty Project Onboarding */}
      {loading ? (
        <div className="zz-empty-stage">
          <LoaderCircle size={32} className="zz-spin" />
          <h2>正在读取知证研究工作区…</h2>
          <p>同步课题、文献列表与精读笔记</p>
        </div>
      ) : !auth && !project ? (
        <main className="zz-empty-stage zz-access">
          <p role="alert">暂时无法读取你的研究课题。</p>
          <button className="zz-btn" onClick={() => { setError(''); void loadProjects(); }}>重新连接</button>
        </main>
      ) : !project && localOpen && review ? (
        <main inert={busy}><div {...panel} className="zz-main"><LocalReview review={review} onReview={changeReview}/></div></main>
      ) : !project ? (
        <div {...panel} className="zz-empty-stage">
          <BookMarked size={40} />
          <h2>建立第一个课题</h2>
          <div className="zz-btn-row">
            <button className="zz-btn is-primary" onClick={() => setModal('new')}>
              <Plus size={16} /> 新建研究课题
            </button>
            <button className="zz-btn" onClick={openDemo}>
              <FlaskConical size={16} /> 载入示例研究课题
            </button>
          </div>
          {review ? (
            <button className="zz-btn" onClick={()=>setActiveTab('compare')}>{'source' in review?'回到本机摘录':'回到本机对读'}</button>
          ) : (
            <LocalPicker onReview={next=>{changeReview(next);setActiveTab('compare');}}/>
          )}
        </div>
      ) : (
        <main inert={busy}><div {...panel} className="zz-main">
          {/* Project Context Strip */}
          {activeTab === 'library' && <section className="zz-topic-strip">
            <svg className="zz-books" aria-hidden viewBox="0 0 112 98" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="6" y="15" width="22" height="75" rx="3"/>
              <path d="M6 25h22M6 78h22M17 34v20"/>
              <rect x="31" y="6" width="22" height="84" rx="3" fill="#9dc9b8"/>
              <path d="M31 17h22M31 78h22M42 26v34" stroke="#28564a"/>
              <g transform="rotate(-16 68 89)"><rect x="72" y="10" width="26" height="80" rx="4"/>
                <path d="M72 20h26M72 78h26M85 30v21M81 62l4-4 4 4-4 4Z"/></g>
            </svg>
            <div className="zz-topic-info">
              <span className="zz-topic-tag">{state.researchType || '研究课题'}</span>
              <h2>{state.title}</h2>
              {state.topic && <p>{state.topic}</p>}
            </div>
            <div className="zz-topic-metrics">
              <div className="zz-metric-chip">
                <span>文献</span>
                <strong>{state.papers.length}</strong>
              </div>
              <div className="zz-metric-chip">
                <span>笔记</span>
                <strong>{state.readingCards.length}</strong>
              </div>
              <div className="zz-metric-chip">
                <span>摘录</span>
                <strong>{state.evidence.length}</strong>
              </div>
              <button className="zz-btn is-small" onClick={() => setModal('edit-project')}>
                编辑课题信息
              </button>
            </div>
          </section>}
          {activeTab === 'compare' && <EvidenceSpread key={project.id}
            state={state} files={files} demo={demo} onRead={readSource}
            onAnnotate={annotateDemo} onCopy={copyEvidence} onDelivered={deliveredNotes}
            paste={paste} onPaste={pasteExcerpt} onEditPaste={editPaste}
            review={review} onReview={changeReview}
            onStart={()=>setActiveTab(state.papers.length ? 'reading' : 'library')}/>}

          {/* TAB 1: LITERATURE LIBRARY & CROSSREF SEARCH */}
          {activeTab === 'library' && (
            <div className={auth?'zz-bento-two':'zz-single-pane'}>
              {/* Left Column: Current Papers in Project */}
              <section className="zz-card">
                <div className="zz-card-header">
                  <div>
                    <h3>文献索引</h3>

                  </div>
                  <div className="zz-btn-row">
                    <button className="zz-btn is-small" onClick={() => bibInput.current?.click()}>
                      <Upload size={15} /> 导入 BibTeX / RIS
                    </button>
                    <button className="zz-btn is-small is-primary" onClick={() => setModal('manual')}>
                      <Plus size={15} /> 手动录入文献
                    </button>
                  </div>
                </div>

                <div className="zz-filter-bar">
                  <Search size={16} />
                  <input
                    aria-label="过滤课题内文献"
                    placeholder="按论文标题、作者、年份或 DOI 筛选…"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                  />
                </div>

                {filteredPapers.length === 0 ? (
                  <div className="zz-empty-box">
                    <BookOpen size={28} />
                    <h4>暂无匹配的文献</h4>
                    <p>清除筛选，或录入、导入文献。</p>
                  </div>
                ) : (
                  <div className="zz-paper-grid">
                    {filteredPapers.map((p, idx) => {
                      const card = state.readingCards.find((c) => c.paperId === p.id);
                      const evCount = state.evidence.filter((e) => e.paperId === p.id).length;
                      const isSelected = selectedPaper?.id === p.id;
                      return (
                        <article
                          key={p.id}
                          className={`zz-paper-card ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => switchPaper(p.id)}
                        >
                          <div className="zz-paper-card-top">
                            <span className="zz-paper-index">#{String(idx + 1).padStart(2, '0')}</span>
                            <span className={`zz-pill ${p.fileId ? 'is-green' : 'is-neutral'}`}>
                              {p.fileId ? '已绑定 PDF' : p.abstract ? '含摘要' : '元数据'}
                            </span>
                            {card && (
                              <span className="zz-pill is-blue">
                                {readingStatus[card.status] || '已建卡'}
                              </span>
                            )}
                            <span className="zz-pill is-neutral">{evCount} 条证据</span>
                          </div>

                          <h4>{p.title}</h4>
                          <p className="zz-paper-meta">
                            {p.authors || '作者待补充'} · {p.year || '年份未知'}
                            {p.doi ? ` · DOI: ${p.doi}` : ''}
                          </p>

                          {card?.summary ? (
                            <p className="zz-paper-summary">“{card.summary}”</p>
                          ) : (
                            p.abstract && <p className="zz-paper-abstract">{p.abstract}</p>
                          )}

                          <div className="zz-paper-actions" onClick={(e) => e.stopPropagation()}>
                            <button
                              className="zz-btn is-small is-primary"
                              onClick={() => {
                                if (!switchPaper(p.id)) return;
                                setActiveTab('reading');
                              }}
                            >
                              <FilePenLine size={14} /> 精读与摘录
                            </button>
                            {!demo && <button
                              className="zz-btn is-small"
                              onClick={() => {
                                if (!switchPaper(p.id)) return;
                                pdfInput.current?.click();
                              }}
                            >
                              <Upload size={14} /> {p.fileId ? '更新 PDF' : '上传 PDF'}
                            </button>}
                            {p.doi && (
                              <a
                                className="zz-btn is-small"
                                href={`https://doi.org/${encodeURIComponent(p.doi)}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                DOI <ExternalLink size={13} />
                              </a>
                            )}
                            <button
                              className="zz-btn is-small is-danger"
                              aria-label="移除该文献"
                              onClick={() => void runAction(()=>removePaper(p))}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {auth && <aside className="zz-card">
                <div className="zz-card-header">
                  <div>
                    <h3>Crossref 学术文献检索</h3>

                  </div>
                </div>

                <form
                  className="zz-search-bar"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!searchQuery.trim()) return;
                    runAction(async () => {
                      const r = await request(responses.search,
                        '/api/m/zhizheng-research/search?q=' + encodeURIComponent(searchQuery.trim()),
                      );
                      setSearchResults(r.papers);
                    });
                  }}
                >
                  <input
                    placeholder="输入论文标题或 DOI，如 Multi-Agent Evaluation..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    required
                  />
                  <button className="zz-btn is-primary" type="submit" disabled={busy}>
                    {busy ? <LoaderCircle size={16} className="zz-spin" /> : <Search size={16} />}
                    检索
                  </button>
                </form>

                <div className="zz-search-list">
                  {searchResults.length === 0 ? (
                    <div className="zz-empty-box is-compact">
                      <Search size={24} />
                      <p>输入关键词或 DOI 检索 Crossref 数据库，或点击左上角导入 `.bib / .ris` 文件。</p>
                    </div>
                  ) : (
                    searchResults.map((p) => {
                      const alreadyIn = !!duplicatePaper(state.papers, p);
                      return (
                        <div key={p.id} className="zz-search-item">
                          <div>
                            <h4>{p.title}</h4>
                            <p>
                              {p.authors || '未知作者'} · {p.year || '未知年份'}
                            </p>
                            {p.doi && <small>DOI: {p.doi}</small>}
                          </div>
                          <button
                            className={`zz-btn is-small ${alreadyIn ? '' : 'is-primary'}`}
                            disabled={busy}
                            onClick={() => runAction(() => addPapersToLibrary([p]))}
                          >
                            <Plus size={14} />
                            {alreadyIn ? '合并更新' : '加入课题'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </aside>}
            </div>
          )}

          {/* TAB 2: SPLIT-VIEW READING & EVIDENCE WORKBENCH */}
          {activeTab === 'reading' && (
            <div className="zz-reading-workspace">
              {/* Top Paper Selector Bar */}
              <div className="zz-reading-toolbar">
                <div className="zz-paper-select-wrap">
                  <span>精读</span>
                  <select
                    aria-label="选择要精读的文献"
                    value={selectedPaper?.id || ''}
                    onChange={(e) => {
                      switchPaper(e.target.value);
                    }}
                  >
                    {state.papers.length === 0 && <option value="">文献库为空，请先添加文献</option>}
                    {state.papers.map((p, i) => (
                      <option key={p.id} value={p.id}>
                        #{String(i + 1).padStart(2, '0')} {p.title} ({p.year || '年份未知'})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPaper && !demo && (
                  <div className="zz-btn-row">
                    <button className="zz-btn is-small" onClick={() => pdfInput.current?.click()}>
                      <Upload size={15} />
                      {currentFile ? `更换 PDF (${currentFile.pages} 页)` : '上传 PDF 全文'}
                    </button>
                    {model.configured && <button
                      className="zz-btn is-small"
                      onClick={() => {
                        setSelectedSynthesisPapers([selectedPaper.id]);
                        setAiTask('reading');
                        setActiveTab('synthesis');
                      }}
                    >
                      <Sparkles size={15} /> AI 解读此文
                    </button>}
                  </div>
                )}
              </div>

              {!selectedPaper ? (
                <div className="zz-empty-stage">
                  <BookOpen size={36} />
                  <h3>请先在文献库中添加论文</h3>
                  <button className="zz-btn is-primary" onClick={() => setActiveTab('library')}>
                    前往文献库
                  </button>
                </div>
              ) : (
                <div className={'zz-reading-split' + (notesOpen ? '' : ' zz-notes-closed')}>
                  <div className="zz-reading-tools"><span role="status">{saving ? '正在保存…' : draftStatus}</span><button type="button" className="zz-btn is-small" aria-expanded={notesOpen} onClick={() => setNotesOpen(!notesOpen)}>{notesOpen?'收起笔记栏':'展开笔记栏'}</button></div>
                  {/* Left Pane: Paper Metadata, Abstract, or PDF Reader */}
                  <section className="zz-card zz-reader-pane">
                    <div className="zz-card-header">
                      <div>
                        <h3>{selectedPaper.title}</h3>
                        <p>
                          {selectedPaper.authors || '作者待核实'} · {selectedPaper.year || '年份未知'}
                          {selectedPaper.doi ? ` · DOI: ${selectedPaper.doi}` : ''}
                        </p>
                      </div>
                      <span className={`zz-pill ${currentFile ? 'is-green' : 'is-neutral'}`}>
                        {currentFile ? `PDF 全文 · ${currentFile.pages} 页` : '摘要与元数据视图'}
                      </span>
                    </div>

                    {currentFile ? (
                      <div className="zz-pdf-container">
                        <PDFReader
                          key={currentFile.id}
                          url={
                            demo
                              ? '/assets/zhizheng-research/'+encodeURIComponent(currentFile.name)
                              : '/api/m/zhizheng-research/files?id=' + currentFile.id
                          }
                          page={page}
                          onPage={setPage}
                          onSelect={(quote) => {
                            if (busy || saving) return;
                            setReadingPaneMode('evidence');
                            beginEvidence({
                              ...initialEvidence(selectedPaper.id, currentFile, page),
                              quote,
                            });
                          }}
                        />
                      </div>
                    ) : (
                      <div className="zz-abstract-reader">
                        <div className="zz-abstract-card">
                          <div className="zz-abstract-head">
                            <strong>论文摘要 (Abstract)</strong>
                            {selectedPaper.abstract && (
                              <button
                                className="zz-btn is-small"
                                onClick={() => {
                                  setReadingPaneMode('evidence');
                                  beginEvidence({
                                    ...initialEvidence(selectedPaper.id),
                                    quote: selectedPaper.abstract,
                                    section: '摘要 (Abstract)',
                                  });
                                }}
                              >
                                <Quote size={14} /> 一键引用摘要为证据
                              </button>
                            )}
                          </div>
                          <p>
                            {selectedPaper.abstract ||
                              (demo?'当前文献尚未录入摘要，可以直接记录笔记或在本机摘录资料。':'当前文献尚未录入摘要。你可以点击上方「上传 PDF 全文」开启 PDF 阅读器，或在右侧直接记录精读笔记与原文摘录。')}
                          </p>
                        </div>

                        {demo?(review
                          ? <button type="button" className="zz-btn" onClick={()=>setActiveTab('compare')}>回到本机资料</button>
                          : <LocalPicker singleOnly onReview={next=>{changeReview(next);setActiveTab('compare');}}/>
                        ):<div className="zz-upload-callout">
                          <FileText size={30} />
                          <div>
                            <h4>上传 PDF 全文进行逐页阅读与划词摘录</h4>
                            <p>支持最大 15 MB、500 页以内的 PDF 文档，自动校验 SHA-256 文件哈希与物理页码。</p>
                          </div>
                          <button className="zz-btn is-primary" onClick={() => pdfInput.current?.click()}>
                            <Upload size={16} /> 上传 PDF
                          </button>
                        </div>}
                      </div>
                    )}
                  </section>

                  {/* Right Pane: Structured Reading Card & Evidence Notes */}
                  <section className="zz-card zz-notes-pane" hidden={!notesOpen}>
                    <div className="zz-subtabs">
                      <button
                        className={readingPaneMode === 'card' ? 'is-active' : ''}
                        onClick={() => setReadingPaneMode('card')}
                      >
                        <FilePenLine size={16} />
                        结构化精读卡
                      </button>
                      <button
                        className={readingPaneMode === 'evidence' ? 'is-active' : ''}
                        onClick={() => setReadingPaneMode('evidence')}
                      >
                        <Quote size={16} />
                        原文证据摘录 ({paperEvidence.length})
                      </button>
                    </div>

                    {readingPaneMode === 'card' && cardDraft && (
                      <div className="zz-form-stack">
                        <div className="zz-form-row-two">
                          <label className="zz-field">
                            <span>阅读状态</span>
                            <select
                              value={cardDraft.status}
                              onChange={(e) =>
                                editReadingCard({ status: e.target.value as ReadingCard['status'] })
                              }
                            >
                              {Object.entries(readingStatus).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="zz-field">
                            <span>当前阅读页码</span>
                            <input
                              type="number"
                              min={1}
                              max={pageLimit}
                              value={page}
                              onChange={(e) => {
                                const nextPage = Math.min(pageLimit,Math.max(1,Math.trunc(Number(e.target.value)) || 1));
                                setPage(nextPage);
                                editReadingCard({ lastPage:nextPage });
                              }}
                            />
                          </label>
                        </div>

                        {(Object.entries(cardFields) as [keyof typeof cardFields, string][]).map(
                          ([fieldKey, label]) => (
                            <label className="zz-field" key={fieldKey}>
                              <span>{label}</span>
                              <textarea
                                rows={fieldKey === 'summary' ? 2 : 3}
                                value={cardDraft[fieldKey] || ''}
                                onChange={(e) =>
                                  editReadingCard({ [fieldKey]: e.target.value })
                                }
                                placeholder={`记录该论文的${label}…`}
                              />
                            </label>
                          ),
                        )}

                        <div className="zz-tag-list">{([['topics','主题标签'],['methods','核心方法'],['datasets','涉及数据集']] as const).map(([key,label]) =>
                          <TagChips key={selectedPaper.id+key} label={label} values={cardDraft[key] || []} onChange={values=>editReadingCard({[key]:values})}/>)}</div>
                        <div className="zz-form-footer">
                          <button
                            className="zz-btn is-primary"
                            disabled={busy || saving}
                            onClick={() => void flushCards()}
                          >
                            <Save size={16} /> 保存精读笔记卡
                          </button>
                        </div>
                      </div>
                    )}

                    {readingPaneMode === 'evidence' && (
                      <div className="zz-evidence-stack">
                        <div className="zz-evidence-header">
                          <p>锚定原文句子、页码与你的个人批注，自动汇入跨论文综述。</p>
                          <button
                            className="zz-btn is-small is-primary"
                            onClick={() =>
                              beginEvidence(initialEvidence(selectedPaper.id, currentFile, page))
                            }
                          >
                            <Plus size={14} /> 新建摘录
                          </button>
                        </div>

                        {evidenceDraft && (
                          <div className="zz-evidence-editor" onChange={()=>{unsavedEvidence.current=true;}}>
                            <div className="zz-form-row-three">
                              <label className="zz-field">
                                <span>归类维度</span>
                                <select
                                  value={evidenceDraft.dimension}
                                  onChange={(e) =>
                                    setEvidenceDraft({
                                      ...evidenceDraft,
                                      dimension: e.target.value as Evidence['dimension'],
                                    })
                                  }
                                >
                                  {Object.entries(dimensions).map(([k, v]) => (
                                    <option key={k} value={k}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="zz-field">
                                <span>证据性质</span>
                                <select
                                  value={evidenceDraft.kind}
                                  onChange={(e) =>
                                    setEvidenceDraft({
                                      ...evidenceDraft,
                                      kind: e.target.value as Evidence['kind'],
                                    })
                                  }
                                >
                                  {Object.entries(kindNames).map(([k, v]) => (
                                    <option key={k} value={k}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="zz-field">
                                <span>页码 / 章节位置</span>
                                <input
                                  value={evidenceDraft.section}
                                  onChange={(e) =>
                                    setEvidenceDraft({ ...evidenceDraft, section: e.target.value })
                                  }
                                  placeholder={`如 p.${page} / 3.2 实验设置`}
                                />
                              </label>
                            </div>

                            <label className="zz-field">
                              <span>原文摘录 (Quote)</span>
                              <textarea
                                rows={4}
                                value={evidenceDraft.quote}
                                onChange={(e) =>
                                  setEvidenceDraft({ ...evidenceDraft, quote: e.target.value })
                                }
                                placeholder="粘贴或从左侧 PDF 划词选取原文段落…"
                              />
                            </label>

                            <label className="zz-field">
                              <span>个人批注与边界分析 (Note)</span>
                              <textarea
                                rows={3}
                                value={evidenceDraft.note}
                                onChange={(e) =>
                                  setEvidenceDraft({ ...evidenceDraft, note: e.target.value })
                                }
                                placeholder="这段证据说明了什么？适用前提或潜在局限是什么？"
                              />
                            </label>

                            <div className="zz-btn-row">
                              <button
                                className="zz-btn is-primary"
                                disabled={busy || saving}
                                onClick={() => runAction(saveEvidence)}
                              >
                                <Save size={15} /> 保存证据摘录
                              </button>
                              <button className="zz-btn" onClick={()=>{
                                  if (unsavedEvidence.current && !confirm('确定放弃未保存的摘录吗？')) return;
                                  unsavedEvidence.current=false;
                                  setEvidenceDraft(null);
                                }}>
                                取消
                              </button>
                            </div>
                          </div>
                        )}

                        {paperEvidence.length === 0 && !evidenceDraft ? (
                          <div className="zz-empty-box is-compact">
                            <Quote size={24} />
                            <p>当前文献还没有摘录证据。点击右上角「+ 新建摘录」或从左侧摘要一键引用。</p>
                          </div>
                        ) : (
                          <div className="zz-evidence-list">
                            {paperEvidence.map((ev) => (
                              <article key={ev.id} className="zz-evidence-item">
                                <div className="zz-evidence-item-top">
                                  <span className="zz-pill is-green">{dimensions[ev.dimension]}</span>
                                  <span className="zz-pill is-neutral">{kindNames[ev.kind]}</span>
                                  <small>
                                    {ev.fileId ? `p.${ev.page}` : '摘要/无全文页码'}{' '}
                                    {ev.section ? `· ${ev.section}` : ''} · v{ev.version}
                                  </small>
                                </div>
                                <blockquote>{ev.quote}</blockquote>
                                {ev.note && <p>{ev.note}</p>}
                                <div className="zz-evidence-item-actions">
                                  <button className="zz-btn is-small" onClick={()=>void copyEvidence(ev)}><Copy size={15}/>复制引用</button>
                                  <button
                                    className="zz-btn is-small"
                                    onClick={() => beginEvidence({ ...ev })}
                                  >
                                    编辑
                                  </button>
                                  <button
                                    className="zz-btn is-small is-danger"
                                    onClick={() => {
                                      if (confirm('确定删除这条原文证据吗？')) {
                                        runAction(async () => {
                                          await persist({
                                            ...state,
                                            evidence: state.evidence.filter((x) => x.id !== ev.id),
                                          });
                                          notify('证据已删除');
                                        });
                                      }
                                    }}
                                  >
                                    <Trash2 size={13} /> 删除
                                  </button>
                                </div>
                              </article>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CROSS-PAPER SYNTHESIS & AI QA */}
          {activeTab === 'synthesis' && (
            <div className={demo?'zz-single-pane':'zz-bento-two'}>
              {/* Left Column: Paper Selector & Rule/Markdown Synthesis Editor */}
              <section className="zz-card">
                <div className="zz-card-header">
                  <div>
                    <h3>跨论文对比综述工作台</h3>
                    <p>勾选要对比的文献，一键汇整精读卡与原文证据，生成结构化 Markdown 综述</p>
                  </div>
                  <div className="zz-btn-row">
                    <button className="zz-btn is-small" disabled={!selectedSynthesisPapers.length} onClick={()=>void runAction(handleRuleSynthesize)}>
                      <Files size={15} /> 按所选文献整理初稿
                    </button>
                    <button
                      className="zz-btn is-small is-primary"
                      disabled={busy || saving}
                      onClick={() => runAction(saveSynthesisDoc)}
                    >
                      <Save size={15} /> 保存综述
                    </button>
                  </div>
                </div>

                {/* Paper Checkboxes */}
                <div className="zz-paper-selector-chips">
                  {state.papers.map((p) => {
                    const checked = selectedSynthesisPapers.includes(p.id);
                    return (
                      <label key={p.id} className={`zz-check-chip ${checked ? 'is-checked' : ''}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedSynthesisPapers((prev) =>
                              checked ? prev.filter((id) => id !== p.id) : [...prev, p.id],
                            )
                          }
                        />
                        <span>{p.title}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Comparison Matrix Table */}
                {selectedSynthesisPapers.length > 0 && (
                  <div className="zz-matrix-scroll">
                    <table className="zz-matrix-table">
                      <thead>
                        <tr>
                          <th>对比文献</th>
                          <th>研究问题</th>
                          <th>核心方法</th>
                          <th>主要发现与局限</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.papers
                          .filter((p) => selectedSynthesisPapers.includes(p.id))
                          .map((p) => {
                            const c = state.readingCards.find((x) => x.paperId === p.id);
                            const evs = state.evidence.filter((e) => e.paperId === p.id);
                            return (
                              <tr key={p.id}>
                                <td>
                                  <strong>{p.title}</strong>
                                  <small>
                                    {p.authors} ({p.year || '未知'})
                                  </small>
                                </td>
                                <td>{c?.problem || evs.find((e) => e.dimension === 'question')?.note || '待补充'}</td>
                                <td>{c?.method || evs.find((e) => e.dimension === 'method')?.note || '待补充'}</td>
                                <td>
                                  {c?.findings || c?.limitations || evs.find((e) => e.dimension === 'result')?.note || '待补充'}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}

                <label className="zz-field">
                  <span>综述标题</span>
                  <input
                    value={synthesisTitle}
                    onChange={e=>{unsavedSynthesis.current=true;setSynthesisTitle(e.target.value);}}
                    placeholder="输入跨论文综述标题…"
                  />
                </label>

                <label className="zz-field">
                  <span>综述正文 (Markdown)</span>
                  <textarea
                    rows={14}
                    className="zz-mono-editor"
                    value={synthesisBody}
                    onChange={e=>{unsavedSynthesis.current=true;setSynthesisBody(e.target.value);}}
                    placeholder="点击上方「按所选文献整理初稿」，或在此直接撰写跨论文比较分析…"
                  />
                </label>
              </section>

              {!demo && <aside className="zz-card">
                <div className="zz-card-header">
                  <div>
                    <h3>AI 学术问答与方向探索</h3>
                    <p>提交前可核对勾选文献。模型回答需回到原文复核。</p>
                  </div>
                  <span className={`zz-pill ${model.configured ? 'is-green' : 'is-neutral'}`}>
                    {'unavailable' in model ? '模型状态暂不可用' : model.configured ? `模型已就绪 (${model.model})` : '规则模式可用'}
                  </span>
                </div>

                <div className="zz-form-stack">
                  <label className="zz-field">
                    <span>分析任务模式</span>
                    <select
                      value={aiTask}
                      onChange={(e) => setAiTask(e.target.value as typeof aiTask)}
                    >
                      <option value="synthesis">跨论文方法与结论对比综述</option>
                      <option value="reading">单篇论文深度答疑与公式/机制解释</option>
                      <option value="directions">基于现有局限生成下一步研究方向</option>
                      <option value="replication">拆解实验复刻步骤与基线对照</option>
                    </select>
                  </label>

                  <label className="zz-field">
                    <span>你的研究问题</span>
                    <textarea
                      rows={4}
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      placeholder="例如：这几篇论文在评估多 Agent 系统时各自采用了什么指标？它们的共同局限是什么？"
                    />
                  </label>

                  <button
                    className="zz-btn is-primary"
                    disabled={busy || !model.configured || !selectedSynthesisPapers.length}
                    onClick={() => runAction(askAI)}
                  >
                    {busy ? <LoaderCircle size={16} className="zz-spin" /> : <Sparkles size={16} />}
                    提交所选文献证据并提问
                  </button>

                  {aiOutput && (
                    <div className="zz-ai-output">
                      <div className="zz-ai-output-head">
                        <strong>AI 研究分析报告</strong>
                        <button
                          className="zz-btn is-small"
                          onClick={() => {
                            unsavedSynthesis.current=true;
                            setSynthesisBody((prev) =>
                              prev ? `${prev}\n\n## AI 辅助分析补充\n\n${aiOutput}` : aiOutput,
                            );
                            notify('已追加至左侧综述正文');
                          }}
                        >
                          追加到左侧综述
                        </button>
                      </div>
                      <pre>{aiOutput}</pre>
                    </div>
                  )}
                </div>
              </aside>}
            </div>
          )}
        </div></main>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="zz-toast" role="status">
          <CheckCircle2 size={18} />
          <span>{toast}</span>
        </div>
      )}

      {/* Modals */}
      {modal === 'new' && (
        <div className="zz-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal('')}>
          <section className="zz-modal" role="dialog" aria-modal="true" aria-label="新建研究课题">
            <header className="zz-modal-head">
              <div>
                <h2>新建研究课题</h2>
                <p>将同一方向的论文、PDF 全文、精读卡与综述集中管理</p>
              </div>
              <button aria-label="关闭弹窗" onClick={() => setModal('')}>
                <X size={20} />
              </button>
            </header>
            <form
              className="zz-form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                runAction(async () => {
                  if (!auth) throw new Error('请先登录工作空间，再创建长期保存的课题。');
                  if (queuedCards.current.size && !await flushCards()) return;
                  if (hasUnsavedChanges() && !confirm('当前摘录尚未带走，确定切换到新课题吗？')) return;
                  const requestId=createRequest.current ||= uid();
                  const d = await request(responses.created(requestId),'/api/m/zhizheng-research/workspace', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'create',
                      requestId,
                      title: f.get('title'),
                      topic: f.get('topic'),
                      scope: f.get('scope'),
                      researchType: f.get('researchType'),
                      materials: '',
                      unresolved: '',
                    }),
                  });
                  createRequest.current = '';
                  openSnapshot(d.project,[]);
                  setModal('');
                  setActiveTab('library');
                  notify('新研究课题已创建');
                });
              }}
            >
              <label className="zz-field">
                <span>课题名称</span>
                <input
                  name="title"
                  required
                  autoFocus
                  maxLength={200}
                  placeholder="例如，公共图书馆读者服务调查"
                />
              </label>
              <label className="zz-field">
                <span>核心研究问题</span>
                <textarea
                  name="topic"
                  rows={3}
                  placeholder="本课题希望回答什么核心科学或工程问题？"
                />
              </label>
              <div className="zz-form-row-two">
                <label className="zz-field">
                  <span>研究类型</span>
                  <select name="researchType">
                    <option>文献综述</option>
                    <option>系统设计与验证</option>
                    <option>实证研究</option>
                    <option>理论研究</option>
                  </select>
                </label>
                <label className="zz-field">
                  <span>研究范围与边界</span>
                  <input name="scope" placeholder="研究对象与适用场景" />
                </label>
              </div>
              {issue}
              <div className="zz-modal-actions">
                <button type="button" className="zz-btn" onClick={() => setModal('')}>
                  取消
                </button>
                <button type="submit" className="zz-btn is-primary" disabled={busy}>
                  <Plus size={16} /> 创建课题
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {modal === 'edit-project' && project && (
        <div className="zz-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal('')}>
          <section className="zz-modal" role="dialog" aria-modal="true" aria-label="编辑课题信息">
            <header className="zz-modal-head">
              <div>
                <h2>编辑课题信息</h2>
              </div>
              <button aria-label="关闭弹窗" onClick={() => setModal('')}>
                <X size={20} />
              </button>
            </header>
            <form
              className="zz-form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                runAction(async () => {
                  await persist({
                    ...state,
                    title: String(f.get('title')),
                    topic: String(f.get('topic')),
                    scope: String(f.get('scope')),
                  });
                  setModal('');
                  notify('课题信息已更新');
                });
              }}
            >
              <label className="zz-field">
                <span>课题名称</span>
                <input name="title" required defaultValue={state.title} />
              </label>
              <label className="zz-field">
                <span>核心研究问题</span>
                <textarea name="topic" rows={3} defaultValue={state.topic} />
              </label>
              <label className="zz-field">
                <span>研究范围与边界</span>
                <textarea name="scope" rows={2} defaultValue={state.scope} />
              </label>
              {issue}
              <div className="zz-modal-actions">
                <button type="button" className="zz-btn" onClick={() => setModal('')}>
                  取消
                </button>
                <button type="submit" className="zz-btn is-primary" disabled={busy || saving}>
                  <Save size={16} /> 保存修改
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {modal === 'manual' && (
        <div className="zz-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal('')}>
          <section className="zz-modal" role="dialog" aria-modal="true" aria-label="手动录入文献">
            <header className="zz-modal-head">
              <div>
                <h2>手动录入文献</h2>
                <p>支持直接填写论文标题、作者、DOI 与摘要</p>
              </div>
              <button aria-label="关闭弹窗" onClick={() => setModal('')}>
                <X size={20} />
              </button>
            </header>
            <form
              className="zz-form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                runAction(() =>
                  addPapersToLibrary([
                    {
                      id: uid(),
                      title: String(f.get('title')),
                      doi: normalizeDOI(String(f.get('doi') || '')),
                      authors: String(f.get('authors') || ''),
                      year: String(f.get('year') || ''),
                      abstract: String(f.get('abstract') || ''),
                      source: '作者手动录入 / ' + now(),
                      verified: false,
                      fileId: '',
                      readStatus: f.get('abstract') ? 'abstract' : 'metadata',
                      updatedAt: now(),
                    },
                  ]),
                );
              }}
            >
              <label className="zz-field">
                <span>论文标题</span>
                <input name="title" required autoFocus placeholder="输入论文完整标题" />
              </label>
              <div className="zz-form-row-two">
                <label className="zz-field">
                  <span>作者</span>
                  <input name="authors" placeholder="如：Zhang et al." />
                </label>
                <label className="zz-field">
                  <span>发表年份</span>
                  <input name="year" maxLength={4} placeholder="如：2026" />
                </label>
              </div>
              <label className="zz-field">
                <span>DOI（可选）</span>
                <input name="doi" placeholder="如：10.18653/v1/2021.emnlp-main.300" />
              </label>
              <label className="zz-field">
                <span>论文摘要（可选）</span>
                <textarea name="abstract" rows={4} placeholder="粘贴论文摘要，方便后续摘录与综述…" />
              </label>
              {issue}
              <div className="zz-modal-actions">
                <button type="button" className="zz-btn" onClick={() => setModal('')}>
                  取消
                </button>
                <button type="submit" className="zz-btn is-primary" disabled={busy}>
                  <Plus size={16} /> 加入文献库
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {modal === 'export' && (
        <div className="zz-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal('')}>
          <section className="zz-modal" role="dialog" aria-modal="true" aria-label="导出研究成果">
            <header className="zz-modal-head">
              <div>
                <h2>导出研究资料</h2>
                <p>将文献库、综述 Markdown 或完整课题 JSON 导出到本地</p>
              </div>
              <button aria-label="关闭弹窗" onClick={() => setModal('')}>
                <X size={20} />
              </button>
            </header>
            <div className="zz-export-list">
              <button className="zz-export-item" onClick={() => handleExport('md')}>
                <FileText size={20} />
                <div>
                  <strong>导出研究综述与证据报告 (.md)</strong>
                  <p>包含当前跨论文综述正文、论断与原文证据锚点</p>
                </div>
                <ArrowUpRight size={18} />
              </button>
              <button className="zz-export-item" onClick={() => handleExport('bib')}>
                <BookOpen size={20} />
                <div>
                  <strong>导出 BibTeX 参考文献 (.bib)</strong>
                  <p>可用于 LaTeX、Overleaf 或 Zotero 文献管理</p>
                </div>
                <ArrowUpRight size={18} />
              </button>
              <button className="zz-export-item" onClick={() => handleExport('backup')}>
                <History size={20} />
                <div>
                  <strong>导出课题完整 JSON 备份 (.json)</strong>
                  <p>包含全部论文元数据、精读卡、原文摘录与版本状态</p>
                </div>
                <ArrowUpRight size={18} />
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
