import { mountTraceReview } from './trace-review.js';
import { mountMeeting } from './meeting.js';
import {renderHandout} from './handout.js';
import {MODULES} from './lessons.js';
import {cases, traceSteps, exportTrace} from './trace-model.js';

const $ = id => document.getElementById(id);
const storage = window.HubStorage;
const key = 'dk_agent_lab_v3_state';
const state = {activeModuleId:MODULES[0].id, mastered:[], notes:{}, scenario:'bugfix', traceIndex:0};
let autoPlay = null;
let fault = false;
let ready = false;
let touched = false;
let unapplied = false;
let takenNotes = '{}';
let approvedLeave = false;
let toastTimer;
const notebook = $('module-note-input');
const select = $('scenario-select');
const runButton = $('auto-play-btn');

if (window.parent !== window) $('back-to-hub').addEventListener('click', e => {
  e.preventDefault();
  window.parent.postMessage({type:'hub:return', moduleId:'agent-architecture-journey'},location.origin);
});

function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(()=>{ $('toast').hidden = true; },3200);
}

function status() {
  const messages = {
    saved:'笔记已与工作空间同步。',
    pending:'正在同步笔记…',
    offline:'连接中断。请保留此页，稍后重试。',
    conflict:'笔记在别处有更新，请在工作台菜单选择保留的版本。',
    error:'同步出错，请先下载轨迹与笔记。',
  };
  $('save-status').textContent = unapplied ? '笔记尚未写入，请下载或重试。'
    : storage.guest ? '笔记只留在本页，离开前请下载。'
    : messages[storage.status.state] || '正在连接笔记…';
}

// HubStorage batches native writes. The guest bridge stores this key in memory.
function record() {
  if (!ready) return;
  try {
    localStorage.setItem(key,JSON.stringify(state));
    unapplied = false;
  } catch {
    unapplied = true;
  }
  status();
}

function needsWarning() {
  return unapplied || (ready && storage.guest && takenNotes !== JSON.stringify(state.notes));
}

window.HubBeforeLeave = () => {
  approvedLeave = !needsWarning() || confirm('还有笔记只留在本页，确定放弃并离开吗？');
  return approvedLeave;
};
window.HubCancelLeave = () => {approvedLeave = false;};
window.addEventListener('beforeunload',event => {
  if (!approvedLeave && needsWarning()) {
    event.preventDefault();
    event.returnValue = true;
  }
});

const lessonNames = ['上下文','记忆','计划','工具','验证'];
for (const [i,mod] of MODULES.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.modId = mod.id;
  button.textContent = lessonNames[i];
  button.addEventListener('click',()=>{
    stop();
    touched = true;
    state.activeModuleId = mod.id;
    renderLesson();
    record();
  });
  $('module-tabs').append(button);
}
function renderLesson() {
  const mod = MODULES.find(item=>item.id === state.activeModuleId);
  for (const button of $('module-tabs').children) {
    button.setAttribute('aria-pressed', String(button.dataset.modId === mod.id));
    button.classList.toggle('complete',state.mastered.includes(button.dataset.modId));
  }
  $('progress-label').textContent = state.mastered.length+' / '+MODULES.length+' 已掌握';
  $('mod-title').textContent = mod.title.split(' (')[0];
  $('mod-summary').textContent = mod.summary;
  $('toggle-mastered-btn').textContent = state.mastered.includes(mod.id) ? '取消掌握' : '标记掌握';
  $('mod-principles').replaceChildren(...mod.principles.map(item=>{
    const row = document.createElement('p');
    const title = document.createElement('strong');
    title.textContent = item.title;
    row.append(title, item.text);
    return row;
  }));
  $('mod-code-title').textContent = mod.codeTitle;
  $('mod-code-body').textContent = mod.code;
  notebook.value = state.notes[mod.id] || '';
  notebook.placeholder = '关于「'+lessonNames[MODULES.indexOf(mod)]+'」的观察…';
}

