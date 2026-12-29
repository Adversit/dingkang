(() => {
  'use strict';

  const root = document.querySelector('#root');
  const base = '/api/m/novel-studio/';
  const E = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );

  const LAYER_LABELS = {
    world: '世界设定',
    belief: '人物认知',
    speech: '角色台词',
    plan: '剧情伏笔',
    unknown: '待归类',
  };

  let account = '', localMode = '';
  let archive = null;
  let version = 0;
  let projectId = '';
  let sceneId = '';
  let busy = false;
  let dirty = false;
  let loadError = '';
  let pending = null;
  let saveNotice = '';
  let conflict = false;
  let conflictRead = false;
  let modelStatus = '';

  // Local editor draft state
  let draftTitle = '';
  let draftBody = '';
  let centerMode = 'editor'; // 'editor' | 'canvas'
  let canvasZoom = 1;
  let focusWriting = false;
  let selection = null;
  let inspectedNodeId = 'prepare';
  let activeRightTab = 'assistant'; // 'assistant' | 'canon' | 'review'

  // AI Assistant state
  let aiInstruction = '';
  let aiStyle = 'general';
  let aiModel = '';
  let defaultModel = '';
  let availableModels = [];
  let aiCandidate = '';
  let candidateBasis = null;
  let aiIssues = [];
  let aiNotice = '';
  let aiStage = '';

  // Modals
  let modal = ''; // '' | 'new-project' | 'new-scene' | 'new-fact'

  const getProject = () => archive?.projects?.find((p) => p.id === projectId) || archive?.projects?.[0] || null;
  const getScene = () => {
    const p = getProject();
    return p?.scenes?.find((s) => s.id === sceneId) || p?.scenes?.[0] || null;
  };
  const getRevision = () => getScene()?.revisions?.at(-1) || null;
  const writesLocked = () => busy || pending || conflict;
  const pendingKey = () => 'novel-v4-command:' + account;
  const editorKey = (p = projectId, s = sceneId) => 'novel-v4-editor:' + JSON.stringify([account, p, s]);
  const contextKey = () => 'novel-active-context:' + account;

  function rememberEditor() {
    if (!account || !sceneId) return;
    try {
      if (dirty || aiCandidate || aiNotice) {
        sessionStorage.setItem(editorKey(), JSON.stringify({draftTitle, draftBody, dirty, aiCandidate, candidateBasis, aiNotice, aiIssues, baseVersion:conflict ? -1 : version}));
      } else {
        sessionStorage.removeItem(editorKey());
      }
      sessionStorage.setItem(contextKey(), JSON.stringify({projectId, sceneId}));
    } catch {
      saveNotice = '浏览器没有足够空间保存恢复记录。请复制当前正文与候选。';
    }
  }

  function headers() {
    return { 'Content-Type': 'application/json', 'X-Hub-User-Id': account };
  }

  function showToast(msg) {
    document.querySelector('.nv-toast')?.remove();
    const el = document.createElement('div');
    el.className = 'nv-toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  function syncDraftFromScene() {
    reading = false;
    proofing = false;
    lastTrial = null;
    const p = getProject();
    if (p && p.id !== projectId) projectId = p.id;
    const s = getScene();
    if (s && s.id !== sceneId) sceneId = s.id;
    draftTitle = s?.title || '';
    draftBody = s?.draft ?? s?.revisions?.at(-1)?.body ?? '';
    dirty = false;
    selection = null;
    aiCandidate = '';
    candidateBasis = null;
    aiIssues = [];
    aiNotice = '';
    const recovered = JSON.parse(sessionStorage.getItem(editorKey()) || 'null');
    if (recovered) {
      if (recovered.dirty) {
        draftTitle = recovered.draftTitle;
        draftBody = recovered.draftBody;
        dirty = draftTitle !== s?.title || draftBody !== s?.draft;
        if (dirty && recovered.baseVersion !== version && !pending) {
          conflict = true;
          saveNotice = '云端版本已变化，请核对正文后再保存本页修改。';
        }
      }
      aiCandidate = recovered.aiCandidate || '';
      candidateBasis = recovered.candidateBasis || null;
      aiIssues = recovered.aiIssues || [];
      aiNotice = recovered.aiNotice || '';
    }
  }

  async function loadCanon() {
    const res = await fetch(base + 'canon', {
      cache: 'no-store',
      headers: { 'X-Hub-User-Id': account },
    });
    const data = await res.json().catch(() => null);
    if (!archive && (res.status === 401 || res.status === 403)) {
      localMode = res.status === 403 ? 'member' : 'guest';
      account = projectId = sceneId = '';
      pending = null;
      return;
    }
    if (!res.ok || !data?.state || !Array.isArray(data.state.projects)) {
      throw new Error(data?.error || '无法读取小说档案');
    }
    archive = data.state;
    version = data.version;
    if (!archive.projects.some((p) => p.id === projectId)) {
      projectId = archive.projects[0]?.id || '';
    }
    const p = getProject();
    if (!p?.scenes?.some((s) => s.id === sceneId)) {
      sceneId = p?.scenes?.[0]?.id || '';
    }
    syncDraftFromScene();
  }

  async function sendCanonCommand(command, successToast) {
    if (busy || pending || conflict) return false;
    const next = {commandId:crypto.randomUUID(), expectedVersion:version, command};
    try {
      sessionStorage.setItem(pendingKey(), JSON.stringify(next));
    } catch {
      saveNotice = '无法保存待确认命令。请释放浏览器空间后重试。';
      render();
      return false;
    }
    pending = next;
    return sendPending(successToast);
  }

  async function sendPending(successToast) {
    if (!pending || busy || conflict) return false;
    busy = true;
    render();
    const payload = pending;
    try {
      const res = await fetch(base + 'canon', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        conflict = res.status === 409;
        if (res.status >= 400 && res.status < 500 && ![401,403,408,409,429].includes(res.status)) {
          sessionStorage.removeItem(pendingKey());
          pending = null;
        }
        throw new Error(`${data?.error || '保存失败'} (HTTP ${res.status})`);
      }
      if (!data?.state || !Number.isSafeInteger(data.version)) throw new Error('未收到有效回执，保存结果待确认。');
      archive = data.state;
      version = data.version;
      sessionStorage.removeItem(pendingKey());
      pending = null;
      saveNotice = '';
      const c = payload.command;
      if (c.projectId === projectId && c.sceneId === sceneId && (c.type === 'save_revision' || c.type === 'save_draft')) {
        dirty = draftTitle !== getScene()?.title || draftBody !== getScene()?.draft;
        rememberEditor();
      }
      if (successToast) showToast(successToast);
      return true;
    } catch (err) {
      saveNotice = (err.message || '无法联系服务器') + (conflict ? '。请读取云端版本并核对。' : pending ? '。待确认命令已保留，可重试原操作。' : '');
      return false;
    } finally {
      busy = false;
      render();
    }
  }

  async function loadModels() {
    modelStatus = '';
    try {
      const pr = await fetch(base + 'model-preference', {
        cache: 'no-store',
        headers: { 'X-Hub-User-Id': account },
      });
      const pd = await pr.json().catch(() => null);
      if (pr.ok && pd) {
        defaultModel = pd.model || pd.fallbackModel || '';
      } else modelStatus = pd?.error || '未能读取默认模型。';
    } catch { modelStatus = '未能读取默认模型。'; }
    try {
      const r = await fetch(base + 'models', {
        cache: 'no-store',
        headers: { 'X-Hub-User-Id': account },
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !Array.isArray(d?.models)) throw new Error(d?.error || `HTTP ${r.status}`);
      availableModels = (Array.isArray(d.writingModels) ? d.writingModels : d.models).filter(
        (x) => x && typeof x.id === 'string'
      );
    } catch (error) { modelStatus = '模型列表读取失败：' + error.message; }
    render();
  }

  async function handleSaveChapter(commitVersion = false) {
    const p = getProject();
    const s = getScene();
    if (busy || pending || conflict) return false;
    if (!p || !s) {
      showToast('请先创建一部作品与章节');
      return false;
    }
    const title = draftTitle;
    const body = draftBody;
    if (!title.trim() || (commitVersion && !body.trim())) {
      saveNotice = !title.trim() ? '请填写章节标题。' : '请填写正文再定稿。';
      render();
      return false;
    }
    const matches = () => projectId === p.id && sceneId === s.id && title === draftTitle && body === draftBody &&
      getScene()?.title === title && getScene()?.draft === body;
    if (s.title !== title || s.draft !== body) {
      const saved = await sendCanonCommand({type:'save_draft', projectId:p.id, sceneId:s.id, title, body},
        commitVersion ? '' : '章节草稿已保存');
      if (!saved || !matches()) return false;
    }
    if (commitVersion && (getRevision()?.title !== title || getRevision()?.body !== body)) {
      const ok = await sendCanonCommand(
        {
          type: 'save_revision',
          projectId: p.id,
          sceneId: s.id,
          revisionId: crypto.randomUUID(),
          title,
          body,
          summary: `正式版本 v${(s.revisions?.length || 0) + 1}`,
        },
        '已保存为正式章节版本（可用于 AI 续写与设定审阅）'
      );
      if (!ok || !matches() || getRevision()?.title !== title || getRevision()?.body !== body) return false;
    }
    dirty = false;
    rememberEditor();
    render();
    return true;
  }

  async function handleRunAIAssistant(mode) {
    // mode: 'draft' | 'review'
    if (busy || pending || conflict) return;
    const p = getProject();
    const s = getScene();
    if (!p || !s) {
      showToast('请先创建作品与章节');
      return;
    }
    if (dirty || !getRevision() || getRevision().body !== draftBody || getRevision().title !== draftTitle) {
      if (!await handleSaveChapter(true)) return;
    }
    const rev = getRevision();
    if (!rev) {
      showToast('请先点击「保存并定稿」生成基线版本后再调用 AI');
      return;
    }
    const instruction =
      aiInstruction.trim() ||
      (mode === 'review'
        ? '请检查当前章节正文与已收录设定是否存在人物性格、时间线或世界观冲突。'
        : '请顺着当前章节末尾的情节自然续写下一段场景，注重人物动作与细节张力。');

    busy = true;
    aiStage = 'context';
    aiNotice = '正在编译上下文与设定集…';
    render();

    let dispatched = false;
    try {
      const inputInstruction = aiInstruction;
      const ctxInput = {
        projectId: p.id,
        sceneId: s.id,
        revisionId: rev.id,
        instruction,
        storyMoment: '1',
        perspective: 'omniscient',
        pov: '',
        factIds: (p.facts || []).slice(0, 30).map((f) => f.id),
        model: aiModel,
        writingProfile: {
          styleId: aiStyle,
          authorConstraints: '',
          revealNow: '',
        },
      };
      const ctxRes = await fetch(base + 'context', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(ctxInput),
      });
      const ctxData = await ctxRes.json().catch(() => null);
      if (!ctxRes.ok || !ctxData?.previewHash) {
        throw new Error(ctxData?.error || '上下文编译失败，请检查模型设置');
      }
      if (ctxData.revisionId !== rev.id || ctxData.stateVersion !== version ||
          draftBody !== rev.body || draftTitle !== rev.title || sceneId !== s.id || projectId !== p.id ||
          aiInstruction !== inputInstruction || aiModel !== ctxInput.model || aiStyle !== ctxInput.writingProfile.styleId) {
        throw new Error('正文、指令或预览依据已变化，请重新运行。');
      }
      aiStage = mode;
      aiNotice = mode === 'draft' ? '正在调用模型生成续写段落…' : '正在调用模型执行一致性审阅…';
      render();

      dispatched = true;
      aiNotice = '模型请求已发出，结果待确认；重新运行可能产生新费用。';
      rememberEditor();
      const runRes = await fetch(base + mode, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          ...ctxInput,
          previewHash: ctxData.previewHash,
        }),
      });
      const runData = await runRes.json().catch(() => null);
      if (!runRes.ok) {
        if ([400,401,403,422,429].includes(runRes.status)) dispatched = false;
        throw new Error(`${runData?.error || '模型调用未完成'} (HTTP ${runRes.status})`);
      }

      if (mode === 'draft') {
        if (!runData?.text?.trim() || runData.previewHash !== ctxData.previewHash || runData.revisionId !== rev.id ||
            runData.stateVersion !== version) throw new Error('未收到与本次预览匹配的候选。');
        aiCandidate = runData.text;
        candidateBasis = {revisionId:rev.id, version};
        aiNotice = '已生成候选段落。' + (runData.model ? '实际模型：' + runData.model : '');
        showToast('AI 续写候选已生成');
      } else {
        if (!Array.isArray(runData?.issues) || runData.previewHash !== ctxData.previewHash ||
            runData.stateVersion !== version || runData.revisionId !== rev.id) throw new Error('未收到与本次预览匹配的审阅报告。');
        aiIssues = runData.issues;
        aiNotice = aiIssues.length
          ? `审阅完成：发现 ${aiIssues.length} 条潜在设定或逻辑提醒。`
          : '审阅完成：未发现明显的设定冲突。';
        activeRightTab = 'review';
        showToast('AI 一致性审阅已完成');
      }
      const fallback = runData.modelFallback;
      if (fallback?.selectedModel) {
        aiNotice += ` 本次从 ${fallback.requestedModel} 切换到 ${fallback.selectedModel}。`;
        if (fallback.defaultUpdated) { defaultModel = fallback.selectedModel; aiNotice += '默认模型已更新。'; }
      }
    } catch (err) {
      aiNotice = (err.message || 'AI 调用未成功') + (dispatched ? '。模型请求已发出，是否产生费用未知；重试会启动新请求。' : '');
      showToast(aiNotice);
    } finally {
      aiStage = '';
      rememberEditor();
      busy = false;
      render();
    }
  }

  function chapterStatus(characters = countCharacters(draftBody)) {
    const state = busy ? '正在同步…' : pending ? '保存待确认' : conflict ? '云端版本待核对' : dirty ? '有未保存修改' : '已同步';
    return `${state} · 本章 ${characters.toLocaleString('zh-CN')} 字`;
  }

  function candidateCurrent() {
    const rev = getRevision();
    return !!rev && candidateBasis?.revisionId === rev.id && candidateBasis.version === version &&
      rev.title === draftTitle && rev.body === draftBody && !pending && !conflict;
  }

  function recoveryControls() {
    if (!saveNotice && !pending && !conflict) return '';
    return `<section class="nv-notice nv-recovery" aria-label="保存状态"><p role="status">${E(saveNotice || '有待确认的存档操作，请重试原命令。')}</p>
      ${pending && !conflict ? '<button type="button" class="nv-btn" data-nv-act="retry-command">重试原操作</button>' : ''}
      ${conflict && !conflictRead ? '<button type="button" class="nv-btn" data-nv-act="read-conflict">读取云端版本</button>' : ''}
      ${conflict && conflictRead ? `<details open><summary>云端章节 · ${E(getScene()?.title || '')}</summary><pre>${E(getScene()?.draft || '')}</pre></details><button type="button" class="nv-btn" data-nv-act="resolve-conflict">已核对云端版本，保留本页编辑</button>` : ''}
    </section>`;
  }

  const marks = {
    workspace: '<path d="M3 5h18M3 12h18M3 19h18"/>',
    passage: '<path d="M9 4H4v14h5M15 6h5v14h-5M8 9h7M8 13h4"/>',
    focus: '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M9 12h6"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    pen: '<path d="m16 3 5 5-10 10-7 2 2-7Zm-7 12-5 5m9-14 5 5"/>',
    shuffle: '<path d="M21 5v5h-5M3 19v-5h5M5 9a8 8 0 0 1 15-1l1 2M3 14l1 2a8 8 0 0 0 15-1"/>',
    insert: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    proof: '<path d="M4 6h15M4 12h8M4 18h4m4-2 3 3 6-7"/>',
    book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
    page: '<path d="M5 3h14v18l-7-5-7 5Z"/>',
  };

  function mark(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18">${marks[name]}</svg>`;
  }

  function focusButton() {
    return `<button type="button" data-nv-act="focus-writing" aria-pressed="${focusWriting}">
      ${mark('focus')}<span>${focusWriting ? '退出专注' : '专注写作'}</span></button>`;
  }

  function shelfLink() {
    return `<a class="nv-shelf" href="shelf.html" target="_blank" rel="noopener" title="新窗口打开短篇书架">${mark('book')}短篇书架</a>`;
  }

  function studioShell(content) {
    const p = getProject();
    const s = getScene();
    return window.NovelStudio?.shell
      ? window.NovelStudio.shell({
          active: 'canvas', compact: true,
          title: p ? p.name : 'AI 小说工坊',
          content,
          status: s ? `<span class="nv-top-status">${chapterStatus()}</span>` : '',
          actions: s ? shelfLink()+focusButton() : '',
        })
      : `<main>${content}</main>`;
  }

  const openings = [
    '末班渡船靠岸时，码头上站着十年前的我。',
    '搬进老屋的第三天，墙上的地图多了一条河。',
    '外婆把一封信埋进花盆，第二年春天，信开了花。',
    '城里第一次下雪那天，所有的钟都慢了七分钟。',
  ];
  let opening = 0;
  let reading = false;
  let proofing = false;
  let writingCursor = 0;
  let writingScroll = 0;
  let lastTrial = null;
  let exportedDraft = '';

  function canUndoTrial() {
    return lastTrial && lastTrial.after === draftBody;
  }

  function replacePassage(field, text, start, end) {
    field.focus({preventScroll:true});
    field.setRangeText(text, start, end, 'select');
    field.dispatchEvent(new Event('input', {bubbles:true}));
  }

  async function openTrial(button) {
    const field = root.querySelector('#nv-draft-body');
    const text = field.value;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const scene = sceneId;
    const project = projectId;
    // The model list can finish loading and replace the DOM while the dialog is open.
    const current = () => project === projectId && scene === sceneId &&
      root.querySelector('#nv-draft-body')?.value === text;
    button.disabled = true;
    try {
      const tools = await import('./trial.mjs').catch(() => null);
      if (!tools) return showToast('试写工具未能打开，请继续在正文中编辑。');
      if (!current()) return showToast('正文已变动，请重新选择。');
      const part = tools.passage(text, start, end);
      if (!part) return showToast('请选择含有正文的段落。');
      const revision = await tools.tryPassage(part, countCharacters);
      if (!current()) return showToast('正文已变动，已保留当前内容。');
      const editor = root.querySelector('#nv-draft-body');
      if (revision === null) {
        editor.focus({preventScroll:true});
        editor.setSelectionRange(start, end);
        return;
      }
      replacePassage(editor, revision, part.start, part.end);
      lastTrial = {after:draftBody, start:part.start, end:part.start + revision.length, original:part.original};
      root.querySelector('[data-nv-act="undo-trial"]').hidden = false;
    } finally {
      button.disabled = !draftBody.trim();
    }
  }

  function countCharacters(text) {
    return Array.from(text.replace(/\s/g, '')).length;
  }

  function manuscriptStats(characters = countCharacters(draftBody)) {
    const paragraphs = draftBody.split(/\n/).filter(row => row.trim()).length;
    return characters + ' 字 · ' + paragraphs + ' 段';
  }

  function proofread() {
    const seen = new Map();
    const issues = [];
    let number = 0;
    const paired = {'“':'”','「':'」','《':'》','（':'）'};
    const open = [];
    for (const row of draftBody.matchAll(/[^\r\n]+/g)) {
      const text = row[0].trim();
      if (!text) continue;
      number++;
      if (seen.has(text)) issues.push({start:row.index,end:row.index+row[0].length,
        message:'第 '+number+' 段和第 '+seen.get(text)+' 段相同'});
      else seen.set(text,number);
      for (const mark of row[0].matchAll(/【待补.*?】|\[待补.*?\]|\bTODO\b|[“”「」《》（）]/giu)) {
        const symbol = mark[0];
        const start = row.index + mark.index;
        const target = {start,end:start+symbol.length,number};
        if (paired[symbol]) open.push({...target,symbol});
        else if (symbol.length>1) issues.push({...target,message:'第 '+number+' 段有待补标记'});
        else if (open.length && paired[open.at(-1).symbol]===symbol) open.pop();
        else issues.push({...target,message:'第 '+number+' 段的 '+symbol+' 缺少左侧符号'});
      }
    }
    for (const mark of open) issues.push({...mark,message:'第 '+mark.number+' 段的 '+mark.symbol+' 尚未闭合'});
    const list = issues.slice(0,12).map(item=>'<button type="button" data-nv-act="locate" data-begin="'+item.start+
      '" data-end="'+item.end+'">'+item.message+'</button>').join('');
    const extra = issues.length>12 ? '<span>先列出 12 处，修改后可再检查。</span>' : '';
    return '<section class="nv-proof" aria-label="本地校对">'+
      (list || '<p>未发现整段重复、待补标记或未成对的中文符号。</p>') +extra+'</section>';
  }

  function readingPage() {
    return '<div class="nv-read" tabindex="0"><h2>'+(E(draftTitle)||'未命名章节')+
      '</h2><p>'+(E(draftBody)||'回到写作，写下第一句。')+'</p></div>';
  }

  function writingTools() {
    return `<div class="nv-tools">
      <button type="button" data-nv-act="read-chapter" aria-pressed="${reading}">
        ${mark(reading ? 'pen' : 'eye')}${reading ? '继续写作' : '阅读预览'}</button>
      ${reading ? '' : `<button type="button" data-nv-act="trial" aria-keyshortcuts="Control+Enter Meta+Enter"
        title="试写选中文字，未选择时取当前段落（Ctrl / ⌘ + Enter）"
        aria-haspopup="dialog" ${draftBody.trim() ? '' : 'disabled'}>${mark('passage')}选段试写</button>`}
      <button type="button" data-nv-act="proofread" aria-pressed="${proofing}" ${draftBody.trim() ? '' : 'disabled'}>
        ${mark('proof')}<span>${proofing ? '收起校对' : '本地校对'}</span></button>
    </div>`;
  }

  function manuscript() {
    const disabled = !draftTitle.trim() && !draftBody.trim() ? 'disabled' : '';
    return `${reading ? readingPage() : `<input id="nv-draft-title" maxlength="100" autocomplete="off"
      aria-label="章节标题" placeholder="章节标题" value="${E(draftTitle)}">
      <textarea id="nv-draft-body" aria-label="章节正文" autocomplete="off" spellcheck="false"
        placeholder="写下第一句…">\n${E(draftBody)}</textarea>`}
      ${proofing ? proofread() : ''}
      <div class="nv-downloads">
        <span class="nv-count">${manuscriptStats()}</span>
        <button type="button" data-nv-act="undo-trial" ${!reading && canUndoTrial() ? '' : 'hidden'}>撤回试写</button>
        <button type="button" data-nv-act="download-md" ${disabled}>下载 MD</button>
        <button type="button" data-nv-act="download-txt" title="Ctrl / ⌘ + S" ${disabled}>下载 TXT</button>
        <button type="button" class="nv-solid" data-nv-act="edition" aria-haspopup="dialog">${mark('book')}一稿成书</button>
      </div>`;
  }

  function downloadChapter(markdown) {
    if (!draftTitle.trim() && !draftBody.trim()) return;
    const content = (draftTitle ? (markdown ? '# ' : '') + draftTitle + '\n\n' : '') + draftBody;
    const url = URL.createObjectURL(new Blob([content], {
      type: (markdown ? 'text/markdown' : 'text/plain') + ';charset=utf-8',
    }));
    const link = document.createElement('a');
    link.download = (draftTitle.trim() || '未命名章节').replace(/[\\/:*?"<>|]/g, '-') + (markdown ? '.md' : '.txt');
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (localMode) {
      exportedDraft = JSON.stringify([draftTitle, draftBody]);
      dirty = false;
    }
    showToast('已请求下载当前章节');
  }

  async function handleManuscript(action, file) {
    const trigger=root.querySelector('[data-nv-act="'+action+'"]');
    const body=draftBody, title=draftTitle;
    const sameDraft=()=>localMode && body===draftBody && title===draftTitle;
    const cursor=reading ? writingCursor : root.querySelector('#nv-draft-body').selectionStart;
    trigger.disabled=true;
    try {
      const tools=await import('./original.mjs');
      const picked=file ? await tools.openFile(file,dirty,()=>{
        if (!sameDraft()) return false;
        downloadChapter(true);
        return true;
      }) : await tools.openDirectory(body,cursor);
      if (!picked) return;
      if (!sameDraft()) return showToast('原稿有改动，已保留本页内容。');
      if (file) {
        draftTitle=picked.title;
        draftBody=picked.body;
        exportedDraft=JSON.stringify([draftTitle,draftBody]);
        dirty=false;
        approvedLeave=false;
        lastTrial=null;
      }
      if (reading || proofing || file) {
        reading=proofing=false;
        render();
      }
      const field=root.querySelector('#nv-draft-body');
      if (file) {
        tools.revealLine(field,0,0);
        showToast('已在本页打开，修改后请下载新稿。');
      } else if (picked.append) {
        field.setRangeText(picked.append,body.length,body.length,'end');
        field.dispatchEvent(new Event('input',{bubbles:true}));
        field.focus();
        field.scrollTop=field.scrollHeight;
      } else {
        tools.revealLine(field,picked.start,picked.end);
      }
    } catch (error) {
      showToast(error instanceof TypeError || error instanceof DOMException
        ? '未能打开，请重新选择本机文件或刷新工具。' : error.message);
    } finally {
      trigger.disabled=false;
    }
  }

  function inspiration() {
    return `<aside class="nv-cover" aria-label="开篇灵感">
      <div class="nv-night" aria-hidden="true"></div>
      <div class="nv-opening">
        <div><h2>开篇灵感</h2>
          <button type="button" data-nv-act="next-opening">${mark('shuffle')}换一句</button></div>
        <p id="nv-opening-text" aria-live="polite">${openings[opening]}</p>
        <button type="button" data-nv-act="use-opening">插入正文${mark('insert')}</button>
        ${shelfLink()}
      </div>
    </aside>`;
  }

  function localEditor() {
    return `<main class="nv-folio${focusWriting ? ' is-focused' : ''}">
      <header class="nv-mast">
        <a href="/" target="_top" data-studio-hub aria-label="工作空间" title="工作空间">${mark('workspace')}</a>
        <h1>小说工坊</h1>
        ${localMode === 'member' ? '<span>云端作品仅对站主开放</span>' :
          '<a href="/signin-with-chatgpt?return_to=%2F%3Fapp%3Dnovel-studio" target="_top">登录工作空间</a>'}
        ${focusButton()}
      </header>
      <article class="nv-book">
        ${inspiration()}
        <section class="nv-paper" aria-label="章节写作">
          <div class="nv-paper-toolbar">
            <div class="nv-file-bar">
              <span class="nv-local-note">${mark('page')}草稿只留在此页</span>
              <input type="file" id="nv-open-file" hidden accept=".txt,.md">
              <button type="button" title="选择 TXT 或 MD 文件" data-nv-act="open-file">打开原稿</button>
              <button type="button" aria-haspopup="dialog" data-nv-act="directory">章节目录</button>
            </div>
            ${writingTools()}
          </div>
          ${manuscript()}
        </section>
      </article>
    </main>`;
  }

  function projectForm(first) {
    return `<form id="nv-form-new-project" class="nv-form${first ? ' nv-paper nv-first' : ''}">
      ${first ? '<h2>写下第一章</h2>' : ''}
      <label class="nv-field"><span>小说名称</span>
        <input id="nv-new-name" name="name" required maxlength="100" placeholder="为故事取个名字" />
      </label>
      <label class="nv-field"><span>首章标题</span>
        <input id="nv-new-title" name="sceneTitle" required maxlength="100" value="第一章 序幕" />
      </label>
      <label class="nv-field"><span>开篇正文</span>
        <textarea id="nv-new-body" name="body" required maxlength="500000" rows="5"
          placeholder="${first ? '写下第一句，或试试开篇灵感。' : '从一个细节写起…'}"></textarea>
      </label>
      <div class="nv-modal-actions">
        ${first ? '' : '<button type="button" class="nv-btn" data-nv-act="close-modal">取消</button>'}
        <button type="submit" class="nv-btn is-primary" ${writesLocked() ? 'disabled' : ''}>创建作品</button>
      </div>
    </form>`;
  }

  function renderView() {
    if (localMode) return localEditor();
    if (!account || !archive) {
      return studioShell(`
        <div class="nv-onboarding">
          <div class="nv-onboarding-card">
            <h2>暂时无法读取小说档案</h2>
            <p>${E(loadError || '请检查网络连接后重试。')}</p>
            <button class="nv-btn is-primary" data-nv-act="reload">重新加载</button>
          </div>
        </div>
      `);
    }

    const projects = archive.projects || [];
    const p = getProject();
    const scenes = p?.scenes || [];
    const s = getScene();
    const facts = p?.facts || [];
    const rev = getRevision();
    const isRevisionSynced = !!rev && rev.body === draftBody && rev.title === draftTitle;

    if (!p) {
      return studioShell(`${recoveryControls()}<article class="nv-book nv-start">
        ${inspiration()}${projectForm(true)}
      </article>`);
    }

    return studioShell(`
      ${modal ? '' : recoveryControls()}
      <div data-view="${centerMode}" class="nv-workbench${focusWriting ? ' is-focused' : ''}">
        <!-- Column 1: Works & Chapters Directory -->
        <aside id="nv-chapters" class="nv-col-left" aria-label="作品与章节目录" tabindex="-1">
          <div class="nv-jacket" aria-hidden="true"></div>
          <a class="nv-jump" href="#nv-center">返回正文</a>
          <div class="nv-panel-block">
            <div class="nv-block-head">
              <strong>当前作品</strong>
              <button class="nv-btn is-small is-primary" type="button" data-nv-act="open-modal" data-modal="new-project">
                + 新建小说
              </button>
            </div>
            <select id="nv-project-select" class="nv-select" aria-label="切换小说作品">
              ${projects.map(item => `<option value="${E(item.id)}" ${item.id === p.id ? 'selected' : ''}>
                ${E(item.name)} (${item.scenes?.length || 0}章)</option>`).join('')}
            </select>
          </div>

          <div class="nv-panel-block nv-chapters-block">
            <div class="nv-block-head">
              <strong>章节目录 (${scenes.length})</strong>
              ${s ? '<button class="nv-btn is-small" type="button" data-nv-act="open-modal" data-modal="new-scene">+ 新建章节</button>' : ''}
            </div>
            ${
              scenes.length === 0
                ? ''
                : `<div class="nv-chapter-list">
                    ${scenes
                      .map((item, idx) => {
                        const active = item.id === s?.id;
                        const chars = countCharacters(active ? draftBody : item.draft ?? item.revisions?.at(-1)?.body ?? '');
                        return `
                          <button type="button" class="nv-chapter-item ${active ? 'is-active' : ''}" data-nv-act="select-scene" data-scene-id="${E(item.id)}">
                            <div class="nv-chapter-item-top">
                              <span class="nv-chapter-num">第 ${idx + 1} 章</span>
                              <span class="nv-chapter-words">${chars} 字</span>
                            </div>
                            <strong>${E((active ? draftTitle : item.title) || '未命名章节')}</strong>
                          </button>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </div>
        </aside>

        <!-- Column 2: Immersive Distraction-Free Chapter Editor -->
        <section id="nv-center" class="nv-col-center" aria-label="沉浸式正文编辑器" tabindex="-1">
          <div class="nv-editor-actions">
            <a class="nv-jump" href="#nv-chapters">目录</a>
            ${s ? `
              <div class="nv-mode-toggle" role="group" aria-label="创作视图切换">
                <button type="button" class="nv-mode-btn ${centerMode === 'editor' ? 'is-active' : ''}"
                  aria-pressed="${centerMode === 'editor'}" data-nv-act="center-mode" data-mode="editor">正文</button>
                <button type="button" class="nv-mode-btn ${centerMode === 'canvas' ? 'is-active' : ''}"
                  aria-pressed="${centerMode === 'canvas'}" data-nv-act="center-mode" data-mode="canvas">流程画布</button>
              </div>
              <button class="nv-btn is-small" type="button" data-nv-act="save-draft" ${writesLocked() ? 'disabled' : ''}>保存草稿</button>
              <button class="nv-btn is-small is-primary" type="button" data-nv-act="save-revision" ${writesLocked() ? 'disabled' : ''}>保存并定稿</button>
              <a class="nv-jump" href="#nv-assistant">助手</a>` : ''}
          </div>
          ${!s ? `<div class="nv-empty-editor">
              <h2>${E(p.name)}</h2>
              <button class="nv-btn is-primary" type="button" data-nv-act="open-modal" data-modal="new-scene">写下第一章</button>
            </div>` : centerMode === 'canvas'
              ? renderExecutionCanvas(p, s, facts, isRevisionSynced)
              : `<div class="nv-paper">
                <div class="nv-paper-toolbar">
                  <span class="nv-version-badge">${mark('page')}<span>${isRevisionSynced ? '已定稿 v' + s.revisions.length : '草稿'}</span></span>
                  ${writingTools()}
                </div>
                ${manuscript()}
              </div>`}
        </section>

        <!-- Column 3: AI Co-Pilot & Worldbuilding Canon -->
        <aside id="nv-assistant" class="nv-col-right" aria-label="AI 创作助手与设定集" tabindex="-1">
          <a class="nv-jump" href="#nv-center">返回正文</a>
          <div class="nv-right-tabs">
            <button
              type="button"
              class="${activeRightTab === 'assistant' ? 'is-active' : ''}"
              data-nv-act="right-tab"
              data-tab="assistant"
            >
              AI 续写助手
            </button>
            <button
              type="button"
              class="${activeRightTab === 'canon' ? 'is-active' : ''}"
              data-nv-act="right-tab"
              data-tab="canon"
            >
              设定集 (${facts.length})
            </button>
            <button
              type="button"
              class="${activeRightTab === 'review' ? 'is-active' : ''}"
              data-nv-act="right-tab"
              data-tab="review"
            >
              审阅 (${aiIssues.length})
            </button>
          </div>

          ${
            activeRightTab === 'assistant'
              ? `
                <div class="nv-right-body">
                  <label class="nv-field">
                    <span>叙事风格</span>
                    <select id="nv-ai-style" class="nv-select">
                      <option value="general" ${aiStyle === 'general' ? 'selected' : ''}>通用文学叙事</option>
                      <option value="xuanhuan" ${aiStyle === 'xuanhuan' ? 'selected' : ''}>东方玄幻 · 布局悟道</option>
                      <option value="mystery" ${aiStyle === 'mystery' ? 'selected' : ''}>悬疑推理 · 线索伏笔</option>
                    </select>
                  </label>

                  <label class="nv-field"><span>写作模型</span>
                    <input id="nv-ai-model" list="nv-models" maxlength="101" value="${E(aiModel)}" placeholder="${E(defaultModel || '留空使用默认模型')}">
                    <datalist id="nv-models">${availableModels.map(m => `<option value="${E(m.id)}"></option>`).join('')}</datalist>
                  </label>
                  <div class="nv-btn-row"><button type="button" class="nv-btn is-small" data-nv-act="refresh-models">刷新模型</button><a class="nv-btn is-small" href="model-settings.html" target="_blank" rel="noopener">模型设置</a></div>
                  ${modelStatus ? `<p role="status">${E(modelStatus)}</p>` : ''}

                  <label class="nv-field">
                    <span>本段续写或扩写指令</span>
                    <textarea
                      id="nv-ai-instruction"
                      rows="4"
                      placeholder="接下来发生什么？例如，船靠岸时，码头上的人忽然消失了。"
                    >${E(aiInstruction)}</textarea>
                  </label>

                  <div class="nv-btn-row">
                    <button
                      type="button"
                      class="nv-btn is-primary"
                      style="flex:1"
                      data-nv-act="ai-draft"
                      ${writesLocked() || !p || !s ? 'disabled' : ''}
                    >
                      ${aiStage ? 'AI 思考中…' : '生成续写段落'}
                    </button>
                    <button
                      type="button"
                      class="nv-btn"
                      data-nv-act="ai-review"
                      ${writesLocked() || !p || !s ? 'disabled' : ''}
                    >
                      审阅一致性
                    </button>
                  </div>

                  ${aiNotice ? `<div class="nv-notice">${E(aiNotice)}</div>` : ''}

                  ${
                    aiCandidate
                      ? `
                        <div class="nv-candidate-card">
                          <div class="nv-candidate-head">
                            <strong>AI 候选正文</strong>
                            <button type="button" class="nv-btn is-small is-primary" data-nv-act="append-candidate"${candidateCurrent() ? '' : ' disabled'}>
                              采纳并追加
                            </button>
                            <button type="button" class="nv-btn is-small" data-nv-act="replace-selection"${selection && candidateCurrent() ? '' : ' disabled'}>替换选区</button>
                            <button type="button" class="nv-btn is-small" data-nv-act="ai-draft"${writesLocked() ? ' disabled' : ''}>重新生成</button>
                          </div>
                          <div class="nv-candidate-prose">${E(aiCandidate)}</div>
                          ${candidateCurrent() ? '' : '<p>候选所依据的正文或版本已变化。可复制候选，或按当前正文重新生成。</p>'}
                        </div>
                      `
                      : ''
                  }
                </div>
              `
              : activeRightTab === 'canon'
                ? `
                  <div class="nv-right-body">
                    <div class="nv-block-head">
                      <span>已确认的人物与世界观事实</span>
                      ${
                        p
                          ? '<button type="button" class="nv-btn is-small is-primary" data-nv-act="open-modal" data-modal="new-fact">+ 新增设定</button>'
                          : ''
                      }
                    </div>
                    ${(p?.proposals || []).filter(q => q.status === 'proposed').map(q =>
                      `<article class="nv-fact-card"><strong>待确认设定</strong><p>${E(q.statement)}</p><blockquote>${E(q.evidence)}</blockquote><a class="nv-btn" href="consistency.html?view=facts" data-studio-nav>进入事实审阅</a></article>`).join('')}
                    ${
                      facts.length === 0
                        ? '<div class="nv-empty-small"><p>尚未收录设定事实。添加角色性格、核心设定或时间线后，AI 续写与审阅会自动遵循这些设定。</p></div>'
                        : `<div class="nv-fact-list">
                            ${facts
                              .map(
                                (f) => `
                                <article class="nv-fact-card">
                                  <div class="nv-fact-top">
                                    <span class="nv-fact-tag">${E(LAYER_LABELS[f.layer] || f.layer)}</span>
                                    ${f.storyTime ? `<small>时点 ${E(f.storyTime)}</small>` : ''}
                                  </div>
                                  <p>${E(f.statement)}</p>
                                </article>
                              `
                              )
                              .join('')}
                          </div>`
                    }
                  </div>
                `
                : `
                  <div class="nv-right-body">
                    <div class="nv-block-head">
                      <span>本章设定与逻辑审阅报告</span>
                      <button type="button" class="nv-btn is-small" data-nv-act="ai-review" ${
                        writesLocked() || !p || !s ? 'disabled' : ''
                      }>
                        重新审阅
                      </button>
                    </div>
                    ${
                      aiIssues.length === 0
                        ? '<div class="nv-empty-small"><p>点击「审阅一致性」，AI 会自动对照你的设定集检查本章是否存在前后矛盾。</p></div>'
                        : `<div class="nv-fact-list">
                            ${aiIssues
                              .map(
                                (iss) => `
                                <article class="nv-fact-card is-warn">
                                  <strong>${E(iss.description)}</strong>
                                  ${
                                    iss.evidence?.quote || iss.quote
                                      ? `<blockquote>${E(iss.evidence?.quote || iss.quote)}</blockquote>`
                                      : ''
                                  }
                                </article>
                              `
                              )
                              .join('')}
                          </div>`
                    }
                  </div>
                `
          }
        </aside>
      </div>

      ${renderModal()}
    `);
  }

  function renderExecutionCanvas(p, s, facts, isRevisionSynced) {
    const hasBrief = !!(aiInstruction.trim() || draftBody.trim());
    const hasPlan = (p?.scenes?.length || 0) > 0;
    const hasDraft = !!(aiCandidate || draftBody.trim());
    const hasFacts = (facts?.length || 0) > 0;
    const hasReview = aiIssues.length > 0 || (aiNotice && aiNotice.includes('审阅完成'));

    const nodes = [
      {
        id: 'prepare',
        code: '01 构思',
        title: '创作构思',
        state: hasBrief ? 'complete' : 'idle',
        stateText: hasBrief ? '构思已就绪' : '等待输入',
        detail: aiInstruction.trim() || '顺着当前章节情节自然续写，保持人物张力',
        x: 28,
        y: 34,
      },
      {
        id: 'plan',
        code: '02 章纲',
        title: '章节规划',
        state: hasPlan ? 'complete' : 'idle',
        stateText: hasPlan ? `已规划 ${p.scenes.length} 章` : '待规划',
        detail: `${s?.title || '当前章节'} · 风格：${
          aiStyle === 'xuanhuan' ? '东方玄幻' : aiStyle === 'mystery' ? '悬疑推理' : '通用文学'
        }`,
        x: 268,
        y: 34,
      },
      {
        id: 'draft',
        code: '03 起草',
        title: '正文生成',
        state: aiStage === 'draft' ? 'running' : hasDraft ? 'complete' : 'idle',
        stateText: aiStage === 'draft' ? '生成中' : aiCandidate ? '候选待采用' : hasDraft ? '已有正文' : '待起草',
        detail: aiCandidate
          ? `最新候选 (${countCharacters(aiCandidate)} 字)`
          : `当前正文 (${countCharacters(draftBody || '')} 字)`,
        x: 508,
        y: 34,
      },
      {
        id: 'extract',
        code: '04 设定',
        title: '事实与设定锚定',
        state: hasFacts ? 'complete' : 'idle',
        stateText: hasFacts ? `${facts.length} 条设定` : '可添加设定',
        detail: facts[0]?.statement || '在右侧设定集收录人物认知与世界规则',
        x: 508,
        y: 236,
      },
      {
        id: 'review',
        code: '05 审阅',
        title: '独立一致性审阅',
        state: aiStage === 'review' ? 'running' : hasReview ? 'complete' : 'idle',
        stateText: aiStage === 'review' ? '审阅中' : aiIssues.length ? `${aiIssues.length} 条提醒` : hasReview ? '审阅完成' : '待审阅',
        detail: aiIssues[0]?.description || '对照已确认设定集检查人物与时间线冲突',
        x: 268,
        y: 236,
      },
      {
        id: 'save',
        code: '06 定稿',
        title: '定稿与版本入库',
        state: isRevisionSynced ? 'complete' : dirty ? 'ready' : 'idle',
        stateText: isRevisionSynced ? `已定稿 v${s.revisions?.length || 1}` : '待定稿保存',
        detail: isRevisionSynced ? '当前正文与云端最新定稿版本一致' : '点击上方「保存并定稿」持久化版本',
        x: 28,
        y: 236,
      },
    ];

    const inspected = nodes.find((n) => n.id === inspectedNodeId) || nodes[0];

    return `
      <div class="nv-canvas-panel">
        <div class="nv-canvas-bar">
          <div>
            <strong>小说创作流程</strong>
            <span>点击任意节点查看该阶段输入/输出，或一键触发对应动作</span>
          </div>
          <div class="nv-canvas-zoom">
            <button type="button" class="nv-btn is-small" aria-label="缩小画布" data-nv-act="zoom-out">−</button>
            <span>${Math.round(canvasZoom * 100)}%</span>
            <button type="button" class="nv-btn is-small" aria-label="放大画布" data-nv-act="zoom-in">+</button>
            <button type="button" class="nv-btn is-small" data-nv-act="zoom-reset">100%</button>
          </div>
        </div>

        <div class="nv-graph-viewport" role="region" aria-label="6 节点创作流程画布">
          <div class="nv-graph-size" style="width:${720 * canvasZoom}px;height:${390 * canvasZoom}px">
            <div class="nv-graph-plane" style="transform:scale(${canvasZoom})">
              <svg class="nv-graph-svg" width="720" height="390" viewBox="0 0 720 390" fill="none" aria-hidden="true">
                <defs>
                  <marker id="nv-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M1 1 L7 4 L1 7" stroke="#52524a" stroke-width="1.5" fill="none"/>
                  </marker>
                </defs>
                <path d="M 218 96 H 258" class="nv-graph-edge" marker-end="url(#nv-arrow)"/>
                <path d="M 458 96 H 498" class="nv-graph-edge" marker-end="url(#nv-arrow)"/>
                <path d="M 603 158 V 226" class="nv-graph-edge" marker-end="url(#nv-arrow)"/>
                <path d="M 508 298 H 468" class="nv-graph-edge" marker-end="url(#nv-arrow)"/>
                <path d="M 268 298 H 228" class="nv-graph-edge" marker-end="url(#nv-arrow)"/>
              </svg>

              ${nodes
                .map(
                  (n) => `
                  <button
                    type="button"
                    class="nv-graph-node is-${n.state} ${inspected.id === n.id ? 'is-selected' : ''}"
                    style="left:${n.x}px;top:${n.y}px"
                    data-nv-act="inspect-node"
                    aria-pressed="${inspected.id === n.id}"
                    data-node-id="${n.id}"
                  >
                    <div class="nv-graph-node-top">
                      <span class="nv-graph-code">${E(n.code)}</span>
                      <span class="nv-graph-state">${E(n.stateText)}</span>
                    </div>
                    <strong>${E(n.title)}</strong>
                    <span class="nv-graph-excerpt">${E(n.detail)}</span>
                  </button>
                `
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="nv-node-inspector">
          <div class="nv-node-inspector-head">
            <div>
              <span class="nv-fact-tag">${E(inspected.code)} · ${E(inspected.stateText)}</span>
              <h4>${E(inspected.title)}</h4>
            </div>
            <div class="nv-btn-row">
              ${
                inspected.id === 'draft'
                  ? `<button type="button" class="nv-btn is-small is-primary" data-nv-act="ai-draft" ${writesLocked() ? 'disabled' : ''}>✨ 运行 AI 续写</button>`
                  : inspected.id === 'extract'
                    ? `<button type="button" class="nv-btn is-small is-primary" data-nv-act="open-modal" data-modal="new-fact">+ 新增设定事实</button>`
                    : inspected.id === 'review'
                      ? `<button type="button" class="nv-btn is-small is-primary" data-nv-act="ai-review" ${writesLocked() ? 'disabled' : ''}>执行一致性审阅</button>`
                      : inspected.id === 'save'
                        ? `<button type="button" class="nv-btn is-small is-primary" data-nv-act="save-revision" ${writesLocked() ? 'disabled' : ''}>保存并定稿本章</button>`
                        : `<button type="button" class="nv-btn is-small" data-nv-act="center-mode" data-mode="editor">切回沉浸正文编辑</button>`
              }
            </div>
          </div>
          <p>${E(inspected.detail)}</p>
        </div>
      </div>
    `;
  }

  function renderModal() {
    if (!modal) return '';
    if (modal === 'new-project') {
      return `
        <div class="nv-modal-backdrop" data-nv-act="close-backdrop">
          <section class="nv-modal" role="dialog" aria-modal="true" aria-label="新建小说作品">
            <header class="nv-modal-head">
              <h3>新建小说作品</h3>
              <button type="button" data-nv-act="close-modal">×</button>
            </header>
            ${projectForm(false)}
          </section>
        </div>
      `;
    }

    if (modal === 'new-scene') {
      return `
        <div class="nv-modal-backdrop" data-nv-act="close-backdrop">
          <section class="nv-modal" role="dialog" aria-modal="true" aria-label="新建章节">
            <header class="nv-modal-head">
              <h3>新建章节</h3>
              <button type="button" data-nv-act="close-modal">×</button>
            </header>
            <form id="nv-form-new-scene" class="nv-form">
              <label class="nv-field">
                <span>章节标题</span>
                <input name="title" required maxlength="100" placeholder="如：第二章 旧巷重逢" autofocus />
              </label>
              <label class="nv-field">
                <span>初始正文草稿（可选）</span>
                <textarea name="body" rows="4" placeholder="可留空直接进入编辑器撰写…"></textarea>
              </label>
              <div class="nv-modal-actions">
                <button type="button" class="nv-btn" data-nv-act="close-modal">取消</button>
                <button type="submit" class="nv-btn is-primary" ${writesLocked() ? 'disabled' : ''}>创建章节</button>
              </div>
            </form>
          </section>
        </div>
      `;
    }

    if (modal === 'new-fact') {
      return `
        <div class="nv-modal-backdrop" data-nv-act="close-backdrop">
          <section class="nv-modal" role="dialog" aria-modal="true" aria-label="新增设定事实">
            <header class="nv-modal-head">
              <h3>新增人物或世界观设定</h3>
              <button type="button" data-nv-act="close-modal">×</button>
            </header>
            <form id="nv-form-new-fact" class="nv-form">
              <label class="nv-field">
                <span>设定类型</span>
                <select name="layer" class="nv-select">
                  <option value="world">世界设定 / 规则</option>
                  <option value="belief">人物性格 / 认知</option>
                  <option value="plan">剧情伏笔 / 计划</option>
                </select>
              </label>
              <label class="nv-field">
                <span>设定描述</span>
                <textarea name="statement" required maxlength="500" rows="3" placeholder="如：林羽左手腕有一道旧剑痕。"></textarea>
              </label>
              <label class="nv-field"><span>本章原文证据</span><textarea name="evidence" required maxlength="2000" rows="2" placeholder="摘录支持这条设定的正文"></textarea></label>
              <div class="nv-modal-actions">
                <button type="button" class="nv-btn" data-nv-act="close-modal">取消</button>
                <button type="submit" class="nv-btn is-primary" ${writesLocked() ? 'disabled' : ''}>保存待确认设定</button>
              </div>
            </form>
          </section>
        </div>
      `;
    }
    return '';
  }

  function render() {
    const activeEl = document.activeElement;
    const activeId = activeEl?.id;
    const selStart = activeEl?.selectionStart;
    const selEnd = activeEl?.selectionEnd;

    const viewport = root.querySelector?.('.nv-graph-viewport');
    const scroll = viewport ? [viewport.scrollLeft, viewport.scrollTop] : null;
    const oldControl = activeEl?.closest('[data-nv-act]');
    const previousEditor = root.querySelector?.('#nv-draft-body');
    const scrollTop = previousEditor?.scrollTop;
    const previousForm = root.querySelector?.('.nv-modal form, .nv-first');
    const fields = previousForm ? new FormData(previousForm) : null;
    root.innerHTML = renderView();
    const currentForm = root.querySelector?.('.nv-modal form, .nv-first');
    if (modal && currentForm && (saveNotice || pending || conflict)) currentForm.insertAdjacentHTML('afterbegin', recoveryControls());
    if (fields && currentForm?.id === previousForm.id) {
      for (const [key, value] of fields) currentForm.elements.namedItem(key).value = value;
    }
    const editor = root.querySelector?.('#nv-draft-body');
    if (editor && previousEditor && editor.value === previousEditor.value) {
      editor.setSelectionRange(previousEditor.selectionStart, previousEditor.selectionEnd);
      editor.scrollTop = scrollTop;
    }
    const nextViewport = root.querySelector?.('.nv-graph-viewport');
    if (scroll && nextViewport) nextViewport.scrollTo(...scroll);
    if (oldControl && !activeId) {
      const match = Array.from(root.querySelectorAll('[data-nv-act]')).find(el =>
        Object.keys(oldControl.dataset).every(key => el.dataset[key] === oldControl.dataset[key]));
      match?.focus({preventScroll:true});
    }

    if (activeId) {
      const nextEl = document.getElementById(activeId);
      if (nextEl) {
        nextEl.focus({ preventScroll: true });
        if (typeof selStart === 'number' && typeof nextEl.setSelectionRange === 'function') {
          try {
            nextEl.setSelectionRange(selStart, selEnd);
          } catch {}
        }
      }
    }
  }

  // Event Delegation
  document.addEventListener?.('selectionchange', () => {
    const editor = document.activeElement;
    if (editor?.id !== 'nv-draft-body') return;
    selection = editor.selectionEnd > editor.selectionStart ? [editor.selectionStart,editor.selectionEnd] : null;
    const button = root.querySelector('[data-nv-act="replace-selection"]');
    if (button) button.disabled = !selection || !candidateCurrent();
  });

  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'nv-draft-title') {
      if (draftTitle === t.value) return;
      draftTitle = t.value;
    } else if (t.id === 'nv-draft-body') {
      // Chrome can emit hundreds of input events with the same text for one multiline paste.
      if (draftBody === t.value) return;
      draftBody = t.value;
      lastTrial = null;
    } else if (t.id === 'nv-ai-instruction') {
      aiInstruction = t.value;
    } else if (t.id === 'nv-ai-model') {
      aiModel = t.value.trim();
    }
    if (t.form?.id === 'nv-form-new-project') approvedLeave = false;
    if (t.id === 'nv-draft-title' || t.id === 'nv-draft-body') {
      approvedLeave = false;
      const characters = countCharacters(draftBody);
      const count = root.querySelector?.('.nv-count');
      if (count) count.textContent = manuscriptStats(characters);
      const empty = !draftTitle.trim() && !characters;
      for (const button of root.querySelectorAll?.('.nv-downloads button, .nv-tools button') || []) {
        if (button.dataset.nvAct==='proofread') {
          button.disabled=!characters;
          if (proofing) {
            proofing=false;
            root.querySelector('.nv-proof')?.remove();
            button.setAttribute('aria-pressed','false');
            button.querySelector('span').textContent='本地校对';
          }
        } else if (button.dataset.nvAct === 'trial') button.disabled = !characters;
        else if (button.dataset.nvAct === 'undo-trial') button.hidden = !canUndoTrial();
        else if (button.dataset.nvAct.startsWith('download-')) button.disabled = empty;
      }
      if (localMode) {
        dirty = !empty && exportedDraft !== JSON.stringify([draftTitle, draftBody]);
        return;
      }
      const scene = getScene();
      dirty = !!writesLocked() || draftTitle !== scene.title || draftBody !== (scene.draft ?? getRevision()?.body ?? '');
      rememberEditor();
      const status = root.querySelector?.('.nv-top-status');
      if (status) status.textContent = chapterStatus(characters);
      const words = root.querySelector?.('.nv-chapter-item.is-active .nv-chapter-words');
      if (words) words.textContent = characters + ' 字';
      const title = root.querySelector?.('.nv-chapter-item.is-active strong');
      if (title) title.textContent = draftTitle || '未命名章节';
      const badge = root.querySelector?.('.nv-version-badge span');
      const rev = getRevision();
      if (badge) badge.textContent = rev && rev.title === draftTitle && rev.body === draftBody
        ? '已定稿 v' + getScene().revisions.length : '草稿';
      for (const name of ['append-candidate','replace-selection']) {
        const button = root.querySelector?.(`[data-nv-act="${name}"]`);
        if (button) button.disabled = !candidateCurrent() || (name === 'replace-selection' && !selection);
      }
    }
  });

  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id==='nv-open-file' && localMode && t.files.length) {
      void handleManuscript('open-file',t.files[0]);
      t.value='';
      return;
    }
    if (t.id === 'nv-project-select') {
      if (busy || pending || conflict) { t.value = projectId; return; }
      if (dirty && !confirm('当前章节尚未写入云端。继续切换作品？')) {
        t.value = projectId;
        return;
      }
      projectId = t.value;
      sceneId = getProject()?.scenes?.[0]?.id || '';
      syncDraftFromScene();
      rememberEditor();
      render();
    } else if (t.id === 'nv-ai-style') {
      aiStyle = t.value;
    } else if (t.id === 'nv-ai-model') {
      aiModel = t.value;
    }
  });

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-nv-act]');
    if (!btn) return;
    const act = btn.dataset.nvAct;

    if (localMode && act==='open-file') {
      root.querySelector('#nv-open-file').click();
      return;
    }
    if (localMode && act==='directory') return handleManuscript(act);
    if (act === 'trial') return openTrial(btn);
    if (act === 'undo-trial') {
      if (canUndoTrial()) {
        replacePassage(root.querySelector('#nv-draft-body'), lastTrial.original, lastTrial.start, lastTrial.end);
      }
      return;
    }
    if (act === 'focus-writing') {
      focusWriting = !focusWriting;
      root.querySelector('.nv-folio, .nv-workbench').classList.toggle('is-focused',focusWriting);
      btn.setAttribute('aria-pressed', String(focusWriting));
      btn.querySelector('span').textContent = focusWriting ? '退出专注' : '专注写作';
      return;
    }
    if (act === 'edition') {
      if (busy) return showToast('请等当前操作完成后再制作样书。');
      const project = getProject();
      const current = {title:draftTitle, body:draftBody, current:true};
      const source = {
        local:!!localMode, name:project?.name || '', conflict:!!(pending || conflict),
        scenes:localMode ? [current] : project.scenes.map(scene => scene.id === sceneId ? current : {
          title:scene.title, body:scene.draft ?? scene.revisions?.at(-1)?.body ?? '', current:false,
        }),
      };
      btn.disabled = true;
      try {
        const {openEdition} = await import('./edition.mjs');
        await openEdition(source);
      } catch (error) {
        showToast(error instanceof TypeError ? '未能打开制书工具。请先下载原稿，重新打开工坊后再试。' : error.message);
      } finally {
        btn.disabled = false;
      }
      return;
    }
    if (act === 'download-md' || act === 'download-txt') {
      downloadChapter(act === 'download-md');
      return;
    }
    if (act==='read-chapter') {
      if (!reading) {
        const field = root.querySelector('#nv-draft-body');
        writingCursor = field.selectionEnd;
        writingScroll = field.scrollTop;
      }
      reading=!reading;
      proofing=false;
      render();
      const field=root.querySelector(reading ? '.nv-read' : '#nv-draft-body');
      field.focus();
      if (!reading) {
        field.setSelectionRange(writingCursor,writingCursor);
        field.scrollTop = writingScroll;
      }
      return;
    }
    if (act==='proofread') {
      proofing=!proofing;
      render();
      root.querySelector(proofing?'.nv-proof':'[data-nv-act="proofread"]')?.scrollIntoView({block:'nearest'});
      return;
    }
    if (act==='locate') {
      if (reading) { reading=false;render(); }
      const field=root.querySelector('#nv-draft-body');
      field.focus();
      field.setSelectionRange(Number(btn.dataset.begin),Number(btn.dataset.end));
      return;
    }
    if (act === 'next-opening') {
      opening = (opening + 1) % openings.length;
      root.querySelector('#nv-opening-text').textContent = openings[opening];
      return;
    }
    if (act === 'use-opening') {
      const wasReading = reading;
      if (reading) { reading = false; render(); }
      const field = root.querySelector('#nv-draft-body, #nv-new-body');
      field.focus();
      const cursor = wasReading ? writingCursor : field.selectionEnd;
      field.setRangeText(openings[opening], cursor, cursor, 'end');
      field.dispatchEvent(new Event('input', {bubbles:true}));
      return;
    }
    if (localMode) return;
    if (act === 'refresh-models') { await loadModels(); return; }
    if (act === 'retry-command') {
      const command = pending?.command;
      if (!command || !await sendPending('原操作已确认')) return;
      if (command.type === 'create_project_with_scene_drafts' || command.type === 'create_scene') {
        projectId = command.projectId;
        sceneId = command.sceneId || command.scenes[0].sceneId;
        syncDraftFromScene();
        rememberEditor();
      }
      modal = '';
      render();
      return;
    }
    if (act === 'read-conflict') {
      if (busy) return;
      busy = true;
      try {
        await loadCanon();
        conflictRead = true;
        saveNotice = '请对照云端章节与编辑框，再确认要保留的内容。';
      } catch (error) { saveNotice = error.message; }
      finally { busy = false; render(); }
      return;
    }
    if (act === 'resolve-conflict' && conflictRead) {
      sessionStorage.removeItem(pendingKey());
      pending = null;
      conflictRead = conflict = false;
      saveNotice = '已核对最新版本。可继续编辑并保存。';
      rememberEditor();
      render();
      return;
    }
    if (act === 'close-backdrop' && e.target !== btn) return;
    if (act === 'close-modal' || act === 'close-backdrop') {
      modal = '';
      render();
      return;
    }
    if (act === 'open-modal') {
      if (busy || pending || conflict) return;
      modal = btn.dataset.modal || '';
      render();
      return;
    }
    if (act === 'reload') {
      if (!account) { location.reload(); return; }
      try {
        await loadCanon();
        render();
      } catch (err) {
        loadError = err.message;
        render();
      }
      return;
    }
    if (act === 'select-scene') {
      if (busy || pending || conflict) return;
      const nextId = btn.dataset.sceneId;
      if (nextId !== sceneId) {
        if (dirty && !confirm('当前章节尚未写入云端。继续切换章节？')) return;
        sceneId = nextId;
        syncDraftFromScene();
        rememberEditor();
        render();
      }
      if (root.querySelector('#nv-chapters .nv-jump')?.offsetWidth) {
        const center = root.querySelector('#nv-center');
        center.focus({preventScroll:true});
        center.scrollIntoView({block:'start'});
      }
      return;
    }
    if (act === 'right-tab') {
      activeRightTab = btn.dataset.tab || 'assistant';
      render();
      return;
    }
    if (act === 'center-mode') {
      centerMode = btn.dataset.mode === 'canvas' ? 'canvas' : 'editor';
      render();
      return;
    }
    if (act === 'inspect-node') {
      inspectedNodeId = btn.dataset.nodeId || 'prepare';
      render();
      return;
    }
    if (act === 'zoom-in' || act === 'zoom-out' || act === 'zoom-reset') {
      canvasZoom =
        act === 'zoom-reset'
          ? 1
          : Math.max(0.7, Math.min(1.3, Number((canvasZoom + (act === 'zoom-in' ? 0.1 : -0.1)).toFixed(2))));
      render();
      return;
    }
    if (act === 'save-draft') {
      await handleSaveChapter(false);
      return;
    }
    if (act === 'save-revision') {
      await handleSaveChapter(true);
      return;
    }
    if (act === 'ai-draft') {
      await handleRunAIAssistant('draft');
      return;
    }
    if (act === 'ai-review') {
      await handleRunAIAssistant('review');
      return;
    }
    if (act === 'replace-selection') {
      if (!aiCandidate || !selection || !candidateCurrent()) return;
      draftBody = draftBody.slice(0,selection[0]) + aiCandidate + draftBody.slice(selection[1]);
      dirty = true;
      aiCandidate = '';
      candidateBasis = null;
      selection = null;
      rememberEditor();
      render();
      return;
    }
    if (act === 'append-candidate') {
      if (!aiCandidate || !candidateCurrent()) return;
      draftBody = (draftBody ? draftBody.trimEnd() + '\n\n' : '') + aiCandidate.trim();
      dirty = true;
      aiCandidate = '';
      candidateBasis = null;
      rememberEditor();
      showToast('已追加到正文末尾，记得点击「保存并定稿」');
      render();
      return;
    }
  });

  root.addEventListener('submit', async (e) => {
    const formEl = e.target;
    if (formEl.id === 'nv-form-new-project') {
      e.preventDefault();
      const fd = new FormData(formEl);
      const name = String(fd.get('name') || '').trim();
      const sceneTitle = String(fd.get('sceneTitle') || '第一章 序幕').trim();
      const body = String(fd.get('body') || '').trim();
      if (!name || !sceneTitle || !body) return showToast('请填写小说名称、首章标题和开篇正文。');
      const newPid = crypto.randomUUID();
      const newSid = crypto.randomUUID();
      const ok = await sendCanonCommand(
        {
          type: 'create_project_with_scene_drafts',
          projectId: newPid,
          name,
          description: '',
          scenes: [{ sceneId: newSid, title: sceneTitle, body }],
        },
        '新小说作品已创建'
      );
      if (ok) {
        projectId = newPid;
        sceneId = newSid;
        modal = '';
        syncDraftFromScene();
        rememberEditor();
        render();
      }
    } else if (formEl.id === 'nv-form-new-scene') {
      e.preventDefault();
      const p = getProject();
      if (!p) return;
      const fd = new FormData(formEl);
      const title = String(fd.get('title') || '').trim();
      const body = String(fd.get('body') || '').trim();
      const newSid = crypto.randomUUID();
      if (body) {
        try {
          sessionStorage.setItem(editorKey(p.id,newSid), JSON.stringify({draftTitle:title,draftBody:body,dirty:true,baseVersion:version+1}));
        } catch {
          showToast('无法保存初始正文恢复记录。请释放浏览器空间后重试。');
          return;
        }
      }
      const ok = await sendCanonCommand(
        {
          type: 'create_scene',
          projectId: p.id,
          sceneId: newSid,
          title,
        },
        '新章节已创建'
      );
      if (ok) {
        sceneId = newSid;
        modal = '';
        syncDraftFromScene();
        rememberEditor();
        if (body) await handleSaveChapter(false);
        render();
      }
    } else if (formEl.id === 'nv-form-new-fact') {
      e.preventDefault();
      const p = getProject();
      const s = getScene();
      if (!p) return;
      const fd = new FormData(formEl);
      const statement = String(fd.get('statement') || '').trim();
      const evidence = String(fd.get('evidence') || '').trim();
      const layer = String(fd.get('layer') || 'world');
      if (!evidence || !draftBody.includes(evidence)) {
        showToast('请摘录当前章节中确实存在的文字作为证据。');
        return;
      }
      if (!s || !await handleSaveChapter(true)) return;
      const rev = getRevision();
      const ok = await sendCanonCommand(
        {
          type: 'propose_fact',
          projectId: p.id,
          sceneId:s.id, revisionId:rev.id, proposalId:crypto.randomUUID(),
          evidence, kind:'其他',
          statement,
          layer,
          subject: 'story',
          storyTime: '1',
        },
        '设定与原文依据已保存，等待确认'
      );
      if (ok) {
        modal = '';
        render();
      }
    }
  });

  root.addEventListener('keydown', event => {
    if (event.isComposing || !(event.ctrlKey || event.metaKey)) return;
    if (event.key === 'Enter' && event.target.id === 'nv-draft-body') {
      event.preventDefault();
      root.querySelector('[data-nv-act="trial"]').click();
      return;
    }
    if (!localMode || event.key.toLowerCase() !== 's') return;
    event.preventDefault();
    downloadChapter(false);
  });

  // Hub Leave Guards
  let approvedLeave = false;
  function hasUnsavedResults() {
    const form = root.querySelector?.('#nv-form-new-project');
    return !!(busy || dirty || aiCandidate || pending || conflict ||
      document.querySelector('#nv-trial[open]') || (form && Array.from(form.elements).some(
        field => field.name && field.value !== field.defaultValue
      )));
  }
  window.HubBeforeLeave = async () => {
    if (
      hasUnsavedResults() &&
      !confirm(
        busy
          ? '正在与服务器同步小说内容，确定离开吗？'
          : localMode ? '当前章节只保留在此页，确定放弃并离开吗？' : '当前章节或 AI 续写候选尚未保存，确定离开吗？'
      )
    ) {
      return false;
    }
    approvedLeave = true;
    return true;
  };
  window.HubCancelLeave = () => {
    approvedLeave = false;
  };
  window.addEventListener('beforeunload', (e) => {
    if (!approvedLeave && hasUnsavedResults()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // Boot
  (async () => {
    try {
      const r = await fetch('/api/hub/session', { cache: 'no-store' });
      const id = await r.json().catch(() => ({}));
      if (r.status === 401 || (r.ok && id.authenticated === false && id.userId === null)) {
        localMode = 'guest';
        render();
        return;
      }
      if (!r.ok || id.authenticated !== true || !id.userId) throw new Error('暂时无法核实账号。');
      account = id.userId;
      pending = JSON.parse(sessionStorage.getItem(pendingKey()) || 'null');
      const context = JSON.parse(sessionStorage.getItem(contextKey()) || 'null');
      projectId = context?.projectId || '';
      sceneId = context?.sceneId || '';
      await loadCanon();
      render();
      if (!localMode) void loadModels();
    } catch (err) {
      loadError = account ? err.message : '暂时无法核实账号，请重新连接。';
      render();
    }
  })();
})();
