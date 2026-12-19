'use client';
import {renderReport} from '@/components/tool-report';
import {currentApproval} from '../lib/domain';
import {planTasks, requirementDraft} from '../lib/brief';
import {projectSeed} from '../lib/meeting';
import {downloadText as downloadFile, useDraftGuard} from '@/components/tool-draft';
import BriefBoard, {Blueprint} from './brief-board';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileCheck2,
  FileCode2,
  FileText,
  FolderPlus,
  GitBranch,
  Inbox,
  Layers3,
  LoaderCircle,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Sparkles,
  Upload,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  Action,
  Cluster,
  EvidenceLink,
  Plan,
  Product,
  Requirement,
  Signal,
  Snapshot,
  State,
} from '@/modules/evopm-workbench/lib/contracts';
import { CSV_TEMPLATE, parseSignals } from '@/modules/evopm-workbench/components/workbench/import';

type ApiResponse = Snapshot & {
  error?: string;
  result?: {
    error?: string;
    productId?: string;
    filename?: string;
    changePackage?: unknown;
    [key: string]: unknown;
  };
};

type StageTab = 'signals' | 'specify' | 'plan-tasks' | 'canvas' | 'delivery';

type CanvasNode = {
  id: string;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'cluster' | 'spec' | 'plan' | 'task' | 'verify';
  code: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  tone: 'blue' | 'green' | 'amber' | 'neutral';
  detail: {
    heading: string;
    summary: string;
    scope?: string;
    acceptance?: string;
    meta?: string;
    rawCluster?: Cluster;
    rawReq?: Requirement;
    rawPlan?: Plan;
  };
};

type CanvasEdge = {
  id: string;
  from: string;
  to: string;
  flow: 'execution' | 'data' | 'dependency';
};

const EMPTY: State = {
  products: [],
  signals: [],
  clusters: [],
  requirements: [],
  plans: [],
  approvals: [],
  runs: [],
  jobs: [],
  evaluations: [],
  releases: [],
  outcomes: [],
  audit: [],
};

const LABELS: Record<string, string> = {
  draft: '待评审',
  needs_evidence: '待补证据',
  approved: '已批准',
  rejected: '已驳回',
  active: '待整理',
  discarded: '已归档',
  linked: '已建需求',
  completed: '已完成',
  failed: '失败',
  waiting: '等待中',
  passed: '验证通过',
  pending: '待验证',
  sample: '示例课题',
  manual: '正式项目',
};

const iso = (d: string) => {
  try {
    return new Date(d).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return d;
  }
};

function generateSpecMarkdown(product?: Product, requirements: Requirement[] = [], signals: Signal[] = []) {
  const lines = [
    `# Feature Specification: ${product?.name || '未命名产品'}`,
    '',
    `- **目标用户**: ${product?.users || '待补充'}`,
    `- **当前产品目标**: ${product?.goal || '待补充'}`,
    `- **核心观测指标**: ${product?.metric || '待补充'}`,
    `- **仓库地址**: ${product?.repository || '未绑定'}`,
    '',
    '---',
    '',
  ];
  if (!requirements.length) {
    lines.push('> 需求待整理。');
    return lines.join('\n');
  }
  requirements.forEach((req, idx) => {
    lines.push(`## Spec ${String(idx + 1).padStart(2, '0')}: ${req.title}`);
    lines.push('');
    lines.push(`- **决策状态**: ${LABELS[req.decision] || req.decision} (v${req.version})`);
    lines.push(
      `- **RICE / 优先级评分**: Priority ${req.score.priority.toFixed(1)} (Impact ${req.score.impact} / Confidence ${req.score.confidence} / Effort ${req.score.effort})`,
    );
    lines.push('');
    lines.push('### User Story & Problem Statement');
    lines.push(req.story || '待补充');
    lines.push('');
    lines.push('### Scope & Boundaries');
    lines.push(req.scope || '待补充');
    lines.push('');
    lines.push('### Acceptance Criteria');
    lines.push(req.acceptance || '待补充');
    lines.push('');
    if (req.links.length) {
      lines.push('### Evidence & User Signals');
      req.links.forEach((l) => {
        const sig = signals.find((s) => s.id === l.signalId);
        lines.push(`- **[${l.relation}]** "${sig?.text || '关联反馈待核对'}" — *${l.note || '原始反馈证据'}*`);
      });
      lines.push('');
    }
  });
  return lines.join('\n');
}

function generatePlanMarkdown(product?: Product, plans: Plan[] = []) {
  const lines = [
    `# Technical Implementation Plan: ${product?.name || '未命名产品'}`,
    '',
    '---',
    '',
  ];
  if (!plans.length) {
    lines.push('> 暂无技术方案。');
    return lines.join('\n');
  }
  plans.forEach((p, idx) => {
    lines.push(`## Plan ${String(idx + 1).padStart(2, '0')}: ${p.title} (v${p.version})`);
    lines.push('');
    lines.push(`- **Baseline Commit**: \`${p.baseCommit}\``);
    lines.push(`- **Execution Budget**: ${p.budget}`);
    lines.push('');
    lines.push('### Goal');
    lines.push(p.goal);
    lines.push('');
    lines.push('### Technical Scope');
    lines.push(p.scope);
    lines.push('');
    lines.push('### Non-Goals');
    lines.push(p.nonGoals);
    lines.push('');
    lines.push('### Risks & Safeguards');
    lines.push(p.risks);
    lines.push('');
    lines.push('### Rollback Strategy');
    lines.push(p.rollback);
    lines.push('');
  });
  return lines.join('\n');
}

function generateTasksMarkdown(product?: Product, plans: Plan[] = [], requirements: Requirement[] = []) {
  const lines = [
    `# Executable Tasks Checklist: ${product?.name || '未命名产品'}`,
    '',
    '---',
    '',
  ];
  if (!plans.length) {
    lines.push(requirements.length ? '> 需求尚未拆分为技术方案。' : '> 暂无需求和技术方案。');
    return lines.join('\n');
  }
  let taskNum = 1;
  plans.forEach((p) => {
    lines.push(`## ${p.title} (v${p.version})`);
    lines.push('');
    for (const task of planTasks(p)) {
      lines.push(`- [ ] T${String(taskNum++).padStart(3, '0')} [${task.kind}] ${task.text}`);
    }
    lines.push('');
  });
  return lines.join('\n');
}

