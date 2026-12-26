'use client';

import {moduleSignInPath} from '@/lib/hub/auth-path';
import {useCallback, useEffect, useRef, useState} from 'react';
import AvatarStage from './avatar-stage';
import {Letter, PaperButton, useLetter} from './letter';
import {localDay, validDay} from './letter-paper';
import {editorFor, empty, readReply, readState, sourceIds, viewFrom,
  type Action, type Conversation, type Modal, type Mode, type Msg, type StreamEvent, type Tab} from './evening-state';
import {LampDesk, BookOpen, ArrowUpRight, ArrowRight, Plus, X, Heart, Sparkles,
  Feather, ShieldCheck, Search, Pencil, Trash2, Download, Square, LockKeyhole,
  Check, Link2, CircleHelp, LogOut, Coffee, FileText, CheckCircle2} from 'lucide-react';

const modes=[{id:'listen' as Mode,title:'先听我说',desc:'不用急着解决，先让心事有个落点。',icon:Heart,tag:'只需倾听'},{id:'solve' as Mode,title:'一起想办法',desc:'把缠在一起的事，一点点理清。',icon:Sparkles,tag:'慢慢梳理'},{id:'light' as Mode,title:'轻松聊聊',desc:'没有主题也没关系，随意说点什么。',icon:Coffee,tag:'随意聊聊'}];
const moods=[['☀','很不错'],['◡','还平静'],['☁','有点累'],['☂','不太好'],['〜','说不清']];
const errors:Record<string,string>={ACCESS_DENIED:'当前账号无法访问手账，可下载本页。',AUTH_REQUIRED:'请先登录工作空间，再保存记录。',CHAT_RESTRICTED:'实时对话仅对站主开放。你可以继续写手账。',MODEL_NOT_CONNECTED:'AI 还没有连接。你可以先写一页，或查看明确标注的示例。',MODEL_CONSENT_REQUIRED:'请先在设置中确认将对话发送给模型服务。',STORAGE_UNAVAILABLE:'暂时连不上手账，请稍后重试。你的输入仍保留在这里。',INVALID_INPUT:'请检查填写内容和字数后再试。',NOT_FOUND:'这条内容已不存在，或不属于当前账号。',MEMORY_PAUSED:'记忆已暂停。可以在设置中重新开启。',HISTORY_PAUSED:'历史存储已关闭，暂时不能保存留页。',SOURCE_UNAVAILABLE:'来源已被删除、停用或纠正。请用自己的话重新确认。',DUPLICATE_REQUEST:'这条消息已经提交。请查看已有结果，不需要重复发送。',BUSY:'上一条还在处理，可以等待或先停止。',RATE_LIMITED:'模型服务暂时繁忙，请稍后再试。',PROVIDER_AUTH:'模型凭据不可用，请联系站点管理员更新。',TIMEOUT:'这次回复等待太久，已停止。你可以稍后重新发送。',CANCELED:'已停止回复，未完成的回复不会保存。',OUTPUT_LIMIT:'回复达到上限，未完成的回复不会保存。',PROVIDER_ERROR:'模型服务暂时出错，请稍后再试。',STREAM_INTERRUPTED:'连接中断，未完成的回复没有保存。',OPERATION_FAILED:'操作没有完成，请稍后重试。',ORIGIN_DENIED:'此操作必须从本站发起。'};
function dateLabel(date:string) {
  return new Date(date).toLocaleDateString('zh-CN', {month:'long', day:'numeric', timeZone:'Asia/Shanghai'});
}
function reason(cause: unknown) {
  return cause instanceof Error ? cause.message : 'OPERATION_FAILED';
}

