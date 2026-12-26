import {useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowUpRight, Clock3, FolderOpen, Pause, Play, Star, X} from 'lucide-react';
import {lanternGame, moduleById, modules, tideDemo} from '@/lib/hub/catalog';
import type {HubStageProps} from './types';
import '../../app/themes/classic.css';

const journal = moduleById('wandeng-evening');
const projectCount = modules.filter(item => item.space === 'portfolio' && !item.archived).length;
const duration = 25 * 60 * 1000;
type Focus = {end: number} | {paused: number};
// The portal root survives module visits and theme switches, but changes with the signed-in identity.
const sessions = new WeakMap<Element, Focus>();
const beijing = {timeZone: 'Asia/Shanghai'} as const;
const dateFormat = new Intl.DateTimeFormat('zh-CN', {...beijing, month:'long', day:'numeric', weekday:'short'});
const timeFormat = new Intl.DateTimeFormat('zh-CN', {...beijing, hourCycle:'h23', hour:'2-digit', minute:'2-digit'});
const two = (value:number) => String(value).padStart(2,'0');

function readFocus(focus: Focus | undefined, now: number) {
  if (!focus) return {mode:'idle', remaining:0};
  if ('paused' in focus) return {mode:'paused', remaining:focus.paused};
  const remaining = Math.max(0, Math.min(duration, focus.end - now));
  return {mode:remaining ? 'running' : 'done', remaining};
}

function toggleFocus(focus: Focus | undefined, now: number): Focus {
  const {mode,remaining} = readFocus(focus, now);
  return mode === 'running' ? {paused:remaining} : {end:now + (remaining || duration)};
}

const dialMarks = Array.from({length:60},(_,i) => <path key={i} transform={'rotate('+i*6+')'}
  stroke={i%5 ? '#7389a3' : '#17355d'} strokeWidth={i%5 ? 1 : 2.7} d={i%5 ? 'M0-42v2' : 'M0-42v6'}/>);

function DeskClock({motion,disabled}:Pick<HubStageProps,'motion'|'disabled'>) {
  const face = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const change = useRef<(reset:boolean)=>void>(null);
  const [reading,setReading] = useState<{now:number; mode:string; remaining:number} | null>(null);

  useEffect(() => {
    const shell = face.current!.closest('.hub-shell')!;
    let timeout: number;
    function sync() {
      window.clearTimeout(timeout);
      if (document.hidden) return;
      const now = Date.now();
      const status = readFocus(sessions.get(shell), now);
      setReading({now, ...status});
      if (status.mode === 'running') {
        timeout = window.setTimeout(sync, status.remaining % 1000 || 1000);
      } else if (status.mode === 'idle') {
        const unit = motion ? 1000 : 60000;
        timeout = window.setTimeout(sync, unit - now % unit);
      }
    }
    change.current = reset => {
      if (reset) sessions.delete(shell);
      else sessions.set(shell, toggleFocus(sessions.get(shell),Date.now()));
      sync();
    };
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', sync);
      change.current = null;
    };
  }, [motion]);

  const {now,mode,remaining} = reading ?? {now:0,mode:'idle',remaining:0};
  const idle = mode === 'idle';
  const running = mode === 'running';
  const seconds = Math.ceil(remaining / 1000);
  const time = reading ? timeFormat.format(now) : '--:--';
  const [hour,minute] = time.split(':').map(Number);
  const display = idle ? time : two(Math.floor(seconds/60)) + ':' + two(seconds%60);
  const label = idle ? '专注 25 分钟' : running ? '暂停' : mode === 'paused' ? '继续' : '再来一次';
  const status = running ? '专注中' : mode === 'paused' ? '已暂停' : '专注完成';

  return <div className="classic-clock" ref={face} data-mode={mode} role="group" aria-label="专注钟">
    <svg viewBox="0 0 108 108" aria-hidden="true" className="classic-dial">
      <circle cx="54" cy="55" r="51" fill="#0a2449" opacity=".4"/>
      <circle cx="54" cy="53" r="50" fill="#fffdf5" stroke="#cedbef" strokeWidth="2"/>
      <circle cx="54" cy="53" r="46" fill="none" stroke="#c5d0df"/>
      <g transform="translate(54,53)" strokeLinecap="round">
        {dialMarks}
        {idle ? reading && <>
          <path d="M0 4V-23" stroke="#12315b" strokeWidth="6" transform={'rotate('+(hour*30+minute/2)+')'}/>
          <path d="M0 5V-33" stroke="#174878" strokeWidth="4" transform={'rotate('+minute*6+')'}/>
          {motion && <path d="M0 10V-38" stroke="#e75933" strokeWidth="2" transform={'rotate('+Math.floor(now/1000%60)*6+')'}/>}
        </> : <>
          <circle r="31" fill="none" stroke="#d9e3ed" strokeWidth="6"/>
          <circle r="31" fill="none" stroke={running ? '#e56537' : '#256e83'} pathLength="1" strokeWidth="6"
            strokeDasharray={remaining/duration+' 1'} transform="rotate(-90)"/>
          {mode === 'done' ? <path d="M-14 0l9 10 20-21" fill="none" stroke="#177d70" strokeWidth="6"/> :
            <path d="M0 5V-24" stroke="#163860" strokeWidth="4" transform={'rotate('+(1-remaining/duration)*360+')'}/>}
        </>}
        {mode !== 'done' && <circle r="4" fill="#ed6c39" stroke="#fffdf5"/>}
      </g>
    </svg>
    <div className="classic-reading">
      <strong role="timer" aria-label={idle ? '北京时间 '+display : '专注剩余 '+display}>{display}</strong>
      <span role="status">{idle ? (reading && dateFormat.format(now)) : status}</span>
    </div>
    <div className="classic-clock-actions">
      <button type="button" ref={action} disabled={disabled || !reading} onClick={()=>change.current?.(false)}>
        {running ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}{label}
      </button>
      {!idle && <button type="button" aria-label="结束专注，返回时钟" title="返回时钟"
        disabled={disabled} onClick={()=>{ change.current?.(true); action.current?.focus(); }}><X size={19}/></button>}
    </div>
  </div>;
}