export default function SpecKitWorkbench() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [access, setAccess] = useState<'guest' | 'restricted' | null>(null);
  const [productId, setProductId] = useState('');
  const [activeStage, setActiveStage] = useState<StageTab>('signals');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [modal, showModal] = useState('');
  const [draftChanged, setDraftChanged] = useState(false);
  const [localBrief,setLocalBrief]=useState<ReturnType<typeof projectSeed>|null>(null);
  useDraftGuard(draftChanged);
  function setModal(value:string) {
    showModal(value);
    setDraftChanged(false);
  }
  function closeModal() {
    if (busy || (draftChanged && !window.confirm('未提交的表单内容将丢失，确定关闭吗？'))) return;
    setModal('');
  }

  // Selection & Filters
  const [search, setSearch] = useState('');
  const [selectedSignals, setSelectedSignals] = useState<string[]>([]);
  const [selectedCluster, setSelectedCluster] = useState<Cluster | null>(null);
  const [editingRequirement, setEditingRequirement] = useState<Requirement | null>(null);
  const [targetRequirementForPlan, setTargetRequirementForPlan] = useState<Requirement | null>(null);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [importText, setImportText] = useState('');
  const [specPreviewTab, setSpecPreviewTab] = useState<'spec' | 'plan' | 'tasks'>('spec');

  // Architecture & Workflow Canvas state
  const [canvasList, setCanvasList] = useState(false);
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [canvasFilter, setCanvasFilter] = useState<'all' | 'execution' | 'data' | 'dependency'>('all');
  const [canvasSelectedId, setCanvasSelectedId] = useState<string>('');
  const [canvasFocusRelated, setCanvasFocusRelated] = useState(false);

  const busyRef = useRef(false);
  const revisionRef = useRef(0);

  const state = snapshot?.state ?? EMPTY;
  const product = state.products.find((p) => p.id === productId) ?? state.products[0];
  const pid = product?.id ?? '';

  const signals = useMemo(() => state.signals.filter((x) => x.productId === pid), [state.signals, pid]);
  const clusters = useMemo(() => state.clusters.filter((x) => x.productId === pid), [state.clusters, pid]);
  const requirements = useMemo(
    () => state.requirements.filter((x) => x.productId === pid),
    [state.requirements, pid],
  );
  const plans = useMemo(() => state.plans.filter((x) => x.productId === pid), [state.plans, pid]);
  const evaluations = useMemo(
    () => state.evaluations.filter((x) => x.productId === pid),
    [state.evaluations, pid],
  );
  const releases = useMemo(() => state.releases.filter((x) => x.productId === pid), [state.releases, pid]);
  const outcomes = useMemo(() => state.outcomes.filter((x) => x.productId === pid), [state.outcomes, pid]);

  const dataKnown = !!snapshot && !access && !loadError;
  const writeDisabled = busy || loading || !dataKnown;

  function switchProduct(nextId: string) {
    setProductId(nextId);
    setSelectedSignals([]);
    setSearch('');
    setCanvasSelectedId('');
    setActiveStage('signals');
  }

  const [reload,setReload]=useState(0);
  function refresh() {
    setLoading(true);
    setLoadError('');
    setReload(n=>n+1);
  }

  useEffect(() => {
    const controller=new AbortController();
    const {signal}=controller;
    fetch('/api/m/evopm-workbench/workbench',{cache:'no-store',signal})
      .then(async res=>{
        if (signal.aborted) return;
        if (res.status===401||res.status===403) {
          setSnapshot(null);
          setAccess(res.status===403?'restricted':'guest');
          return;
        }
        const data=await res.json() as ApiResponse;
        if (signal.aborted) return;
        if (!res.ok) {
          setSnapshot(null);
          throw new Error(data.error||'读取工作区失败');
        }
        setAccess(null);
        setSnapshot(data);
        revisionRef.current=data.revision;
      })
      .catch(err=>{if(!signal.aborted)setLoadError(err instanceof Error?err.message:'无法连接服务');})
      .finally(()=>{if(!signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[reload]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  async function mutate(action: Action): Promise<ApiResponse | null> {
    if (busyRef.current || loading || !dataKnown) return null;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch('/api/m/evopm-workbench/workbench', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revision: revisionRef.current,
          requestId: crypto.randomUUID(),
          action,
        }),
      });
      const data = (await res.json()) as ApiResponse;
      if (res.status === 401 || res.status === 403) {
        setLoadError(res.status === 401 ? '登录已失效，请保留未提交的内容后重新登录。' : '当前账号没有写入权限。');
      }
      if (!res.ok) {
        throw new Error(data.error || '保存失败');
      }
      setSnapshot(data);
      revisionRef.current = data.revision;
      if (action.type === 'sample.load' && data.result?.productId) {
        switchProduct(data.result.productId);
      }
      setToast({
        text: data.result?.error || data.notice || '已保存到云端工作区',
        error: !!data.result?.error,
      });
      return data;
    } catch (e) {
      const message = e instanceof Error ? e.message : '操作失败';
      setToast({ text: message, error: true });
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const specMd = useMemo(
    () => generateSpecMarkdown(product, requirements, signals),
    [product, requirements, signals],
  );
  const planMd = useMemo(() => generatePlanMarkdown(product, plans), [product, plans]);
  const tasksMd = useMemo(
    () => generateTasksMarkdown(product, plans, requirements),
    [product, plans, requirements],
  );

  const activePreviewText =
    specPreviewTab === 'spec' ? specMd : specPreviewTab === 'plan' ? planMd : tasksMd;

  const filteredSignals = useMemo(
    () =>
      signals.filter((s) =>
        `${s.text} ${s.source} ${s.userKey}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [signals, search],
  );

  // Build interactive architecture & execution graph from live product data
  const canvasGraph = useMemo(() => {
    const nodes: CanvasNode[] = [];
    const edges: CanvasEdge[] = [];
    const NODE_W = 240;
    const NODE_H = 126;
    const COL_X = [40, 350, 660, 970, 1280];
    const ROW_GAP = 156;

    // 1. Clusters (Column 0)
    clusters.forEach((c, idx) => {
      nodes.push({
        id: `cluster:${c.id}`,
        col: 0,
        x: COL_X[0],
        y: 50 + idx * ROW_GAP,
        w: NODE_W,
        h: NODE_H,
        kind: 'cluster',
        code: `反馈组 ${String(idx + 1).padStart(2, '0')}`,
        title: c.title,
        subtitle: `${c.signalIds.length} 条反馈`,
        statusLabel: LABELS[c.status] || c.status,
        tone: c.status === 'linked' ? 'green' : 'blue',
        detail: {
          heading: `反馈分组 · ${c.title}`,
          summary:
            signals.find((s) => s.id === c.signalIds[0])?.text ||
            '未找到原始反馈，需重新核对来源。',
          meta: `包含 ${c.signalIds.length} 条原始反馈 · 状态：${LABELS[c.status] || c.status}`,
          rawCluster: c,
        },
      });
    });

    // 2. Requirements / Specs (Column 1)
    requirements.forEach((r, idx) => {
      const nodeId = `spec:${r.id}`;
      nodes.push({
        id: nodeId,
        col: 1,
        x: COL_X[1],
        y: 50 + idx * ROW_GAP,
        w: NODE_W,
        h: NODE_H,
        kind: 'spec',
        code: `规范 ${String(idx + 1).padStart(2, '0')} · v${r.version}`,
        title: r.title,
        subtitle: `优先级 ${r.score.priority.toFixed(1)} · 完整度 ${r.quality.score}分`,
        statusLabel: LABELS[r.decision] || r.decision,
        tone: r.decision === 'approved' ? 'green' : r.decision === 'rejected' ? 'amber' : 'blue',
        detail: {
          heading: `需求规格 (/speckit.specify) · ${r.title}`,
          summary: r.story,
          scope: r.scope,
          acceptance: r.acceptance,
          meta: `状态：${LABELS[r.decision] || r.decision} · 版本 v${r.version}`,
          rawReq: r,
        },
      });
      const sourceCluster = clusters.find((c) => c.id === r.clusterId);
      if (sourceCluster) {
        edges.push({
          id: `e:cluster:${sourceCluster.id}->${nodeId}`,
          from: `cluster:${sourceCluster.id}`,
          to: nodeId,
          flow: 'data',
        });
      }
    });

    // 3. Technical Plans (Column 2)
    const taskItems: { id: string; planId: string; code: string; text: string; kind: '实现' | '验证' }[] = [];

    plans.forEach((p, idx) => {
      const approval = currentApproval(state,p);
      const nodeId = `plan:${p.id}`;
      nodes.push({
        id: nodeId,
        col: 2,
        x: COL_X[2],
        y: 50 + idx * ROW_GAP,
        w: NODE_W,
        h: NODE_H,
        kind: 'plan',
        code: `计划 ${String(idx + 1).padStart(2, '0')} · v${p.version}`,
        title: p.title,
        subtitle: `基线 ${p.baseCommit.slice(0, 8)} · ${p.budget}`,
        statusLabel: approval?.decision === 'approved' ? '方案已批准' : '待审批方案',
        tone: approval?.decision === 'approved' ? 'green' : 'amber',
        detail: {
          heading: `技术方案 (/speckit.plan) · ${p.title}`,
          summary: p.goal,
          scope: p.scope,
          acceptance: `不做：${p.nonGoals}\n回滚：${p.rollback}`,
          meta: `基线 Commit: ${p.baseCommit} · 预算: ${p.budget}`,
          rawPlan: p,
        },
      });

      const parentReq = requirements.find((r) => r.id === p.requirementId);
      if (parentReq) {
        edges.push({
          id: `e:spec:${parentReq.id}->${nodeId}`,
          from: `spec:${parentReq.id}`,
          to: nodeId,
          flow: 'execution',
        });
      }

      planTasks(p).forEach((task,index) => {
        taskItems.push({
          ...task, id:'task:'+p.id+':'+index, planId:p.id,
          code:task.kind+' '+String(taskItems.length+1).padStart(2,'0'),
        });
      });
    });

    // 4. Tasks (Column 3)
    taskItems.forEach((t, idx) => {
      nodes.push({
        id: t.id,
        col: 3,
        x: COL_X[3],
        y: 50 + idx * 142,
        w: NODE_W,
        h: 114,
        kind: 'task',
        code: t.code,
        title: t.text.slice(0, 36) + (t.text.length > 36 ? '…' : ''),
        subtitle: '来自'+plans.find(p=>p.id===t.planId)?.title,
        statusLabel: t.kind==='实现' ? '实施项' : '验收项',
        tone: 'blue',
        detail: {
          heading: `可执行研发任务 (${t.code})`,
          summary: t.text,
          meta: t.kind==='实现' ? '来自方案的修改范围' : '来自方案的验收标准',
        },
      });
      edges.push({
        id: `e:plan:${t.planId}->${t.id}`,
        from: `plan:${t.planId}`,
        to: t.id,
        flow: 'execution',
      });
    });

    // An old check may be informative, but cannot validate the current plan.
    const receipts = [
      ...evaluations.map(e=>({...e,kind:e.kind==='ci' ? '持续集成' : '评测'})),
      ...releases.map(e=>({...e,kind:'发布',status:'released'})),
    ];
    receipts.forEach((entry,idx)=>{
      const plan = plans.find(item=>item.id===entry.planId);
      const approval = plan && currentApproval(state,plan);
      const current = plan && approval?.decision==='approved' &&
        entry.planVersion===plan.version && entry.approvalId===approval.id;
      const label = entry.status==='released' ? '已登记发布' : LABELS[entry.status];
      const id = 'receipt:'+entry.kind+':'+entry.id;
      nodes.push({
        id,col:4,x:COL_X[4],y:50+idx*ROW_GAP,w:NODE_W,h:NODE_H,kind:'verify',
        code:entry.kind,title:plan?.title || '原方案待核对',subtitle:entry.commit.slice(0,12),
        statusLabel:current ? label : '历史记录',
        tone:!current ? 'neutral' : entry.status==='failed' || entry.status==='pending' ? 'amber' : 'green',
        detail:{
          heading:entry.kind+' · '+label, summary:entry.note || '无备注',
          meta:entry.commit+' · '+iso(entry.createdAt)+(current ? '' : ' · 版本或批准记录已变化'),
        },
      });
      if (!current) return;
      edges.push({id:'receipt-edge:'+id,from:'plan:'+plan.id,to:id,flow:'dependency'});
    });
    const width=nodes.reduce((w,n)=>Math.max(w,n.x+n.w+40),360);
    const height=nodes.reduce((h,n)=>Math.max(h,n.y+n.h+60),260);
    return {nodes,edges,width,height};
  }, [clusters, requirements, plans, signals, evaluations, releases, state]);

  const selectedCanvasNode = useMemo(
    () =>
      canvasGraph.nodes.find((n) => n.id === canvasSelectedId) ||
      canvasGraph.nodes.find((n) => n.kind === 'spec') ||
      canvasGraph.nodes[0] ||
      null,
    [canvasGraph.nodes, canvasSelectedId],
  );

  if (access) return <BriefBoard restricted={access === 'restricted'}/>;
  if (localBrief) return <BriefBoard seed={localBrief} onBack={()=>setLocalBrief(null)} restricted={false}/>;

  const briefEntry=<button type="button" className="sk-btn is-small" disabled={writeDisabled}
    title="本机整理，仅带入当前标题和勾选的反馈正文"
    onClick={()=>setLocalBrief(projectSeed(product,signals,selectedSignals))}>
    <FileCode2 size={16}/>本机工程包{selectedSignals.length?' · '+selectedSignals.length+' 条':''}
  </button>;

  const draft = product && selectedCluster ? requirementDraft(product,selectedCluster,signals) : null;
  const chosenFeedback = signals.filter(signal=>selectedSignals.includes(signal.id));
  function reportProject() {
    if (!product) return;
    const report = renderReport({
      design:'brief', title:product.name,
      label:'项目评审 · ' + (LABELS[product.mode] || product.mode) + ' · v' + snapshot?.revision,
      context:product.goal || '目标待补充',
      facts:[requirements.length+' 条需求',plans.length+' 份方案',chosenFeedback.length+' 条选中反馈'],
      rows:[
        {heading:'目标用户与核心指标',
          body:(product.users || '用户待补充') + '\n' + (product.metric || '指标待补充')},
        ...requirements.map(req=>({
          heading:req.title+' · '+(LABELS[req.decision] || req.decision)+' v'+req.version,
          body:[req.story,req.scope].filter(Boolean).join('\n'),
          note:'验收　'+(req.acceptance || '待补充'),
          reference:chosenFeedback.flatMap((signal,index)=>
            req.links.some(link=>link.signalId===signal.id) ? ['关联反馈 F'+(index+1)] : []).join('、'),
        })),
        ...plans.map(plan=>({
          heading:plan.title+' · 方案 v'+plan.version,
          body:[plan.goal,plan.scope,plan.nonGoals && '边界　'+plan.nonGoals].filter(Boolean).join('\n'),
          note:'验收　'+(plan.acceptance || '待补充'),
          reference:['风险　'+(plan.risks || '待补充'),'回退　'+(plan.rollback || '待补充')].join('\n'),
        })),
        ...chosenFeedback.map((signal,index)=>({
          heading:'反馈 F'+(index+1), body:signal.text,reference:signal.source,
        })),
      ],
    });
    downloadFile(product.name+'-评审报告.html',report,'text/html;charset=utf-8');
    setToast({text:'已请求下载评审报告，附 '+chosenFeedback.length+' 条选中反馈'});
  }

  function exportProject() {
    if (!product) return;
    const bundle = [specMd, ...(plans.length ? [planMd, tasksMd] : [])];
    if (signals.length) bundle.push('## 反馈原文\n\n' + signals.map(s => '- ' + s.text).join('\n'));
    downloadFile(product.name+'-研发文档.md', bundle.join('\n\n---\n\n'));
    setToast({text: '已请求下载当前项目的研发文档'});
  }

  return (
    <div className="sk-shell">
      {/* Top Header */}
      <header className="sk-header">
        <div className="sk-brand">
          <div className="sk-logo">SK</div>
          <div>
            <div className="sk-title-row">
              <h1>SpecKit 研发工作台</h1>
            </div>
          </div>
        </div>

        {product && <details className="sk-project-menu"><summary>项目设置</summary><div className="sk-header-controls">
          <div className="sk-product-picker">
            <select
              aria-label="切换当前产品"
              disabled={!dataKnown || !state.products.length}
              value={pid}
              onChange={(e) => switchProduct(e.target.value)}
            >
              {!product && <option value="">尚未创建产品…</option>}
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({LABELS[p.mode] || p.mode})
                </option>
              ))}
            </select>
          </div>

          <button
            className="sk-btn"
            disabled={writeDisabled}
            onClick={() => setModal('product')}
          >
            <FolderPlus size={16} />
            {product ? '新建 / 编辑产品' : '新建产品'}
          </button>

          <button
            className="sk-btn"
            disabled={writeDisabled}
            onClick={() => void mutate({ type: 'sample.load' })}
          >
            <BookOpen size={16} />
            一键载入示例项目
          </button>

          <button
            className="sk-btn"
            disabled={busy || loading}
            onClick={() => void refresh()}
            title="刷新云端数据"
          >
            <RefreshCw size={16} className={loading ? 'sk-spin' : ''} />
          </button>
        </div></details>}
      </header>

      {loadError && (
        <div className="sk-banner is-error" role="alert">
          <AlertTriangle size={20} />
          <span>{loadError}</span>
          <button className="sk-btn is-small" onClick={() => void refresh()}>
            重试
          </button>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="sk-empty-hero">
          <LoaderCircle size={32} className="sk-spin" />
          <h2>正在同步 SpecKit 研发工作区…</h2>
        </div>
      ) : loadError && !product ? null : !product ? (
        <div className="sk-empty-hero">
          <Blueprint />
          <h2>开启第一个研发项目</h2>
          <div className="sk-btn-row">
            <button className="sk-btn is-primary" disabled={writeDisabled} onClick={() => void mutate({ type: 'sample.load' })}><BookOpen size={16}/>打开示例项目</button>
            <button className="sk-btn" disabled={writeDisabled} onClick={() => setModal('product')}><Plus size={16}/>新建项目</button>
            {briefEntry}
          </div>
        </div>
      ) : (
        <main className="sk-main">
          {/* Active Product Context Bar */}
          <section className="sk-product-strip">
            <Blueprint/>
            <div className="sk-product-meta">
              <span className="sk-pill is-blue">{LABELS[product.mode] || product.mode}</span>
              <h2>{product.name}</h2>
              {product.goal && <p>目标：{product.goal}</p>}
              {product.metric && <span className="sk-pill">核心指标：{product.metric}</span>}
            </div>
            <div className="sk-product-stats">
              <span>已同步 v{snapshot?.revision ?? 0} · 报告附 {chosenFeedback.length} 条勾选反馈</span>
              {briefEntry}
              <button className="sk-btn is-small" onClick={() => setActiveStage('delivery')}>
                <FileCode2 size={16}/>文档预览
              </button>
              <button className="sk-btn is-small" onClick={exportProject} title="含本项目所有反馈的 Markdown 文件">
                <Download size={16}/>下载项目文档
              </button>
              <button className="sk-btn is-small is-primary" onClick={reportProject} title="下载可打印的网页报告">
                <FileCheck2 size={16}/>评审报告
              </button>
            </div>
          </section>

          <nav className="sk-pipeline-nav" aria-label="项目工具">
        <button
          className={`sk-stage-tab ${activeStage === 'signals' ? 'is-active' : ''}`}
          aria-pressed={activeStage === 'signals'} onClick={() => setActiveStage('signals')}
        >
          <Inbox size={18} />
          <div className="sk-stage-text">
            <strong>收件箱</strong>
          </div>
          <em className="sk-count">{signals.length}</em>
        </button>

        <button
          className={`sk-stage-tab ${activeStage === 'specify' ? 'is-active' : ''}`}
          aria-pressed={activeStage === 'specify'} onClick={() => setActiveStage('specify')}
        >
          <Layers3 size={18} />
          <div className="sk-stage-text">
            <strong>需求</strong>
          </div>
          <em className="sk-count">{requirements.length}</em>
        </button>

        <button
          className={`sk-stage-tab ${activeStage === 'plan-tasks' ? 'is-active' : ''}`}
          aria-pressed={activeStage === 'plan-tasks'} onClick={() => setActiveStage('plan-tasks')}
        >
          <GitBranch size={18} />
          <div className="sk-stage-text">
            <strong>方案</strong>
          </div>
          <em className="sk-count">{plans.length}</em>
        </button>

        <button
          className={`sk-stage-tab ${activeStage === 'canvas' ? 'is-active' : ''}`}
          aria-pressed={activeStage === 'canvas'} onClick={() => setActiveStage('canvas')}
        >
          <Workflow size={18} />
          <div className="sk-stage-text">
            <strong>架构画布</strong>
          </div>
          <em className="sk-count">{canvasGraph.nodes.length}</em>
        </button>

        <button
          className={`sk-stage-tab ${activeStage === 'delivery' ? 'is-active' : ''}`}
          aria-pressed={activeStage === 'delivery'} onClick={() => setActiveStage('delivery')}
        >
          <Rocket size={18} />
          <div className="sk-stage-text">
            <strong>交付</strong>
          </div>
          <em className="sk-count">{releases.length + outcomes.length}</em>
        </button>
      </nav>

          {/* STAGE 1: SIGNALS & CLUSTERS */}
          {activeStage === 'signals' && (
            <div className="sk-bento-two">
              {/* Left: Raw User Feedback Inbox */}
              <section className="sk-card">
                <div className="sk-card-head">
                  <div>
                    <h3>用户反馈 ({signals.length})</h3>
                    <p>勾选相似反馈，即可归为一组。</p>
                  </div>
                  <div className="sk-btn-row">
                    <button
                      className="sk-btn is-small"
                      disabled={writeDisabled}
                      onClick={() => {
                        setImportText('');
                        setModal('import-signals');
                      }}
                    >
                      <Upload size={14} /> 批量导入
                    </button>
                    <button
                      className="sk-btn is-small is-primary"
                      disabled={writeDisabled}
                      onClick={() => setModal('add-signal')}
                    >
                      <Plus size={14} /> 添加反馈
                    </button>
                  </div>
                </div>

                <div className="sk-toolbar">
                  <div className="sk-search">
                    <Search size={16} />
                    <input
                      placeholder="搜索反馈原文、来源或用户标识…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <button
                    className="sk-btn is-small is-primary"
                    disabled={writeDisabled || selectedSignals.length === 0}
                    onClick={() => setModal('create-cluster')}
                  >
                    <Layers3 size={14} />
                    合并反馈 ({selectedSignals.length})
                  </button>
                </div>

                {filteredSignals.length === 0 ? (
                  <div className="sk-empty-box">
                    <Inbox size={26} />
                    <h4>暂无反馈记录</h4>
                    <p>录入一条原话，或从 CSV、JSON 批量导入。</p>
                  </div>
                ) : (
                  <div className="sk-signal-list">
                    {filteredSignals.map((s) => {
                      const checked = selectedSignals.includes(s.id);
                      const inCluster = clusters.some((c) => c.signalIds.includes(s.id));
                      return (
                        <label
                          key={s.id}
                          className={`sk-signal-item ${checked ? 'is-selected' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedSignals((prev) =>
                                checked ? prev.filter((id) => id !== s.id) : [...prev, s.id],
                              )
                            }
                          />
                          <div className="sk-signal-body">
                            <p>{s.text}</p>
                            <div className="sk-signal-meta">
                              <span>来源：{s.source || '手动录入'}</span>
                              <span>用户：{s.userKey || '匿名'}</span>
                              <span>{iso(s.createdAt)}</span>
                              <span className={`sk-pill ${inCluster ? 'is-green' : ''}`}>
                                {inCluster ? '已分组' : '待归类'}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Right: Pain-Point Clusters -> Convert to Spec */}
              <aside className="sk-card">
                <div className="sk-card-head">
                  <div>
                    <h3>反馈分组 ({clusters.length})</h3>
                    <p>选一组反馈，核对原文后拟定需求。</p>
                  </div>
                </div>

                {clusters.length === 0 ? (
                  <div className="sk-empty-box">
                    <Layers3 size={26} />
                    <h4>还没有反馈分组</h4>
                    <p>勾选相关反馈，点击「合并反馈」即可分组。</p>
                  </div>
                ) : (
                  <div className="sk-cluster-list">
                    {clusters.map((c) => {
                      const firstSignal = signals.find((s) => s.id === c.signalIds[0]);
                      const linkedReq = requirements.find((r) => r.clusterId === c.id);
                      return (
                        <article key={c.id} className="sk-cluster-card">
                          <div className="sk-cluster-top">
                            <span className="sk-pill is-blue">{c.signalIds.length} 条原始证据</span>
                            <span className={`sk-pill ${c.status === 'linked' ? 'is-green' : ''}`}>
                              {LABELS[c.status] || c.status}
                            </span>
                          </div>
                          <h4>{c.title}</h4>
                          {firstSignal && (
                            <blockquote className="sk-quote">“{firstSignal.text}”</blockquote>
                          )}
                          <div className="sk-cluster-actions">
                            <button
                              className="sk-btn is-small is-primary"
                              disabled={writeDisabled || c.status === 'discarded'}
                              onClick={() => {
                                setSelectedCluster(c);
                                setEditingRequirement(linkedReq || null);
                                setModal('requirement-editor');
                              }}
                            >
                              <FileCheck2 size={14} />
                              {linkedReq ? '编辑需求' : '拟定需求'}
                            </button>
                            <button
                              className="sk-btn is-small"
                              disabled={writeDisabled || c.status==='discarded' || !(snapshot?.connections?.engine || snapshot?.connections?.model)}
                              title="会提交本组反馈，由配置的分析服务处理"
                              onClick={()=>{
                                if (window.confirm('向已配置的分析服务提交本组反馈？本次请求可能产生模型费用。'))
                                  void mutate({type:'run.analyze',productId:pid,clusterId:c.id});
                              }}
                            >
                              <Sparkles size={14} /> {snapshot?.connections?.engine || snapshot?.connections?.model ? '分析反馈' : '未连接分析服务'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </aside>
            </div>
          )}

          {/* STAGE 2: /speckit.specify (REQUIREMENTS & SPEC) */}
          {activeStage === 'specify' && (
            <section className="sk-card">
              <div className="sk-card-head">
                <div>
                  <h3>需求评审</h3>
                  <p>
                    核对原文和验收条件。批准后即可制定技术方案。
                  </p>
                </div>
                <button
                  className="sk-btn is-primary"
                  onClick={() => setActiveStage('signals')}
                >
                  <Plus size={16} /> 从反馈组新建需求
                </button>
              </div>

              {requirements.length === 0 ? (
                <div className="sk-empty-box">
                  <Layers3 size={28} />
                  <h4>暂无需求规格 (Spec)</h4>
                  <p>在收件箱选择一组反馈，点击「拟定需求」。</p>
                </div>
              ) : (
                <div className="sk-spec-grid">
                  {requirements.map((r, idx) => (
                    <article key={r.id} className="sk-spec-card">
                      <div className="sk-spec-head">
                        <div className="sk-spec-title-group">
                          <span className="sk-spec-index">SPEC-{String(idx + 1).padStart(2, '0')}</span>
                          <h4>{r.title}</h4>
                          <span
                            className={`sk-pill ${
                              r.decision === 'approved'
                                ? 'is-green'
                                : r.decision === 'rejected'
                                  ? 'is-red'
                                  : 'is-amber'
                            }`}
                          >
                            {LABELS[r.decision] || r.decision} · v{r.version}
                          </span>
                        </div>
                        <div className="sk-spec-scores">
                          <span className="sk-pill">材料完整度 {r.quality.score}分</span>
                          <span className="sk-pill is-blue">
                            优先级 {r.score.priority.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      <div className="sk-spec-columns">
                        <div className="sk-spec-box">
                          <strong>问题背景</strong>
                          <p>{r.story}</p>
                        </div>
                        <div className="sk-spec-box">
                          <strong>功能范围与边界</strong>
                          <p>{r.scope}</p>
                        </div>
                        <div className="sk-spec-box">
                          <strong>验收标准</strong>
                          <p>{r.acceptance}</p>
                        </div>
                      </div>

                      {!!r.quality.missing.length && <p className="sk-review-missing">待补充　{r.quality.missing.join('、')}</p>}
                      {r.decisionNote && (
                        <div className="sk-decision-note">
                          <strong>评审意见：</strong> {r.decisionNote}
                        </div>
                      )}

                      <div className="sk-spec-actions">
                        <button
                          className="sk-btn is-small"
                          disabled={writeDisabled}
                          onClick={() => {
                            const cluster = clusters.find((c) => c.id === r.clusterId);
                            if (cluster) {
                              setSelectedCluster(cluster);
                              setEditingRequirement(r);
                              setModal('requirement-editor');
                            }
                          }}
                        >
                          编辑需求
                        </button>

                        {r.decision !== 'approved' && (
                          <button
                            className="sk-btn is-small is-primary"
                            disabled={writeDisabled || !!r.quality.missing.length}
                            onClick={() =>
                              void mutate({
                                type: 'requirement.decide',
                                productId: pid,
                                requirementId: r.id,
                                decision: 'approved',
                                note: '需求边界与验收标准清晰，批准进入技术方案阶段。',
                              })
                            }
                          >
                            <Check size={14} /> 批准需求
                          </button>
                        )}

                        {r.decision === 'approved' && (
                          <button
                            className="sk-btn is-small is-primary"
                            disabled={writeDisabled}
                            onClick={() => {
                              setTargetRequirementForPlan(r);
                              setEditingPlan(plans.find((p) => p.requirementId === r.id) || null);
                              setModal('plan-editor');
                            }}
                          >
                            <GitBranch size={14} /> 编写技术方案 →
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* STAGE 3: /speckit.plan & /speckit.tasks */}
          {activeStage === 'plan-tasks' && (
            <section className="sk-card">
              <div className="sk-card-head">
                <div>
                  <h3>技术方案与任务</h3>
                  <p>定义修改范围、明确不做事项（Non-Goals）、风险与回滚方案，并自动拆解可执行检查清单</p>
                </div>
                {requirements.some((r) => r.decision === 'approved') && (
                  <button
                    className="sk-btn is-primary"
                    disabled={writeDisabled}
                    onClick={() => {
                      const approvedReq = requirements.find((r) => r.decision === 'approved')!;
                      setTargetRequirementForPlan(approvedReq);
                      setEditingPlan(null);
                      setModal('plan-editor');
                    }}
                  >
                    <Plus size={16} /> 新建技术方案
                  </button>
                )}
              </div>

              {plans.length === 0 ? (
                <div className="sk-empty-box">
                  <GitBranch size={28} />
                  <h4>还没有技术方案</h4>
                  <p>在需求页批准需求，点击「编写技术方案」。</p>
                </div>
              ) : (
                <div className="sk-spec-grid">
                  {plans.map((p, idx) => {
                    const approval = currentApproval(state,p);
                    const tasksList = planTasks(p).map(task=>'['+task.kind+'] '+task.text);
                    return (
                      <article key={p.id} className="sk-spec-card">
                        <div className="sk-spec-head">
                          <div className="sk-spec-title-group">
                            <span className="sk-spec-index">PLAN-{String(idx + 1).padStart(2, '0')}</span>
                            <h4>{p.title}</h4>
                            <span className="sk-pill">v{p.version}</span>
                            <span
                              className={`sk-pill ${
                                approval?.decision === 'approved' ? 'is-green' : 'is-amber'
                              }`}
                            >
                              {approval?.decision === 'approved' ? '方案已批准执行' : '待审批方案'}
                            </span>
                          </div>
                          <div className="sk-spec-scores">
                            <span className="sk-pill">基线: {p.baseCommit.slice(0, 10)}</span>
                            <span className="sk-pill">预算: {p.budget}</span>
                          </div>
                        </div>

                        <div className="sk-spec-columns">
                          <div className="sk-spec-box">
                            <strong>架构目标与修改范围 (Goal &amp; Scope)</strong>
                            <p>{p.goal}</p>
                            <p style={{ marginTop: 8, color: 'var(--sk-muted)' }}>范围：{p.scope}</p>
                          </div>
                          <div className="sk-spec-box">
                            <strong>非目标与风险回滚 (Non-Goals &amp; Rollback)</strong>
                            <p>不做：{p.nonGoals}</p>
                            <p style={{ marginTop: 8, color: 'var(--sk-muted)' }}>回滚：{p.rollback}</p>
                          </div>
                          <div className="sk-spec-box">
                            <strong>自动拆解任务清单</strong>
                            <ul className="sk-task-checklist">
                              {tasksList.map((t, i) => (
                                <li key={i}>
                                  <code>T{String(i + 1).padStart(2, '0')}</code> {t}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="sk-spec-actions">
                          <button
                            className="sk-btn is-small"
                            disabled={writeDisabled}
                            onClick={() => {
                              const req =
                                requirements.find((r) => r.id === p.requirementId);
                              setTargetRequirementForPlan(req || null);
                              setEditingPlan(p);
                              setModal('plan-editor');
                            }}
                          >
                            修订方案版本
                          </button>

                          {approval?.decision !== 'approved' && (
                            <button
                              className="sk-btn is-small is-primary"
                              disabled={writeDisabled}
                              onClick={() =>
                                void mutate({
                                  type: 'plan.approve',
                                  productId: pid,
                                  planId: p.id,
                                  decision: 'approved',
                                  note: `批准技术方案 v${p.version} 进入研发实施与交付阶段。`,
                                })
                              }
                            >
                              <Check size={14} /> 批准方案 v{p.version}
                            </button>
                          )}

                          <button
                            className="sk-btn is-small"
                            disabled={writeDisabled}
                            onClick={async () => {
                              const r = await mutate({
                                type: 'job.export',
                                productId: pid,
                                planId: p.id,
                              });
                              if (r) {
                                const exported = r.result as
                                  | { filename?: string; changePackage?: unknown }
                                  | undefined;
                                downloadFile(
                                  exported?.filename ?? `SpecKit-${p.title}-v${p.version}.json`,
                                  JSON.stringify(exported?.changePackage ?? r.result, null, 2),
                                  'application/json',
                                );
                              }
                            }}
                          >
                            <Download size={14} /> 导出变更执行包 (.json)
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* STAGE 4: ARCHITECTURE & COLLABORATION CANVAS (FROM AI-DEV-COLLABORATION-WORKBENCH) */}
          {activeStage === 'canvas' && !canvasGraph.nodes.length && (
            <section className="sk-card sk-empty-box">
              <Workflow size={34}/><h3>还没有关联的项目内容</h3>
              <button className="sk-btn is-primary" onClick={()=>setActiveStage('signals')}>
                {signals.length ? '选择反馈并分组' : '录入第一条反馈'}
              </button>
            </section>
          )}
          {activeStage === 'canvas' && !!canvasGraph.nodes.length && (
            <div className="sk-canvas-layout">
              {/* Left: Directed SVG Node & Edge Graph Viewport */}
              <section className="sk-card sk-canvas-card">
                <div className="sk-canvas-toolbar">
                  <div>
                    <h3>架构画布</h3>
                    <p>
                      选择节点，查看关联记录。
                    </p>
                  </div>
                  <div className="sk-canvas-controls"><button type="button" className="sk-btn is-small" aria-pressed={canvasList} onClick={() => setCanvasList(!canvasList)}>{canvasList ? '切换至画布' : '切换至节点列表'}</button>
                    <div className="sk-flow-filters" role="group" aria-label="关系流向筛选">
                      {(
                        [
                          ['all', '全部流向'],
                          ['execution', '执行流 (Spec→Plan→Task)'],
                          ['data', '数据流 (证据→交付包)'],
                          ['dependency', '依赖/验收依据'],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          className={`sk-btn is-small ${canvasFilter === k ? 'is-primary' : ''}`}
                          onClick={() => setCanvasFilter(k)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className={`sk-btn is-small ${canvasFocusRelated ? 'is-primary' : ''}`}
                      onClick={() => setCanvasFocusRelated((v) => !v)}
                    >
                      {canvasFocusRelated ? '★ 已聚焦关联链路' : '聚焦关联节点'}
                    </button>

                    <div className="sk-zoom-group">
                      <button
                        type="button"
                        className="sk-btn is-small"
                        aria-label="缩小画布"
                        onClick={() => setCanvasZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                      >
                        <ZoomOut size={15} />
                      </button>
                      <span>{Math.round(canvasZoom * 100)}%</span>
                      <button
                        type="button"
                        className="sk-btn is-small"
                        aria-label="放大画布"
                        onClick={() => setCanvasZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
                      >
                        <ZoomIn size={15} />
                      </button>
                      <button
                        type="button"
                        className="sk-btn is-small"
                        onClick={() => setCanvasZoom(1)}
                      >
                        100%
                      </button>
                    </div>
                  </div>
                </div>

                {/* Column Legend Headers */}
                <div className="sk-canvas-lanes">
                  <span>反馈组</span>
                  <span>需求</span>
                  <span>方案</span>
                  <span>任务</span>
                  <span>验收记录</span>
                </div>

                {canvasList ? <ol className="sk-node-list">{canvasGraph.nodes.map(node => <li key={node.id}><button type="button" aria-pressed={selectedCanvasNode?.id === node.id} onClick={() => setCanvasSelectedId(node.id)}><span>{node.code}</span>{node.title}</button></li>)}</ol> : <div className="sk-canvas-viewport" role="region" aria-label="SpecKit 架构节点画布">
                  <div
                    className="sk-canvas-size"
                    style={{
                      width: canvasGraph.width * canvasZoom,
                      height: canvasGraph.height * canvasZoom,
                    }}
                  >
                    <div
                      className="sk-canvas-plane"
                      style={{
                        width: canvasGraph.width,
                        height: canvasGraph.height,
                        transform: `scale(${canvasZoom})`,
                      }}
                    >
                      <svg
                        className="sk-canvas-svg"
                        width={canvasGraph.width}
                        height={canvasGraph.height}
                        viewBox={`0 0 ${canvasGraph.width} ${canvasGraph.height}`}
                        fill="none"
                        aria-hidden="true"
                      >
                        <defs>
                          <marker id="sk-arrow-execution" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                            <path d="M1 1 L7 4 L1 7" stroke="#1e3a8a" strokeWidth="1.6" fill="none" />
                          </marker>
                          <marker id="sk-arrow-data" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                            <path d="M1 1 L7 4 L1 7" stroke="#047857" strokeWidth="1.6" fill="none" />
                          </marker>
                          <marker id="sk-arrow-dependency" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                            <path d="M1 1 L7 4 L1 7" stroke="#b45309" strokeWidth="1.6" fill="none" />
                          </marker>
                        </defs>
                        {canvasGraph.edges
                          .filter((e) => canvasFilter === 'all' || e.flow === canvasFilter)
                          .map((e) => {
                            const fromNode = canvasGraph.nodes.find((n) => n.id === e.from);
                            const toNode = canvasGraph.nodes.find((n) => n.id === e.to);
                            if (!fromNode || !toNode) return null;
                            const sx = fromNode.x + fromNode.w;
                            const sy = fromNode.y + fromNode.h / 2;
                            const tx = toNode.x;
                            const ty = toNode.y + toNode.h / 2;
                            const bend = Math.max(45, Math.abs(tx - sx) / 2);
                            const d = `M ${sx} ${sy} C ${sx + bend} ${sy}, ${tx - bend} ${ty}, ${tx} ${ty}`;
                            const isRelated =
                              !selectedCanvasNode ||
                              selectedCanvasNode.id === e.from ||
                              selectedCanvasNode.id === e.to;
                            const dimmed = canvasFocusRelated && !isRelated;
                            return (
                              <path
                                key={e.id}
                                d={d}
                                className={`sk-canvas-edge is-${e.flow} ${dimmed ? 'is-dimmed' : ''} ${isRelated ? 'is-related' : ''}`}
                                markerEnd={`url(#sk-arrow-${e.flow})`}
                              />
                            );
                          })}
                      </svg>

                      {canvasGraph.nodes.map((node) => {
                        const isSelected = selectedCanvasNode?.id === node.id;
                        const isConnected =
                          !selectedCanvasNode ||
                          selectedCanvasNode.id === node.id ||
                          canvasGraph.edges.some(
                            (e) =>
                              (e.from === selectedCanvasNode.id && e.to === node.id) ||
                              (e.to === selectedCanvasNode.id && e.from === node.id),
                          );
                        const dimmed = canvasFocusRelated && !isConnected;
                        return (
                          <button
                            key={node.id}
                            type="button"
                            className={`sk-canvas-node is-${node.tone} ${isSelected ? 'is-selected' : ''} ${
                              dimmed ? 'is-dimmed' : ''
                            }`}
                            style={{
                              left: node.x,
                              top: node.y,
                              width: node.w,
                              height: node.h,
                            }}
                            aria-pressed={isSelected}
                            onClick={() => setCanvasSelectedId(node.id)}
                          >
                            <div className="sk-canvas-node-top">
                              <span className="sk-canvas-node-code">{node.code}</span>
                              <span className={`sk-pill is-${node.tone}`}>{node.statusLabel}</span>
                            </div>
                            <strong className="sk-canvas-node-title">{node.title}</strong>
                            <span className="sk-canvas-node-sub">{node.subtitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>}
              </section>

              {/* Right: Live Node Inspector & Direct Spec/Plan Quick Actions */}
              <aside className="sk-card sk-canvas-inspector">
                {selectedCanvasNode ? (
                  <div className="sk-inspector-stack">
                    <div className="sk-card-head">
                      <div>
                        <span className={`sk-pill is-${selectedCanvasNode.tone}`}>
                          {selectedCanvasNode.code} · {selectedCanvasNode.statusLabel}
                        </span>
                        <h3 style={{ marginTop: 8 }}>{selectedCanvasNode.detail.heading}</h3>
                        {selectedCanvasNode.detail.meta && <p>{selectedCanvasNode.detail.meta}</p>}
                      </div>
                    </div>

                    <div className="sk-spec-box">
                      <strong>主要内容</strong>
                      <p>{selectedCanvasNode.detail.summary}</p>
                    </div>

                    {selectedCanvasNode.detail.scope && (
                      <div className="sk-spec-box">
                        <strong>实现范围</strong>
                        <p>{selectedCanvasNode.detail.scope}</p>
                      </div>
                    )}

                    {selectedCanvasNode.detail.acceptance && (
                      <div className="sk-spec-box">
                        <strong>验收与回滚</strong>
                        <p>{selectedCanvasNode.detail.acceptance}</p>
                      </div>
                    )}

                    <div className="sk-btn-row" style={{ paddingTop: 8 }}>
                      {selectedCanvasNode.detail.rawCluster && (
                        <button
                          type="button"
                          className="sk-btn is-small is-primary"
                          disabled={writeDisabled}
                          onClick={() => {
                            setSelectedCluster(selectedCanvasNode.detail.rawCluster!);
                            setEditingRequirement(
                              requirements.find(
                                (r) => r.clusterId === selectedCanvasNode.detail.rawCluster!.id,
                              ) || null,
                            );
                            setModal('requirement-editor');
                          }}
                        >
                          <FileCheck2 size={14} /> 编辑关联需求
                        </button>
                      )}

                      {selectedCanvasNode.detail.rawReq && (
                        <>
                          <button
                            type="button"
                            className="sk-btn is-small"
                            disabled={writeDisabled}
                            onClick={() => {
                              const req = selectedCanvasNode.detail.rawReq!;
                              const cluster =
                                clusters.find((c) => c.id === req.clusterId);
                              if (cluster) {
                                setSelectedCluster(cluster);
                                setEditingRequirement(req);
                                setModal('requirement-editor');
                              }
                            }}
                          >
                            编辑 Spec
                          </button>
                          <button
                            type="button"
                            className="sk-btn is-small is-primary"
                            disabled={writeDisabled}
                            onClick={() => {
                              const req = selectedCanvasNode.detail.rawReq!;
                              setTargetRequirementForPlan(req);
                              setEditingPlan(plans.find((p) => p.requirementId === req.id) || null);
                              setModal('plan-editor');
                            }}
                          >
                            <GitBranch size={14} /> 编写 / 更新技术方案
                          </button>
                        </>
                      )}

                      {selectedCanvasNode.detail.rawPlan && (
                        <button
                          type="button"
                          className="sk-btn is-small is-primary"
                          disabled={writeDisabled}
                          onClick={() => {
                            const p = selectedCanvasNode.detail.rawPlan!;
                            const req =
                              requirements.find((r) => r.id === p.requirementId);
                            setTargetRequirementForPlan(req || null);
                            setEditingPlan(p);
                            setModal('plan-editor');
                          }}
                        >
                          修订此技术方案
                        </button>
                      )}

                      <button
                        type="button"
                        className="sk-btn is-small"
                        onClick={() => setActiveStage('delivery')}
                      >
                        <FileCode2 size={14} /> 查看项目文档
                      </button>
                    </div>
                  </div>
                ) : null}
              </aside>
            </div>
          )}

          {/* STAGE 5: DELIVERY, VERIFICATION & SPECKIT MARKDOWN EXPORT */}
          {activeStage === 'delivery' && (
            <div className="sk-bento-two">
              {/* Left: Live SpecKit Artifact Generator (spec.md / plan.md / tasks.md) */}
              <section className="sk-card">
                <div className="sk-card-head">
                  <div>
                    <h3>项目文档</h3>
                    <p>按当前项目的需求和方案整理。</p>
                  </div>
                  <div className="sk-btn-row">
                    <button
                      className="sk-btn is-small"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(activePreviewText);
                          setToast({ text: `已复制 ${specPreviewTab}.md 到剪贴板` });
                        } catch {
                          setToast({ text: '请手动全选复制', error: true });
                        }
                      }}
                    >
                      <ClipboardCopy size={14} /> 复制当前 Markdown
                    </button>
                    <button
                      className="sk-btn is-small is-primary"
                      onClick={() =>
                        downloadFile(
                          `${product.name}-${specPreviewTab}.md`,
                          activePreviewText,
                        )
                      }
                    >
                      <Download size={14} /> 下载 {specPreviewTab}.md
                    </button>
                  </div>
                </div>

                <div className="sk-subtabs">
                  <button
                    className={specPreviewTab === 'spec' ? 'is-active' : ''}
                    onClick={() => setSpecPreviewTab('spec')}
                  >
                    <FileText size={15} /> spec.md (需求规格)
                  </button>
                  <button
                    className={specPreviewTab === 'plan' ? 'is-active' : ''}
                    onClick={() => setSpecPreviewTab('plan')}
                  >
                    <FileCode2 size={15} /> plan.md (技术方案)
                  </button>
                  <button
                    className={specPreviewTab === 'tasks' ? 'is-active' : ''}
                    onClick={() => setSpecPreviewTab('tasks')}
                  >
                    <FileCheck2 size={15} /> tasks.md (任务清单)
                  </button>
                </div>

                <pre className="sk-markdown-preview">{activePreviewText}</pre>
              </section>

              {/* Right: Verification Receipts & Outcomes */}
              <aside className="sk-card">
                <div className="sk-card-head">
                  <div>
                    <h3>交付验收与效果回看</h3>
                    <p>记录 CI 评测回执、上线提交记录与发布前后的核心指标对比</p>
                  </div>
                  {plans.length > 0 && (
                    <button
                      className="sk-btn is-small is-primary"
                      disabled={writeDisabled}
                      onClick={() => setModal('record-outcome')}
                    >
                      <Plus size={14} /> 记录效果指标
                    </button>
                  )}
                </div>

                <div className="sk-delivery-stats">
                  <div className="sk-stat-box">
                    <span>CI / 评测回执</span>
                    <strong>{evaluations.length}</strong>
                  </div>
                  <div className="sk-stat-box">
                    <span>发布登记</span>
                    <strong>{releases.length}</strong>
                  </div>
                  <div className="sk-stat-box">
                    <span>上线效果对照</span>
                    <strong>{outcomes.length}</strong>
                  </div>
                </div>

                {outcomes.length === 0 ? (
                  <div className="sk-empty-box">
                    <BarChart3 size={24} />
                    <h4>暂无上线效果观察记录</h4>
                    <p>方案发布后，可在此登记变更前后的核心指标窗口与样本量对照。</p>
                  </div>
                ) : (
                  <div className="sk-outcome-list">
                    {outcomes.map((o) => {
                      const diff = o.after - o.before;
                      return (
                        <article key={o.id} className="sk-outcome-card">
                          <div className="sk-outcome-top">
                            <strong>{o.metric}</strong>
                            <span className={`sk-pill ${diff >= 0 ? 'is-green' : 'is-amber'}`}>
                              {diff >= 0 ? `+${diff}` : diff} {o.unit}
                            </span>
                          </div>
                          <p>
                            变更前：{o.before} {o.unit} ({o.beforeWindow}) → 变更后：{o.after} {o.unit} ({o.afterWindow})
                          </p>
                          <small>样本量 N={o.sampleSize} · 来源：{o.source}</small>
                        </article>
                      );
                    })}
                  </div>
                )}
              </aside>
            </div>
          )}
        </main>
      )}

      {/* Toast */}
      {toast && (
        <div className={`sk-toast ${toast.error ? 'is-error' : ''}`} role="status">
          <CheckCircle2 size={18} />
          <span>{toast.text}</span>
        </div>
      )}

      {/* MODAL: Create / Edit Product */}
      {modal === 'product' && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal" role="dialog" aria-modal="true" aria-label="产品配置">
            <header className="sk-modal-head">
              <h2>{product ? '新建或更新产品工作区' : '创建产品工作区'}</h2>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <form
              className="sk-form"
              onChange={() => setDraftChanged(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const mode = String(f.get('actionMode') || 'create');
                const payload = {
                  name: String(f.get('name') || ''),
                  description: String(f.get('description') || ''),
                  users: String(f.get('users') || ''),
                  goal: String(f.get('goal') || ''),
                  metric: String(f.get('metric') || ''),
                  repository: String(f.get('repository') || ''),
                };
                const r = await mutate(
                  mode === 'update' && product
                    ? { type: 'product.update', productId: product.id, ...payload }
                    : { type: 'product.create', ...payload },
                );
                if (r) {
                  if (mode === 'create') {
                    switchProduct(r.state.products.at(-1)?.id ?? '');
                  }
                  setModal('');
                }
              }}
            >
              {product && (
                <label className="sk-field">
                  <span>操作方式</span>
                  <select name="actionMode" defaultValue="update">
                    <option value="update">更新当前产品（{product.name}）</option>
                    <option value="create">创建一个全新的产品</option>
                  </select>
                </label>
              )}
              <label className="sk-field">
                <span>产品名称</span>
                <input
                  name="name"
                  required
                  defaultValue={product?.name || ''}
                  placeholder="如：丁康个人 AI 研发工作台"
                />
              </label>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>目标用户</span>
                  <input
                    name="users"
                    defaultValue={product?.users || ''}
                    placeholder="如：AI 工程师与独立开发者"
                  />
                </label>
                <label className="sk-field">
                  <span>核心观测指标</span>
                  <input
                    name="metric"
                    defaultValue={product?.metric || ''}
                    placeholder="如：首次任务完成率 (%)"
                  />
                </label>
              </div>
              <label className="sk-field">
                <span>当前产品目标</span>
                <input
                  name="goal"
                  defaultValue={product?.goal || ''}
                  placeholder="本阶段最核心的演进目标是什么？"
                />
              </label>
              <label className="sk-field">
                <span>Git 仓库地址（可选）</span>
                <input
                  name="repository"
                  defaultValue={product?.repository || ''}
                  placeholder="https://github.com/Adversit/dingkang"
                />
              </label>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button type="submit" className="sk-btn is-primary" disabled={busy}>
                  <Save size={16} /> 保存产品
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL: Add Single Signal */}
      {modal === 'add-signal' && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal" role="dialog" aria-modal="true" aria-label="添加反馈">
            <header className="sk-modal-head">
              <h2>添加用户反馈</h2>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <form
              className="sk-form"
              onChange={() => setDraftChanged(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const r = await mutate({
                  type: 'signals.import',
                  productId: pid,
                  items: [
                    {
                      text: String(f.get('text') || ''),
                      source: String(f.get('source') || '手动录入'),
                      userKey: String(f.get('userKey') || 'user-01'),
                      redacted: true,
                    },
                  ],
                });
                if (r) setModal('');
              }}
            >
              <label className="sk-field">
                <span>反馈原文（请先移除个人信息）</span>
                <textarea
                  name="text"
                  rows={4}
                  required
                  autoFocus
                  placeholder="用户遇到的真实阻碍或需求原话…"
                />
              </label>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>反馈来源</span>
                  <input name="source" placeholder="如用户访谈" />
                </label>
                <label className="sk-field">
                  <span>匿名用户标识</span>
                  <input name="userKey" placeholder="匿名标记，可不填" />
                </label>
              </div>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button type="submit" className="sk-btn is-primary" disabled={busy}>
                  <Plus size={16} /> 保存反馈
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL: Batch Import Signals */}
      {modal === 'import-signals' && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal" role="dialog" aria-modal="true" aria-label="批量导入反馈">
            <header className="sk-modal-head">
              <h2>批量导入 CSV / JSON 反馈</h2>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <div className="sk-form">
              <div className="sk-btn-row">
                <button
                  type="button"
                  className="sk-btn is-small"
                  onClick={() => downloadFile('SpecKit-feedback-template.csv', CSV_TEMPLATE, 'text/csv')}
                >
                  下载 CSV 模板
                </button>
              </div>
              <label className="sk-field">
                <span>粘贴 CSV 或 JSON 内容</span>
                <textarea
                  rows={7}
                  value={importText}
                  onChange={(e) => {setDraftChanged(true);setImportText(e.target.value);}}
                  placeholder={CSV_TEMPLATE}
                />
              </label>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button
                  type="button"
                  className="sk-btn is-primary"
                  disabled={busy || !importText.trim()}
                  onClick={async () => {
                    try {
                      const items = parseSignals(importText);
                      const r = await mutate({
                        type: 'signals.import',
                        productId: pid,
                        items,
                      });
                      if (r) setModal('');
                    } catch (err) {
                      setToast({
                        text: err instanceof Error ? err.message : '解析失败',
                        error: true,
                      });
                    }
                  }}
                >
                  导入反馈
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* MODAL: Create Cluster */}
      {modal === 'create-cluster' && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal" role="dialog" aria-modal="true" aria-label="新建反馈组">
            <header className="sk-modal-head">
              <h2>将 {selectedSignals.length} 条反馈归为一组</h2>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <form
              className="sk-form"
              onChange={() => setDraftChanged(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const r = await mutate({
                  type: 'cluster.create',
                  productId: pid,
                  title: String(f.get('title') || ''),
                  signalIds: selectedSignals,
                });
                if (r) {
                  setSelectedSignals([]);
                  setModal('');
                }
              }}
            >
              <label className="sk-field">
                <span>分组标题</span>
                <input
                  name="title"
                  required
                  autoFocus
                  maxLength={300}
                  defaultValue={chosenFeedback[0]?.text.split('\n')[0].slice(0,70) || ''}
                  placeholder="概括这组反馈共同关注的事"
                />
              </label>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button type="submit" className="sk-btn is-primary" disabled={busy}>
                  新建反馈组
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL: Requirement / Spec Editor */}
      {modal === 'requirement-editor' && selectedCluster && draft && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal is-wide" role="dialog" aria-modal="true" aria-label="编写需求规格 Spec">
            <header className="sk-modal-head">
              <div>
                <h2>{editingRequirement ? '编辑需求' : '拟定需求'}</h2>
                <p>关联反馈组　{selectedCluster.title}</p>
              </div>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <form
              className="sk-form"
              onChange={() => setDraftChanged(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const links: EvidenceLink[] = [];
                draft.entries.forEach((signal,index)=>{
                  const relation = f.get('relation-'+index) as EvidenceLink['relation'] | '';
                  if (relation) links.push({signalId:signal.id,relation,note:String(f.get('note-'+index) || '')});
                });
                if (links.length>100) {
                  setToast({text:'一份需求最多关联 100 条证据，请取消部分标注。', error:true});
                  return;
                }
                const basePayload = {
                  productId: pid,
                  title: String(f.get('title') || ''),
                  story: String(f.get('story') || ''),
                  scope: String(f.get('scope') || ''),
                  acceptance: String(f.get('acceptance') || ''),
                  critic: String(f.get('critic') || ''),
                  impact: Number(f.get('impact')),
                  confidence: Number(f.get('confidence')),
                  effort: Number(f.get('effort')),
                  links,
                };
                const r = await mutate(
                  editingRequirement
                    ? {
                        type: 'requirement.update',
                        requirementId: editingRequirement.id,
                        ...basePayload,
                      }
                    : {
                        type: 'requirement.create',
                        clusterId: selectedCluster.id,
                        ...basePayload,
                      },
                );
                if (r && !r.result?.error) {
                  setModal('');
                  setActiveStage('specify');
                }
              }}
            >
              <label className="sk-field">
                <span>需求标题</span>
                <input
                  name="title"
                  required
                  defaultValue={editingRequirement?.title || selectedCluster.title}
                />
              </label>
              <label className="sk-field">
                <span>谁遇到了什么问题</span>
                <textarea
                  name="story"
                  rows={3}
                  placeholder="谁在什么场景遇到了什么问题？至少 12 字"
                  defaultValue={editingRequirement?.story ?? draft.story}
                />
              </label>
              <label className="sk-field">
                <span>功能范围与边界</span>
                <textarea
                  name="scope"
                  rows={3}
                  placeholder="本次要改什么，保留哪些边界？至少 8 字"
                  defaultValue={editingRequirement?.scope ?? draft.scope}
                />
              </label>
              <label className="sk-field">
                <span>验收标准</span>
                <textarea
                  name="acceptance"
                  rows={3}
                  placeholder="写明操作和可观察的结果，至少 12 字"
                  defaultValue={editingRequirement?.acceptance ?? draft.acceptance}
                />
              </label>
              <details className="sk-evidence-links" open>
                <summary>反馈证据 · {draft.entries.length} 条</summary>
                <p>请标明支持、反驳或证据不足。批准需求前，至少一条支持证据需有 4 字以上的说明。</p>
                {draft.entries.map((signal,index)=>{
                  const linked=editingRequirement?.links.find(link=>link.signalId===signal.id);
                  return <div key={signal.id}>
                    <p>{signal.text}</p>
                    <select name={'relation-'+index} aria-label={'第'+(index+1)+'条证据关系'}
                      defaultValue={linked?.relation || ''}>
                      <option value="">未标注</option>
                      <option value="supports">支持需求</option><option value="contradicts">反驳需求</option>
                      <option value="insufficient">证据不足</option>
                    </select>
                    <input name={'note-'+index} aria-label={'第'+(index+1)+'条证据说明'}
                      defaultValue={linked?.note || ''} placeholder="说明理由"/>
                  </div>;
                })}
              </details>
              <div className="sk-form-three">
                <label className="sk-field">
                  <span>影响度（1–5）</span>
                  <input
                    name="impact"
                    type="number"
                    min={1}
                    max={5}
                    required defaultValue={editingRequirement?.score.impact ?? 3}
                  />
                </label>
                <label className="sk-field">
                  <span>把握度（0–100%）</span>
                  <input
                    name="confidence"
                    type="number" required
                    min={0}
                    max={100}
                    defaultValue={editingRequirement?.score.confidence ?? 0}
                  />
                </label>
                <label className="sk-field">
                  <span>工作量（1–5）</span>
                  <input
                    name="effort"
                    type="number"
                    min={1}
                    max={5}
                    required defaultValue={editingRequirement?.score.effort ?? 3}
                  />
                </label>
              </div>
              <label className="sk-field">
                <span>风险与待核实项</span>
                <textarea
                  name="critic"
                  rows={2}
                  placeholder="还有哪些反例或条件需要核实？至少 8 字"
                  defaultValue={editingRequirement?.critic ?? ''}
                />
              </label>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button type="submit" className="sk-btn is-primary" disabled={busy}>
                  <Save size={16} /> 保存需求
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL: Plan Editor */}
      {modal === 'plan-editor' && targetRequirementForPlan && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal is-wide" role="dialog" aria-modal="true" aria-label="编写技术方案 Plan">
            <header className="sk-modal-head">
              <div>
                <h2>{editingPlan ? '修订技术方案' : '创建技术方案'}</h2>
                <p>关联需求　{targetRequirementForPlan.title}</p>
              </div>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <form
              className="sk-form"
              onChange={() => setDraftChanged(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const payload = {
                  productId: pid,
                  title: String(f.get('title') || ''),
                  goal: String(f.get('goal') || ''),
                  scope: String(f.get('scope') || ''),
                  nonGoals: String(f.get('nonGoals') || ''),
                  acceptance: String(f.get('acceptance') || ''),
                  risks: String(f.get('risks') || ''),
                  rollback: String(f.get('rollback') || ''),
                  baseCommit: String(f.get('baseCommit') || ''),
                  budget: String(f.get('budget') || ''),
                };
                const r = await mutate(
                  editingPlan
                    ? { type: 'plan.update', planId: editingPlan.id, ...payload }
                    : {
                        type: 'plan.create',
                        requirementId: targetRequirementForPlan.id,
                        ...payload,
                      },
                );
                if (r && !r.result?.error) {
                  setModal('');
                  setActiveStage('plan-tasks');
                }
              }}
            >
              <label className="sk-field">
                <span>技术方案名称</span>
                <input
                  name="title"
                  required
                  defaultValue={editingPlan?.title || `${targetRequirementForPlan.title} 技术实施方案`}
                />
              </label>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>基线 Commit (40 位 SHA)</span>
                  <input
                    name="baseCommit"
                    required
                    defaultValue={editingPlan?.baseCommit ?? ''}
                    pattern="[0-9a-fA-F]{40}" title="请填入完整的 40 位 Git 提交号"
                    placeholder="粘贴 git rev-parse HEAD 的输出"
                  />
                </label>
                <label className="sk-field">
                  <span>执行预算</span>
                  <input
                    name="budget"
                    required
                    defaultValue={editingPlan?.budget ?? ''} placeholder="例如 2 小时"
                  />
                </label>
              </div>
              <label className="sk-field">
                <span>变更目标</span>
                <textarea
                  name="goal"
                  rows={2}
                  required
                  defaultValue={editingPlan?.goal || targetRequirementForPlan.story}
                />
              </label>
              <label className="sk-field">
                <span>修改范围（每条分号或换行将自动拆解为 实现项）</span>
                <textarea
                  name="scope"
                  rows={3}
                  required
                  defaultValue={editingPlan?.scope || targetRequirementForPlan.scope}
                />
              </label>
              <label className="sk-field">
                <span>明确不做</span>
                <textarea
                  name="nonGoals"
                  rows={2}
                  required
                  defaultValue={editingPlan?.nonGoals ?? ''} placeholder="列出本轮明确不改的功能"
                />
              </label>
              <label className="sk-field">
                <span>验收标准（每条将自动拆解为 验证项）</span>
                <textarea
                  name="acceptance"
                  rows={3}
                  required
                  defaultValue={editingPlan?.acceptance || targetRequirementForPlan.acceptance}
                />
              </label>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>风险与防护措施</span>
                  <textarea
                    name="risks"
                    rows={2}
                    required
                    defaultValue={editingPlan?.risks ?? ''} placeholder="修改可能带来哪些风险？"
                  />
                </label>
                <label className="sk-field">
                  <span>回滚策略</span>
                  <textarea
                    name="rollback"
                    rows={2}
                    required
                    defaultValue={editingPlan?.rollback ?? ''} placeholder="失败后如何回到原状态？"
                  />
                </label>
              </div>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button type="submit" className="sk-btn is-primary" disabled={busy}>
                  <Save size={16} /> 保存技术方案
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL: Record Outcome */}
      {modal === 'record-outcome' && plans.length > 0 && (
        <div className="sk-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <section className="sk-modal" role="dialog" aria-modal="true" aria-label="记录效果观察">
            <header className="sk-modal-head">
              <h2>记录发布效果对照</h2>
              <button onClick={closeModal} aria-label="关闭">
                <X size={20} />
              </button>
            </header>
            <form
              className="sk-form"
              onChange={() => setDraftChanged(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const r = await mutate({
                  type: 'outcome.record',
                  productId: pid,
                  planId: String(f.get('planId') || plans[0].id),
                  metric: String(f.get('metric') || product.metric || '任务完成率'),
                  unit: String(f.get('unit') || '%'),
                  before: Number(f.get('before') || 0),
                  after: Number(f.get('after') || 0),
                  beforeWindow: String(f.get('beforeWindow') || '2026-11-01 ~ 2026-11-07'),
                  afterWindow: String(f.get('afterWindow') || '2026-11-08 ~ 2026-11-14'),
                  sampleSize: Number(f.get('sampleSize') || 100),
                  source: String(f.get('source') || '线上核心埋点看板'),
                  confounders: String(f.get('confounders') || '同期无其他重大改版干扰'),
                });
                if (r && !r.result?.error) setModal('');
              }}
            >
              <label className="sk-field">
                <span>关联技术方案</span>
                <select name="planId" defaultValue={plans[0].id}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (v{p.version})
                    </option>
                  ))}
                </select>
              </label>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>观测指标名称</span>
                  <input name="metric" required defaultValue={product.metric} placeholder="指标名称" />
                </label>
                <label className="sk-field">
                  <span>单位</span>
                  <input name="unit" required placeholder="例如 %" />
                </label>
              </div>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>变更前数值</span>
                  <input name="before" type="number" step="any" required placeholder="发布前实测值" />
                </label>
                <label className="sk-field">
                  <span>变更后数值</span>
                  <input name="after" type="number" step="any" required placeholder="发布后实测值" />
                </label>
              </div>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>变更前时间窗口</span>
                  <input name="beforeWindow" required placeholder="发布前的观测时间段" />
                </label>
                <label className="sk-field">
                  <span>变更后时间窗口</span>
                  <input name="afterWindow" required placeholder="发布后的观测时间段" />
                </label>
              </div>
              <div className="sk-form-two">
                <label className="sk-field">
                  <span>样本量 (N)</span>
                  <input name="sampleSize" type="number" min={1} required placeholder="参与统计的实际样本量" />
                </label>
                <label className="sk-field">
                  <span>数据来源</span>
                  <input name="source" required placeholder="数据出处" />
                </label>
              </div>
              <label className="sk-field">
                <span>潜在干扰因素说明</span>
                <textarea name="confounders" rows={2} required placeholder="影响本次对比的其他因素" />
              </label>
              <div className="sk-modal-actions">
                <button type="button" className="sk-btn" onClick={closeModal}>
                  取消
                </button>
                <button type="submit" className="sk-btn is-primary" disabled={busy}>
                  <Save size={16} /> 保存效果记录
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