const paths = [
  'M7 3h16l7 7v23H7zM22 3v8h8M12 17h12m-12 6h12M12 28h6',
  'M4 9c0-7 28-7 28 0s-28 7-28 0v18c0 7 28 7 28 0V9M4 18c0 7 28 7 28 0',
  'M4 14h10v9H4zM23 4h9v9h-9zM23 23h9v9h-9zM14 18h4V8h5m-5 10v10h5',
  'M12 9 3 18l9 9m12-18 9 9-9 9M21 6l-6 24',
  'M18 3 31 8v9q0 10-13 16Q5 27 5 17V8zM11 17l5 5 10-10',
];
for (const [key,scenario] of Object.entries(cases)) {
  select.add(new Option(scenario.title,key));
}
for (let i=0;i<5;i++) {
  const button = document.createElement('button');
  button.type='button';
  button.dataset.flowNode = String(i);
  button.className='flow-node';
  button.addEventListener('click',()=>{stop();seek(i);});
  $('trace-steps-list').append(button);
}

function drawTrace() {
  const steps = traceSteps(state.scenario,fault);
  const current = steps[state.traceIndex];
  const last = state.traceIndex === steps.length - 1;
  select.value=state.scenario;
  $('fault-toggle').textContent=cases[state.scenario].fault;
  $('fault-toggle').setAttribute('aria-pressed',String(fault));
  $('flow-graph').classList.toggle('fault',fault);
  $('result').classList.toggle('blocked',fault && state.traceIndex>=3);
  $('flow-status').textContent = last ? (fault ? '已拦下' : '已通过') : '第 '+(state.traceIndex+1)+' / '+steps.length+' 步';
  $('flow-status').classList.toggle('blocked',fault && last);
  for (const [index,step] of steps.entries()) {
    const node = $('trace-steps-list').children[index];
    const icon = Number(step.stage.slice(0,2))-1;
    node.setAttribute('aria-pressed',String(state.traceIndex===index));
    node.setAttribute('aria-label','第'+(index+1)+'步，'+step.label);
    node.classList.toggle('passed',index<state.traceIndex);
    node.classList.toggle('blocked',fault && index>=3 && state.traceIndex>=index);
    node.innerHTML = '<span><svg aria-hidden="true" viewBox="0 0 36 36"><path d="'+paths[icon]+'"/></svg></span>'+step.label;
  }
  $('step-title').textContent = current.title;
  $('step-desc').textContent = current.desc;
  $('step-result').textContent = current.output;
  $('trace-payload-box').textContent = JSON.stringify(current.payload,null,2);
  $('trace-payload-box').scrollTop=0;
  $('prev-step-btn').disabled = state.traceIndex===0;
  $('next-step-btn').textContent = last ? '回到起点' : '运行一步';
  const showExercise = fault && last;
  $('exercise').hidden = !showExercise;
  if (showExercise) displayQuestion();
  if (last) stop();
}

function displayQuestion() {
  const {exercise}=cases[state.scenario];
  $('prompt').textContent=exercise.prompt;
  $('repair').hidden=true;
  $('rationale').textContent='';
  $('choices').replaceChildren(...exercise.choices.map((choice,index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=choice;
    button.addEventListener('click',()=>{
      const correct = index===exercise.answer;
      for (const sibling of $('choices').children) sibling.removeAttribute('data-choice');
      button.dataset.choice = correct ? 'answer' : 'retry';
      $('rationale').textContent=correct ? exercise.why : '还没有解决「'+cases[state.scenario].fault+'」，请再选一次。';
      $('repair').hidden=!correct;
    });
    return button;
  }));
}

$('repair').addEventListener('click',()=>{
  fault=false;
  seek(4);
  $('next-step-btn').focus();
  notify('模拟复测通过。可下载讲义，查看正常与失败两条路径。');
});

function stop() {
  clearInterval(autoPlay);
  autoPlay = null;
  runButton.textContent = '自动播放';
  runButton.setAttribute('aria-pressed','false');
}

function seek(index) {
  touched = true;
  state.traceIndex = index;
  const step = traceSteps(state.scenario,fault)[index];
  state.activeModuleId = MODULES[Number(step.stage.slice(0,2))-1].id;
  drawTrace();
  renderLesson();
  if (!autoPlay) record();
}