function Heading({title,home,searchBox,disabled,onSection}: Pick<HubStageProps,'title'|'searchBox'|'disabled'|'onSection'> & {home:boolean}) {
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const catalog = heading.current!.closest<HTMLElement>('.hub-launchpad')!;
    const input = heading.current!.querySelector<HTMLInputElement>('input[type=search]')!;
    function move(event:KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
      if (!['ArrowUp','ArrowDown','Escape'].includes(event.key)) return;
      const items = Array.from(catalog.querySelectorAll<HTMLButtonElement>(
        '.hub-results button:enabled, .hub-launch-grid .hub-launch-action:enabled, .hub-launch-grid > button:enabled'
      ));
      const index = items.indexOf(event.target as HTMLButtonElement);
      if (!items.length || (index < 0 && event.target !== input)) return;
      if (event.key === 'Escape' && index < 0) return;
      event.preventDefault();
      if (event.key === 'Escape' || (event.key === 'ArrowUp' && index === 0)) input.focus();
      else if (event.key === 'ArrowDown') items[Math.min(index + 1, items.length - 1)].focus();
      else items[index < 0 ? items.length - 1 : index - 1].focus();
    }
    catalog.addEventListener('keydown',move);
    return () => catalog.removeEventListener('keydown',move);
  }, []);

  return <div ref={heading} className="classic-heading">
    <h1>{title}</h1>
    {home && <div className="classic-library">
      <button type="button" disabled={disabled} onClick={()=>onSection('favorites')} aria-label="我的收藏"><Star size={17}/>收藏</button>
      <button type="button" disabled={disabled} onClick={()=>onSection('data')} aria-label="文件与存档"><FolderOpen size={18}/>文件</button>
    </div>}
    <div className="classic-search">{searchBox}{home && <kbd><ArrowDown size={15}/>选择</kbd>}</div>
  </div>;
}