export default function EveningApp() {
 const [tab,setTab] = useState<Tab>(() =>
   typeof window === 'undefined' ? 'today' : viewFrom(new URLSearchParams(window.location.search)));
 const [state,setState] = useState(empty);
 const [auth,setAuth] = useState(false);
 const [loading,setLoading] = useState(true);
 const [error,setError] = useState('');
 const [toast,setToast] = useState('');
 const [mode,setMode] = useState<Mode>('listen');
 const [mood,setMood] = useState('');
 const [temporary,setTemporary] = useState(false);
 const [conversation,setConversation] = useState<string|null>(null);
 const [messages,setMessages] = useState<Msg[]>([]);
 const [text,setText] = useState('');
 const [busy,setBusy] = useState(false);
 const [sample,setSample] = useState(false);
 const [modal,setModal] = useState<Modal|null>(null);
 const [saving,setSaving] = useState(false);
 const [search,setSearch] = useState('');
 const [journalTab,setJournalTab] = useState<'pages'|'memories'>('pages');
 const [draftPrefs,setDraftPrefs] = useState(empty.preferences);
 const [form,setForm] = useState(() => editorFor());
 const [quiet,setQuiet] = useState(false);
 const abortRef = useRef<AbortController|null>(null);
 const loadRef = useRef<AbortController|null>(null);
 const requestRef = useRef('');
 const messageList = useRef<HTMLDivElement>(null);
 const composer = useRef<HTMLTextAreaElement>(null);
 const today = localDay();
 const letter = useLetter();
 const lastAssistant = messages.filter(m => m.role === 'assistant').at(-1);

 // Discard remote data on lost access. The unsent letter belongs to this page.
 const checkAccess = useCallback((cause: unknown) => {
   const code = reason(cause);
   if (code !== 'AUTH_REQUIRED' && code !== 'ACCESS_DENIED') return;
   loadRef.current?.abort();
   abortRef.current?.abort();
   setAuth(false);
   setState(empty);
   setDraftPrefs(empty.preferences);
   setMessages([]);
   setConversation(null);
   setText('');
   setMood('');
   setForm(editorFor());
   setModal(null);
   setSearch('');
   setSample(false);
   setQuiet(false);
   setTemporary(false);
 }, []);

 const refresh = useCallback(() => {
   loadRef.current?.abort();
   const controller = new AbortController();
   loadRef.current = controller;
   return fetch('/api/m/wandeng-evening/state', {cache:'no-store', signal:controller.signal})
     .then(response => readState(response, window.HubStorage?.userId))
     .then(data => {
       if (controller.signal.aborted) return;
       setState(data);
       setDraftPrefs(data.preferences);
       setAuth(true);
       setError('');
       return data;
     })
     .catch((cause: unknown) => {
       if (controller.signal.aborted) return;
       checkAccess(cause);
       setError(errors[reason(cause)] || '连接暂时中断，请重试。');
     })
     .finally(() => {
       if (loadRef.current === controller) setLoading(false);
     });
 }, [checkAccess]);

 useEffect(() => {
   const initial = window.location.search;
   const params = new URLSearchParams(initial);
   void refresh().then(data => {
     if (!data || window.location.search !== initial || viewFrom(params) !== 'chat') return;
     const c = data.conversations.find(record => record.id === params.get('chat'));
     if (c) {
       setConversation(c.id);
       setMode(c.mode);
       setMood(c.mood || '');
       setMessages(data.messages.filter(message => message.conversation === c.id));
     }
   });
   return () => {
     loadRef.current?.abort();
     abortRef.current?.abort();
   };
 }, [refresh]);

 useEffect(() => {
   if (!toast) return;
   const timer = setTimeout(() => setToast(''), 3800);
   return () => clearTimeout(timer);
 }, [toast]);
 useEffect(() => {
   const list = messageList.current;
   if (tab !== 'chat' || !list || !messages.length) return;
   const still = document.documentElement.dataset.hubMotion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
   list.scrollTo({top:list.scrollHeight, behavior:still ? 'instant' : 'smooth'});
 }, [messages, tab]);
 useEffect(() => {
   if (!modal) return;
   const close = (e: KeyboardEvent) => { if (e.key === 'Escape' && !saving) setModal(null); };
   window.addEventListener('keydown', close);
   return () => window.removeEventListener('keydown', close);
 }, [modal, saving]);

 async function action(payload: Action) {
   const response = await fetch('/api/m/wandeng-evening/action', {
     method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload),
   });
   try {
     const result = await readReply(response);
     if (result.ok !== true) throw Error('OPERATION_FAILED');
   } catch (cause) {
     checkAccess(cause);
     throw cause;
   }
 }
 function navigate(next: Tab, chat = conversation) {
   setTab(next);
   setError('');
   window.history.replaceState(null, '', '?view=' + next + (next === 'chat' && chat ? '&chat=' + encodeURIComponent(chat) : ''));
 }
 function startChat(next = mode) {
   if (busy) return;
   setMode(next);
   setConversation(null);
   setMessages([]);
   setSample(false);
   setText('');
   navigate('chat', null);
 }
 function resume(c: Conversation) {
   if (busy) return;
   setMode(c.mode);
   setMood(c.mood || '');
   setConversation(c.id);
   setMessages(state.messages.filter(m => m.conversation === c.id));
   setTemporary(false);
   setSample(false);
   setText('');
   navigate('chat', c.id);
 }
 function openModal(next: Modal) {
   setModal(next);
   setError('');
   const initial = editorFor(next, today, mood);
   if (next.kind === 'page' && !initial.id) initial.id = crypto.randomUUID();
   setForm(initial);
 }
 function requireLogin() {
   if (auth) return true;
   setToast('请先登录工作空间，再保存这一页。');
   return false;
 }
 function newPage() {
   if (!requireLogin()) return;
   if (temporary && messages.length) {
     setToast('临时对话不会生成持久留页。你可以结束后单独写一页。');
     return;
   }
   const selected = tab === 'chat' ? messages.filter(m => m.role === 'user' && !m.context_blocked).slice(-24) : [];
   openModal({kind:'page', data:{content:selected.map(m => m.content).join('\n\n'), mood},
     sources:selected.map(m => m.id)});
 }
 async function saveLetter() {
   if (saving || !letter.body.trim() || !validDay(letter.entry.date) || !auth || !state.preferences.history) return;
   setSaving(true);
   setError('');
   try {
     await action(letter.payload());
     letter.clear();
     setToast('这一页已保存到记忆手账。');
     await refresh();
   } catch (cause) {
     setError(errors[reason(cause)] || '手账未保存，文字已留在这里。请再次保存或下载。');
   } finally { setSaving(false); }
 }
 async function saveModal(e: React.FormEvent) {
   e.preventDefault();
   if (saving || !modal) return;
   setSaving(true);
   try {
     const {id, type, topic, content, sources, expires, mood, title, date} = form;
     if (modal.kind === 'memory') {
       await action({action:'memory.save', id:id || undefined, type, topic, content, sources, confirmed:true,
         expires: expires ? new Date(expires + 'T23:59:59+08:00').toISOString() : null});
       setToast('记住了。你随时可以修改或忘记。');
     }
     if (modal.kind === 'page') {
       await action({action:'page.save', id, title, content, date, mood, sources});
       setToast('这一页已保存。');
     }
     if (modal.kind === 'delete') {
       const record = modal.data;
       await action(record.kind === 'memory'
         ? {action:'memory.delete', id:record.id, full:form.full}
         : {action:record.kind === 'page' ? 'page.delete' : 'conversation.delete', id:record.id});
       setToast('已删除，相关的旧上下文已停用。');
       setConversation(null);
       setMessages([]);
     }
     if (modal.kind === 'all') {
       await action({action:'delete.all', confirmation:form.confirmation});
       setMessages([]);
       setConversation(null);
       setToast('你的对话、手账、记忆和运行记录已删除。');
     }
     await refresh();
     setModal(null);
   } catch (cause) {
     setError(errors[reason(cause)] || '没有保存成功，请重试。');
   } finally { setSaving(false); }
 }
 async function saveSettings() {
   setSaving(true);
   try {
     await action({action:'settings', history:!!draftPrefs.history, memory:!!draftPrefs.memory,
       consent:!!draftPrefs.consent, nickname:draftPrefs.nickname, tone:draftPrefs.tone,
       replyLength:draftPrefs.reply_length});
     await refresh();
     setToast('设置已保存。');
   } catch (cause) {
     setError(errors[reason(cause)] || '保存失败，请重试。');
   } finally { setSaving(false); }
 }
 async function exportData(format: 'json'|'txt') {
   try {
     const response = await fetch('/api/m/wandeng-evening/state?export=1', {cache:'no-store'});
     const d = await readState(response, window.HubStorage?.userId);
     if (!d.exported_at) throw Error('STORAGE_UNAVAILABLE');
     const raw = format === 'json' ? JSON.stringify(d,null,2) : [
       '晚灯 · 我的数据导出', '导出时间：' + d.exported_at,
       '\n【长期记忆】', ...d.memories.map(m => m.topic + '（' + m.type + '）\n' + m.content + '\n来源：' + m.sources + '\n'),
       '\n【今日留页】', ...d.pages.map(p => p.date + ' · ' + p.title + '\n' + p.content + '\n'),
       '\n【对话】', ...d.conversations.flatMap(c => [c.title, ...d.messages.filter(m => m.conversation === c.id)
         .map(m => (m.role === 'user' ? '我' : '晚灯') + '：' + m.content), '']),
     ].join('\n');
     const a = document.createElement('a');
     const url = URL.createObjectURL(new Blob([raw], {type:format === 'json' ? 'application/json' : 'text/plain;charset=utf-8'}));
     a.href = url;
     a.download = '晚灯-我的手账-' + today + '.' + format;
     a.click();
     URL.revokeObjectURL(url);
     setToast('导出已准备好。');
   } catch (cause) {
     checkAccess(cause);
     setError(errors[reason(cause)] || '导出失败，请重试。');
   }
 }
 async function stop() {
   abortRef.current?.abort();
   const requestId = requestRef.current;
   if (!requestId) return;
   try {
     await action({action:'run.cancel', requestId});
     setToast('已停止。未完成的回复不会保存。');
     await refresh();
   } catch (cause) {
     setError(errors[reason(cause)] || '已停止接收回复，请检查对话记录。');
   }
 }
 async function send(prompt?:string){const content=(prompt||text).trim();if(busy||!content||!state.provider.configured||!auth)return;const rid=crypto.randomUUID();requestRef.current=rid;const ctrl=new AbortController();abortRef.current=ctrl;const userId=crypto.randomUUID(),assistantId=crypto.randomUUID();let finalUser:string=userId,finalAssistant:string=assistantId,posted=false;const old=messages;setText('');setError('');setBusy(true);setMessages([...old,{id:userId,role:'user',content},{id:assistantId,role:'assistant',content:'',partial:true}]);
 try{const r=await fetch('/api/m/wandeng-evening/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({requestId:rid,conversation,text:content,mode,mood:mood||null,temporary,history:temporary||!state.preferences.history?old.slice(-24).map(m=>({role:m.role,content:m.content})):[]})});
 if (r.status === 403) throw Error('CHAT_RESTRICTED');
 if (!r.ok) await readReply(r);
 const reader=r.body!.getReader();const decoder=new TextDecoder();let buffer='',answer='',finished=false;
 while(true){const{done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let split:number;
 while((split=buffer.indexOf('\n\n'))>=0){const block=buffer.slice(0,split);buffer=buffer.slice(split+2);for(const line of block.split('\n')){if(!line.startsWith('data: '))continue;const ev: StreamEvent=JSON.parse(line.slice(6));if(ev.type==='meta'){posted=true;setConversation(ev.conversation);if(ev.conversation)window.history.replaceState(null,'','?view=chat&chat='+encodeURIComponent(ev.conversation));finalUser=ev.userMessage;finalAssistant=ev.assistantMessage;setMessages(ms=>ms.map(m=>m.id===userId?{...m,id:finalUser}:m.id===assistantId?{...m,id:finalAssistant}:m));}
 if(ev.type==='delta'){answer+=ev.delta;setMessages(ms=>ms.map(m=>m.id===finalAssistant?{...m,content:answer}:m));}
 if(ev.type==='done'){finished=true;setMessages(ms=>ms.map(m=>m.id===finalAssistant?{...m,partial:false}:m));}
 if(ev.type==='error')throw new Error(ev.code);
 }}}
 if(!finished)throw new Error('STREAM_INTERRUPTED');
 await refresh();
 }catch(e){setMessages(ms=>ms.filter(m=>m.id!==finalAssistant&&(posted||m.id!==userId)));if(!posted)setText(content);if(posted&&!ctrl.signal.aborted)await refresh();checkAccess(e);if((e as Error).name!=='AbortError')setError(errors[(e as Error).message]||'回复没有完成，请稍后再试。');}finally{setBusy(false);requestRef.current='';abortRef.current=null;}}
 function showSample(){setSample(true);setMessages([]);setConversation(null);navigate('chat', null);}
 const sampleAnswers:Record<Mode,string>={listen:'认真准备的东西没有得到期待的回应，确实会有点失落。那份投入是真实的，你不用急着把这件事翻篇。',solve:'花了心思却没得到反馈，难免觉得使不上力。我们可以先把“需要改进的部分”和“对方还没表达清楚的期待”分开。你最想先弄清哪一件？',light:'今天的大脑大概开了太多窗口，连风扇都想下班了。要不要换个小话题：如果今晚的心情是一种天气，会是什么？'};
 const filteredMem=state.memories.filter((m)=>(m.content+m.topic+m.type).includes(search));
 const filteredPages=state.pages.filter((p)=>(p.content+p.title).includes(search));
 const canChat=auth&&state.provider.configured&&!!state.preferences.consent;
 return <div className={'app-shell '+(tab==='today'?'wd-native':tab==='chat'?'immersive-shell':'paper-shell')}>
 <header className="main-navigation">
  <button className="wordmark" onClick={()=>navigate('today')} aria-label="晚灯首页"><LampDesk size={22} strokeWidth={1.5}/><span>晚灯</span></button>
  <nav aria-label="主要导航">
   <button aria-current={tab==='today'?'page':undefined} onClick={()=>navigate('today')}>写一页</button>
   <button aria-current={tab==='chat'?'page':undefined} onClick={()=>navigate('chat')}>相伴</button><button aria-current={tab==='journal'?'page':undefined} onClick={()=>navigate('journal')}>记忆手账</button><button aria-current={tab==='settings'?'page':undefined} onClick={()=>navigate('settings')}>设置</button></nav>
  <div className="nav-personal"><LockKeyhole size={13}/><span>{auth?'仅你可见':'私人空间'}</span><button className="privacy-trigger" aria-label="隐私说明" onClick={()=>openModal({kind:'privacy'})}><ShieldCheck size={18}/></button></div>
 </header>
 <main className={tab==='today'?'wd-main':tab==='chat'?'room-main':'paper-main'}>
  <div className={tab==='today'?'wd-content':tab==='chat'?'room-content':'paper-content'}>
  {error&&!modal&&<div className="alert" role="alert"><CircleHelp size={17}/><span>{error}</span><button className="text-button" onClick={()=>void refresh()}>重试</button><button className="icon-button" aria-label="关闭提示" onClick={()=>setError('')}><X size={16}/></button></div>}
  {tab==='today' && <Letter draft={letter} saving={saving || loading} saved={state.pages}
    historyEnabled={!!state.preferences.history} onSave={auth ? saveLetter : undefined}/>}
  {tab==='chat'&&<div className={'room-layout '+(quiet?'quiet-layout':'')}>
   <AvatarStage busy={busy} partial={!!lastAssistant?.partial&&!!lastAssistant.content} typing={!!text} mode={mode} reply={sample?sampleAnswers[mode]:lastAssistant?.content||''} quiet={quiet} onQuiet={()=>setQuiet(v=>!v)}/>
   <section className="conversation-panel" aria-label="与晚灯对话" hidden={quiet}>
    <div className="chat-heading"><div><h2>今晚感觉如何？</h2></div><button className="icon-button" aria-label="开始新对话" disabled={busy} onClick={()=>startChat()}><Plus size={20}/></button></div>
    <div className="chat-meta"><span>{sample?'固定脚本 · 不会保存':temporary||!state.preferences.history?'临时对话 · 不保存':conversation?'继续这一段对话':'今天，想怎么聊？'}</span><button onClick={()=>navigate('settings')} className={state.provider.configured?'model-ready':'model-offline'}><i/>{state.provider.configured?'模型已配置':'AI 未连接'}<ArrowUpRight size={11}/></button></div>
    <div ref={messageList} className="chat-messages" aria-live="polite">
     {sample?<><div className="sample-banner">固定脚本示例 · 不是实时模型回复</div><div className="message-wrap user"><div className="bubble user">今天准备了很久的方案，好像没有被认真看见。</div></div><div className="message-wrap assistant"><div className="bubble assistant"><span className="message-label">晚灯 · 示例</span>{sampleAnswers[mode]}</div></div><div className="sample-end">切换上方模式，试试不同的回应。<button className="text-button" onClick={()=>{setSample(false);setMessages([]);}}>退出示例 <ArrowRight size={13}/></button></div></>:messages.length?<>{messages.map(m=><div className={'message-wrap '+m.role} key={m.id}><div className={'bubble '+m.role}>{m.role==='assistant'&&<span className="message-label">晚灯 · AI{m.partial?' · 正在回复':''}</span>}{m.content||<span className="typing">正在组织语言…</span>}</div>{m.role==='user'&&auth&&!temporary&&!!state.preferences.history&&!!state.preferences.memory&&!busy&&!m.context_blocked&&<button className="remember-button" onClick={()=>openModal({kind:'memory',data:{content:m.content},sources:[m.id]})}><Plus size={12}/>记住这件事</button>}{m.role==='assistant'&&!m.partial&&!m.context_blocked&&!temporary&&!!state.preferences.history&&!busy&&<button className="remember-button" onClick={()=>openModal({kind:'page',data:{title:'想留住的一句话',content:m.content},sources:[m.id]})}><Feather size={12}/>摘到手账</button>}{!!m.context_blocked&&<span className="message-caption">已从后续上下文排除</span>}</div>)}</>:<div className="chat-empty">

      <div className="mood-inline"><span>选择心情 <small>可跳过</small></span><div>{moods.map(([,label])=><button key={label} className={mood===label?'selected':''} aria-pressed={mood===label} onClick={()=>setMood(mood===label?'':label)}>{label}</button>)}</div></div>
      {loading?<p className="connection-copy">正在打开你的空间…</p>:!auth?<div className="connection-copy"><p>登录后，可以保存手账和记忆。</p><a className="secondary" href={moduleSignInPath('wandeng-evening')} target="_top">登录工作空间 <ArrowUpRight size={13}/></a></div>:!state.provider.configured?<div className="connection-copy"><p>角色互动已就绪，实时对话等待连接模型。</p><button className="secondary" onClick={newPage}>先写一页手账 <Feather size={13}/></button></div>:!state.preferences.consent?<button className="secondary" onClick={()=>navigate('settings')}>查看数据说明，开启对话 <ArrowRight size={13}/></button>:<button className="secondary" onClick={()=>send('想听你先开个头，给我一句符合当前模式的自然开场就好。不要假设我今天发生了什么。')}>请晚灯先开个头 <ArrowRight size={13}/></button>}
      <button className="sample-entry" onClick={showSample}>看看对话示例 <ArrowUpRight size={13}/></button>
     </div>}
    </div>
    <details className="evening-chat-options"><summary>对话模式与历史</summary>
    <div className="mode-switch" role="group" aria-label="对话模式">{modes.map(m=><button key={m.id} disabled={busy} aria-pressed={mode===m.id} className={mode===m.id?'active':''} onClick={()=>setMode(m.id)}>{m.title}</button>)}</div>
    {state.conversations.length>0&&<div className="conversation-picker"><select aria-label="继续之前的对话" value={conversation||''} disabled={busy} onChange={e=>{const c=state.conversations.find((x)=>x.id===e.target.value);if(c)resume(c);else startChat();}}><option value="">新的对话</option>{state.conversations.map((c)=><option key={c.id} value={c.id}>{c.title} · {dateLabel(c.created)}</option>)}</select>{conversation&&<button className="icon-button" aria-label="删除当前对话" disabled={busy} onClick={()=>openModal({kind:'delete',data:{kind:'conversation',id:conversation}})}><Trash2 size={13}/></button>}</div>}
    </details>
    <div className="composer-area"><div className="composer"><textarea ref={composer} aria-label="对话内容" value={text} disabled={sample||!canChat} maxLength={4000} placeholder={sample?'退出示例后，开始自己的对话':!state.provider.configured?'连接模型后，就可以聊聊今天':'有什么想说的，慢慢说……'} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send();}}}/><div className="composer-controls"><label className="temporary-switch"><input type="checkbox" checked={temporary||!state.preferences.history} disabled={busy||messages.length>0||!!conversation||!state.preferences.history||sample} onChange={e=>setTemporary(e.target.checked)}/><LockKeyhole size={12}/>临时对话</label><span className="char-count">{text.length?text.length+'/4000':''}</span>{busy?<button className="send-button" aria-label="停止回复" onClick={stop}><Square size={15}/></button>:<button className="send-button" aria-label="发送消息" disabled={!canChat||!text.trim()||sample} onClick={()=>send()}><ArrowUpRight size={20}/></button>}</div></div><div className="composer-foot"><button onClick={newPage} disabled={busy||sample||!state.preferences.history||(temporary&&messages.length>0)}><Feather size={12}/>留下一页</button><button onClick={()=>openModal({kind:'privacy'})}>隐私说明 <ShieldCheck size={12}/></button></div></div>
   </section>
  </div>}
  {tab==='journal'&&<>
   <div className="page-title"><div><h1>记忆手账</h1></div><button className="primary" onClick={()=>{if(!requireLogin())return;if(journalTab==='pages')newPage();else openModal({kind:'memory'});}}><Plus size={16}/>{journalTab==='pages'?'写一页':'新增记忆'}</button></div>
   <div className="week-review">
     <span>最近的心情<span>只展示你写下的自评</span></span>
     {Array.from({length:7}, (_,i) => {
       const date = new Date(today + 'T00:00:00Z');
       date.setUTCDate(date.getUTCDate() - 6 + i);
       const ds = date.toISOString().slice(0, 10);
       const entry = state.pages.find(p => p.date === ds && p.mood);
       return <div key={ds} title={entry?.mood || '未记录'}>
         <b>{entry ? moods.find(m => m[1] === entry.mood)?.[0] || '◡' : '·'}</b>
         <small>{date.getUTCMonth() + 1}/{date.getUTCDate()}</small>
       </div>;
     })}
   </div><div className="journal-toolbar"><div className="segmented"><button className={journalTab==='pages'?'active':''} onClick={()=>setJournalTab('pages')}>今日留页 <span>{state.pages.length}</span></button><button className={journalTab==='memories'?'active':''} onClick={()=>setJournalTab('memories')}>确认的记忆 <span>{state.memories.length}</span></button></div><label className="search"><Search size={16}/><input placeholder="找一句话、一件事……" aria-label="搜索手账" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
   {journalTab==='memories'&&<div className="memory-explainer"><ShieldCheck size={17}/><span>{state.preferences.memory?'只有你确认的内容，才会用于以后的相关对话。':'记忆已暂停：不提取、不召回，已有内容仍可查看或删除。'} 编辑会替换旧记录，忘记后不会从旧对话重新提取。</span></div>}
   {journalTab==='pages'?(filteredPages.length?<div className="journal-grid">{filteredPages.map((p)=><article className="journal-card" key={p.id}><div className="entry-date">{dateLabel(p.date)} <span>{p.mood||'未记录心情'}</span></div><h3>{p.title}</h3><p>{p.content}</p><div className="entry-tools"><span><Feather size={12}/>{sourceIds(p.sources).some((sid:string)=>state.messages.find((m:Msg)=>m.id===sid)?.role==='assistant')?'我保存的 AI 摘录':'我写下的'}</span><PaperButton entry={{body:p.content,date:p.date,mood:p.mood || ''}} title={p.title}/><button className="icon-button" aria-label={'编辑留页 '+p.title} onClick={()=>openModal({kind:'page',data:p,sources:sourceIds(p.sources)})}><Pencil size={15}/></button><button className="icon-button" aria-label={'删除留页 '+p.title} onClick={()=>openModal({kind:'delete',data:{kind:'page',...p}})}><Trash2 size={15}/></button></div></article>)}</div>:<div className="empty-page"><div className="paper-stack"><Feather size={34} strokeWidth={1.2}/></div><h3>{search?'还没找到这段话':'第一张空白页，留给你。'}</h3><p>{search?'换个词再找找看。':'一个小小的开心、一句没说出口的话，都值得留下。'}</p>{!search&&<button className="secondary" onClick={newPage}>写下今天的一件事 <ArrowRight size={15}/></button>}</div>):(filteredMem.length?<div className="memory-list">{filteredMem.map((m)=><article className="memory-record" key={m.id}><div className="memory-type">{m.type}</div><div className="memory-body"><h3>{m.topic}</h3><p>{m.content}</p><div className="memory-meta"><span><CheckCircle2 size={12}/>你已确认 · {dateLabel(m.updated)}</span>{m.expires&&<span>{new Date(m.expires)<new Date()?'已过期':dateLabel(m.expires)+'到期'}</span>}<button onClick={()=>openModal({kind:'sources',data:m})}><Link2 size={12}/>{sourceIds(m.sources).length?'查看来源':'手动确认'}</button></div></div><div className="memory-tools"><button className="icon-button" aria-label={'这条记错了 '+m.topic} onClick={()=>openModal({kind:'memory',data:m})}><Pencil size={16}/></button><button className="icon-button" aria-label={'忘记这件事 '+m.topic} onClick={()=>openModal({kind:'delete',data:{kind:'memory',...m}})}><Trash2 size={16}/></button></div></article>)}</div>:<div className="empty-page"><div className="empty-orbit"><BookOpen size={33} strokeWidth={1.2}/></div><h3>{search?'没有找到相关记忆':'从你愿意被记住的事开始。'}</h3><p>比如喜欢的称呼、最近在做的事，或你希望怎样被回应。<br/>没有确认过的猜测，不会放在这里。</p><button className="secondary" onClick={()=>{if(requireLogin())openModal({kind:'memory'});}}>告诉晚灯一件事 <Plus size={15}/></button></div>)}
  </>}
  {tab==='settings'&&<>
   <div className="page-title"><div><h1>设置与隐私</h1></div><ShieldCheck className="title-icon" size={42} strokeWidth={1}/></div>
   <div className="settings-grid"><section className="settings-card"><h3>对话与记忆</h3><div className="style-preferences"><label>希望怎样称呼你<input maxLength={30} placeholder="留空也可以" value={draftPrefs.nickname||''} onChange={e=>setDraftPrefs({...draftPrefs,nickname:e.target.value})}/></label><div className="form-row"><label>表达风格<select value={draftPrefs.tone||'warm'} onChange={e=>setDraftPrefs({...draftPrefs,tone:e.target.value})}><option value="warm">温和自然</option><option value="direct">直接清晰</option><option value="playful">轻松幽默</option></select></label><label>回复长短<select value={draftPrefs.reply_length||'normal'} onChange={e=>setDraftPrefs({...draftPrefs,reply_length:e.target.value})}><option value="normal">自然聊聊</option><option value="brief">短一点就好</option></select></label></div><p>表达可以不同，AI 身份与陪伴边界保持一致。</p></div><label className="setting-row"><span><b>保存对话历史</b><small>关闭后新对话为临时对话；已有历史仍保留，可单独删除。</small></span><input type="checkbox" role="switch" checked={!!draftPrefs.history} onChange={e=>setDraftPrefs({...draftPrefs,history:+e.target.checked})}/></label><label className="setting-row"><span><b>启用长期记忆</b><small>暂停后停止确认和召回。仅你确认的内容可以长期保存。</small></span><input type="checkbox" role="switch" checked={!!draftPrefs.memory} onChange={e=>setDraftPrefs({...draftPrefs,memory:+e.target.checked})}/></label><div className="consent-box"><label><input type="checkbox" checked={!!draftPrefs.consent} onChange={e=>setDraftPrefs({...draftPrefs,consent:+e.target.checked})}/><span>我已年满 18 岁，同意将对话发送给模型服务</span></label><p>发送内容包括：本次消息、最近对话、带来源的旧消息摘录、相关的已确认记忆。临时对话不读取长期记忆。不接入第三方行为分析。</p></div><button disabled={!auth||saving||busy} className="primary compact" onClick={saveSettings}>{saving?'正在保存…':'保存偏好'}<Check size={15}/></button></section>
   <section className="settings-card connection-card"><div className="card-title"><h3>AI 连接</h3><span className={'connection-badge '+(state.provider.configured?'connected':'')}>{state.provider.configured?'已配置 · 待调用验证':'未连接'}</span></div><p>实时回复需要单独的模型服务配置。登录工作空间用于识别你的账号。</p><div className="provider-row"><span className="provider-logo">✳</span><div><b>OpenAI</b><small>{state.provider.model||'尚未指定模型'}</small></div></div><details><summary>管理员接入说明</summary><p>在站点的服务端环境变量中设置密钥 <code>OPENAI_API_KEY</code> 和模型名 <code>OPENAI_MODEL</code>，重新部署后发送一条测试消息。密钥不要填写在对话框里。端点固定为 api.openai.com，暂不开放自定义代理。</p></details><div className="connection-note"><CircleHelp size={14}/><span>角色动画在设备上运行；实时对话需要模型配置。配置完成后，仍需验证调用。</span></div></section>
   <section className="settings-card"><h3>属于你的数据</h3><p>导出你的对话、确认记忆与留页。删除会同时清理相关派生记录，不只是从页面隐藏。</p><div className="export-buttons"><button className="secondary" disabled={!auth} onClick={()=>exportData('json')}><Download size={15}/>导出 JSON</button><button className="secondary" disabled={!auth} onClick={()=>exportData('txt')}><FileText size={15}/>导出文字</button></div><button className="danger-link" disabled={!auth||busy} onClick={()=>openModal({kind:'all'})}><Trash2 size={14}/>删除我的全部数据</button><p className="small muted">模型服务商可能有自己的保留规则。这里的删除作用于晚灯的应用数据库；无法撤回已经发送给服务商的内容。</p></section>
   <section className="settings-card"><h3>关于这盏灯</h3><p>晚灯是面向成年人的 AI 日常陪伴。角色为原创二维形象，表情是视觉演出，不代表真实情绪。它能倾听和协助梳理，也可能理解错你的意思；它不是医疗或紧急救援服务。</p><p>不设打卡、不计亲密度。去见朋友、好好睡觉，或只是关掉页面，都很好。</p><button className="text-button" onClick={()=>openModal({kind:'privacy'})}>阅读保存与删除说明 <ArrowRight size={15}/></button><div className="version-line">晚灯 v0.2 · 数字陪伴与轻复盘{auth&&<a href="/signout-with-chatgpt?return_to=/" target="_top"><LogOut size={13}/>退出登录</a>}</div></section></div>
   {state.runs.length>0&&<section className="run-history"><h3>最近调用 · 不记录正文</h3>{state.runs.slice(0,6).map((r)=><div key={r.id}><span>{r.model}</span><span>{r.status}</span><span>{r.duration==null?'—':(r.duration/1000).toFixed(1)+'s'}</span><span>{r.input_tokens==null?'未返回用量':`${r.input_tokens} / ${r.output_tokens} tokens`}</span></div>)}</section>}
  </>}
  </div>
 </main>
 {toast&&<div className="toast" role="status"><CheckCircle2 size={17}/>{toast}</div>}
 {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!saving)setModal(null);}}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><button className="icon-button" aria-label="关闭弹窗" disabled={saving} onClick={()=>setModal(null)}><X size={21}/></button></div>
 {error&&<div className="alert" role="alert">{error}</div>}
 {modal.kind==='memory'&&<form onSubmit={saveModal}><h2 id="modal-title">{form.id?'这条记忆，重新说':'愿意让我记住什么？'}</h2><p className="muted">确认前不会保存。相同主题的新记忆会替换旧内容，旧对话不再参与回复；手动纠正会成为新的确认来源。</p><div className="form-row"><label>类型<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>{['偏好','近况','重要的人','约定'].map(t=><option key={t}>{t}</option>)}</select></label><label>适用到（可选）<input type="date" value={form.expires} onChange={e=>setForm({...form,expires:e.target.value})}/></label></div><label>记忆主题<input autoFocus required maxLength={40} placeholder="例如：我喜欢的放松方式" value={form.topic} onChange={e=>setForm({...form,topic:e.target.value})}/></label><label>希望记住的内容<textarea required rows={4} maxLength={600} placeholder="只写你确定、也愿意被记住的事。" value={form.content} onChange={e=>setForm({...form,content:e.target.value})}/></label><div className="form-note"><ShieldCheck size={15}/>敏感信息请谨慎保存。确认后可随时编辑或删除。</div><button className="primary full" disabled={saving||!form.topic.trim()||!form.content.trim()}>{saving?'正在记住…':'确认并记住'}<Check size={16}/></button></form>}
 {modal.kind==='page'&&<form onSubmit={saveModal}><h2 id="modal-title">给今天留一页</h2><p className="muted">这是可编辑的个人留页{form.sources.length?'，内容来自你选择的对话原文':'，不是 AI 自动总结'}。</p><label>标题<input autoFocus required maxLength={80} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><div className="form-row"><label>日期<input required type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label>自评心情<select value={form.mood||''} onChange={e=>setForm({...form,mood:e.target.value})}><option value="">不记录</option>{moods.map(([,label])=><option key={label}>{label}</option>)}</select></label></div><label>今天想留下的<textarea required maxLength={12000} rows={7} placeholder="今天的一件事……\n\n此刻的感受……\n\n想对自己说的话……" value={form.content} onChange={e=>setForm({...form,content:e.target.value})}/></label><button className="primary full" disabled={saving||!form.content.trim()}>{saving?'正在保存…':'保存这一页'}<Feather size={16}/></button></form>}
 {modal.kind==='sources'&&<><h2 id="modal-title">记忆从哪里来</h2><p className="muted">{modal.data.topic}</p>{sourceIds(modal.data.sources).length?sourceIds(modal.data.sources).map((sid:string)=>{const m=state.messages.find((x:Msg)=>x.id===sid);return <blockquote key={sid}>{m?.content||'原始来源已不可用'}<small>{m?.created?dateLabel(m.created):''}{m?.context_blocked?' · 已停用上下文':''}</small></blockquote>}):<div className="source-note"><Pencil size={22}/><p>这条记忆由你手动填写或纠正，并明确确认。没有附加聊天来源。</p></div>}<p className="small muted">最后确认：{new Date(modal.data.updated).toLocaleString('zh-CN')}</p></>}
 {modal.kind==='delete'&&<form onSubmit={saveModal}><h2 id="modal-title">{modal.data.kind==='memory'?'忘记这件事？':'删除这段记录？'}</h2><p className="muted">{modal.data.kind==='memory'?'这条长期记忆将被删除。旧对话仍可查看，但全部旧上下文将停用，避免从旧复述中重新记起。其他已确认记忆不受影响。':modal.data.kind==='conversation'?'这段对话、由它形成的记忆与留页，以及后续使用这些记忆的关联对话和运行记录将一并删除。':'这张留页会被永久删除。'}</p>{modal.data.kind==='memory'&&<label className="checkbox-label"><input type="checkbox" checked={form.full} onChange={e=>setForm({...form,full:e.target.checked})}/>同时删除来源及使用过这条记忆的对话，以及后续关联的留页、记忆和对话</label>}<div className="modal-actions"><button type="button" className="secondary" disabled={saving} onClick={()=>setModal(null)}>先保留</button><button className="danger" disabled={saving}>{saving?'正在删除…':'确认删除'}</button></div></form>}
 {modal.kind==='all'&&<form onSubmit={saveModal}><h2 id="modal-title">把这本手账清空？</h2><p className="muted">将删除你的全部对话、记忆、留页、删除抑制记录和运行记录，关闭模型授权。保留默认偏好和防止旧请求回写的版本标记。此操作无法撤销，建议先导出。</p><label>输入“删除全部”确认<input autoFocus value={form.confirmation} onChange={e=>setForm({...form,confirmation:e.target.value})}/></label><button className="danger full" disabled={saving||form.confirmation!=='删除全部'}>{saving?'正在清空…':'删除我的全部数据'}</button></form>}
 {modal.kind==='privacy'&&<><h2 id="modal-title">一段有边界的陪伴</h2><div className="privacy-copy"><h3>什么会被保存</h3><p>默认保存你发出的消息、完整的 AI 回复和手动留页。长期记忆只有在你点击“确认并记住”后才保存，并记录来源和时间。心情仅以你的自评为准。</p><h3>什么会发给模型</h3><p>你同意连接后，消息、最近上下文、相关旧消息的原文摘录和已确认记忆会发给 OpenAI。使用 store:false，不启用模型端对话链；服务商仍可能按其政策保留处理数据。不发送到其他分析服务，不在调试日志记录正文。</p><h3>临时对话与暂停</h3><p>临时对话及关闭历史存储后的新对话只存在当前页面内存，刷新即消失，不读取或保存长期记忆。服务器仅记录无正文的请求标识和状态用于重复提交保护，10 分钟后失效，下次访问时物理清理；这不含聊天正文。暂停记忆后不提取、不召回。</p><h3>删除与纠正</h3><p>忘记一条记忆后，数据库正文删除，并停用全部旧消息上下文；不会从旧对话再次抽取。旧消息可在历史查看。若同时彻底删除来源，来源及使用过该记忆的对话和派生手账也会移除。手动留页不用于自动召回。摘要每次临时构造，不另存缓存。你可以导出或删除全部数据。应用无法撤回已经发送到模型服务的内容。</p><h3>现实支持始终重要</h3><p>晚灯是 AI，不是医生，也不能持续监测或提供紧急救援。遇到紧迫危险，请优先联系身边可信任的人或当地紧急服务。日常疲惫也可以只是被听见，不必被当成问题。</p></div></>}
 </section></div>}
 </div>;
}