select.addEventListener('change',()=>{
  stop();
  fault = false;
  state.scenario = select.value;
  seek(0);
});
$('fault-toggle').addEventListener('click',()=>{
  stop();
  fault=!fault;
  seek(3);
});
$('prev-step-btn').addEventListener('click',()=>{stop();seek(state.traceIndex-1);});
$('next-step-btn').addEventListener('click',()=>{stop();seek((state.traceIndex+1)%5);});
runButton.addEventListener('click',()=>{
  if(autoPlay) {stop();record();return;}
  if(state.traceIndex===4) seek(0);
  runButton.setAttribute('aria-pressed','true');
  runButton.textContent='暂停播放';
  autoPlay = setInterval(()=>seek(state.traceIndex+1),3000);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
window.addEventListener('pagehide',stop);
notebook.addEventListener('focus',stop);
notebook.addEventListener('input',()=>{
  approvedLeave = false;
  if (notebook.value) state.notes[state.activeModuleId] = notebook.value;
  else delete state.notes[state.activeModuleId];
  record();
});
$('toggle-mastered-btn').addEventListener('click',()=>{
  const id = state.activeModuleId;
  if (state.mastered.includes(id)) state.mastered = state.mastered.filter(v=>v!==id);
  else state.mastered.push(id);
  renderLesson();
  record();
});
$('save-note-btn').addEventListener('click',async()=>{
  if (storage.guest) {
    downloadTrace();
    return;
  }
  record();
  if (unapplied) return;
  try {
    await storage.flush();
    notify('当前笔记已同步');
  } catch {status();}
});
$('copy-code-btn').addEventListener('click',async()=>{
  try {
    await navigator.clipboard.writeText($('mod-code-body').textContent);
    notify('示例代码已复制');
  } catch {notify('请选中代码后手动复制。');}
});
function download(body,type,filename) {
  const file = new Blob([body],{type:type+';charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function downloadTrace() {
  download(exportTrace(state,MODULES,fault),'text/markdown',cases[state.scenario].title+'-模拟轨迹.md');
  takenNotes = JSON.stringify(state.notes);
  notify('已请求下载模拟轨迹和各模块笔记');
}
$('export-run').addEventListener('click',downloadTrace);
$('download-handout').addEventListener('click',()=>{
  const include=ready && $('include-notes').checked;
  download(renderHandout(state.scenario,MODULES,include ? state.notes : {}),'text/html',cases[state.scenario].title+'-复盘讲义.html');
  if (include) takenNotes = JSON.stringify(state.notes);
  notify(include ? '讲义包含各模块笔记。' : '已请求下载讲义，未附笔记。');
});
$('retry-reader').addEventListener('click',()=>location.reload());

$('payload-panel').open = matchMedia('(min-width: 760px)').matches;
drawTrace();
renderLesson();
async function restore() {
  try {
    await storage.ready;
    const raw = localStorage.getItem(key);
    if (raw) {
      const saved = JSON.parse(raw);
      if (typeof saved !== 'object' || !saved || (saved.notes &&
        (Array.isArray(saved.notes) || typeof saved.notes !== 'object' ||
          Object.values(saved.notes).some(note=>typeof note!=='string')))) throw Error('notes');
      state.notes = saved.notes || {};
      takenNotes = JSON.stringify(state.notes);
      if (Array.isArray(saved.mastered)) state.mastered = MODULES.filter(m=>saved.mastered.includes(m.id)).map(m=>m.id);
      if (!touched) {
        if (Object.hasOwn(cases,saved.scenario)) state.scenario = saved.scenario;
        if (Number.isInteger(saved.traceIndex) && saved.traceIndex>=0 && saved.traceIndex<5) state.traceIndex=saved.traceIndex;
        if (MODULES.some(m=>m.id===saved.activeModuleId)) state.activeModuleId = saved.activeModuleId;
      }
      drawTrace();
      renderLesson();
    }
    ready = true;
    notebook.disabled = false;
    $('toggle-mastered-btn').disabled = false;
    $('save-note-btn').disabled = false;
    $('notes-login').hidden = !storage.guest;
    $('include-notes').disabled = false;
    if (storage.guest) $('save-note-btn').textContent='下载笔记与轨迹';
    window.addEventListener('hub-storage-status',status);
    status();
  } catch {
    $('save-note-btn').hidden = true;
    $('retry-reader').hidden = false;
    $('save-status').textContent='笔记读取失败。请重新加载，仍可运行模拟。';
    notify('笔记暂不可用，可继续运行模拟。');
  }
}
void restore();
mountTraceReview(stop);
mountMeeting(download);