function ToolMark({tool}:{tool:'calendar'|'lamp'|'lantern'|'tide'}) {
  return <svg aria-hidden="true" className={'classic-mark mark-'+tool} viewBox="0 0 60 54" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {tool==='calendar' && <>
      <rect x="8" y="10" width="44" height="39" rx="6" fill="#779ac1"/>
      <rect x="8" y="8" width="44" height="38" rx="6" fill="#fafdff" stroke="#7ca5cd"/>
      <path d="M8 20v-6a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v6" fill="#286abb"/>
      <path d="M19 5v7M41 5v7" stroke="#1b3967" strokeWidth="4"/>
      <g className="mark-move"><path d="M9 20h42v20q0 5-5 5H14q-5 0-5-5Z" fill="#fff"/>
        <path d="M17 27h4m7 0h4m7 0h4M17 36h4m18 0h4" stroke="#5276a0" strokeWidth="4"/>
        <circle cx="30" cy="36" r="4.5" fill="#f37748"/>
      </g>
    </>}
    {tool==='lamp' && <>
      <path className="mark-glow" d="M16 20 4 45h32L25 15" fill="#ffd265"/>
      <path d="m41 45 8-22-16-9" stroke="#674530" strokeWidth="4"/>
      <circle cx="48" cy="22" r="4.5" fill="#ffd897" stroke="#ae632e" strokeWidth="2"/>
      <g className="mark-move"><circle cx="20" cy="22" r="6" fill="#ffb322"/>
        <path d="M10 16 24 7q8-3 11 6l-2 17Z" fill="#f08539" stroke="#af5528" strokeWidth="1.5"/>
        <path d="m11 16 22 14" stroke="#a54221" strokeWidth="3"/>
      </g>
      <path d="M28 48q1-8 11-8t11 8Z" fill="#d9692d"/><path d="M12 48h41" stroke="#844221" strokeWidth="2"/>
    </>}
    {tool==='lantern' && <>
      <path className="mark-move" d="m34 17 22-9v16Z" fill="#ffd168"/>
      <path d="M19 44 24 18h12l5 26Z" fill="#fff" stroke="#257b78" strokeWidth="2"/>
      <path d="m23 25 14-4 1 6-16 5Zm-2 13 18-5 1 6-20 5Z" fill="#ec6940"/>
      <path d="M21 14 30 5l9 9Z" fill="#155859"/><path d="M25 14h10v6H25Z" fill="#ffbc44" stroke="#1b625e" strokeWidth="2"/>
      <path d="M19 20h22M30 5V3" stroke="#205b5c" strokeWidth="2"/>
      <path d="M5 43q6 4 12 0t12 0 12 0 13 0M13 49q6-3 12 0h15" stroke="#159a92" strokeWidth="3"/>
    </>}
    {tool==='tide' && <>
      <rect x="9" y="19" width="43" height="28" rx="4" fill="#6651ad"/>
      <path d="m26 26 12 7-12 7Z" fill="#fff"/>
      <g className="mark-move" transform="rotate(-14 9 20)">
        <rect x="8" y="10" width="44" height="10" rx="2" fill="#382d68"/>
        <path d="m14 18 5-6m7 6 5-6m7 6 5-6" stroke="#fff" strokeWidth="4"/>
      </g>
      <circle cx="13" cy="19" r="3" fill="#a798e2"/>
    </>}
  </svg>;
}

export default function ClassicStage({
  title, section, search, searchBox, disabled, motion, recentModules, onLaunch, onSection,
}: HubStageProps) {
  const searching = !!search.trim();
  const home = section === 'all' && !searching;
  const showRecent = !searching && recentModules.length > 0 && (home || section === 'portfolio');
  const heading = searching && section !== 'favorites' ? '搜索结果' : home ? '工作台' : title;
  return <div className="hub-launchpad-head classic-stage">
    <Heading title={heading} home={home} searchBox={searchBox} disabled={disabled} onSection={onSection}/>
    {showRecent && <section className="classic-recent" aria-label="最近使用">
      <h2><Clock3 size={17} aria-hidden="true"/>最近使用</h2>
      <div>{recentModules.map(item =>
        <button type="button" key={item.id} disabled={disabled} onClick={() => onLaunch(item)}>
          <i style={{backgroundColor:item.color}} aria-hidden="true"/>
          {item.name}<ArrowUpRight size={16} aria-hidden="true"/>
        </button>
      )}</div>
    </section>}
    {home && <>
      <aside className="classic-desk">
        <DeskClock motion={motion} disabled={disabled}/>
        <nav className="classic-shortcuts" aria-label="快捷打开">
          <h2>快捷打开</h2>
          <div>
            <button type="button" disabled={disabled} onClick={() => onSection('personal')}>
              <ToolMark tool="calendar"/>工作日历
            </button>
            {journal && !journal.archived && !recentModules.some(item => item.id === journal.id) &&
              <button type="button" disabled={disabled} onClick={() => onLaunch(journal)}>
                <ToolMark tool="lamp"/>{journal.name}
              </button>}
            <button type="button" disabled={disabled} onClick={() => onSection(lanternGame.id)}>
              <ToolMark tool="lantern"/>{lanternGame.name}
            </button>
            <button type="button" disabled={disabled} onClick={() => onSection(tideDemo.id)}>
              <ToolMark tool="tide"/>{tideDemo.name}
            </button>
          </div>
        </nav>
      </aside>
      <h2 className="classic-index">技术工具<span>{projectCount}</span></h2>
    </>}
  </div>;
}
