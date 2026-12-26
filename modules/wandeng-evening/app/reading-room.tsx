'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {BookOpen, Download, Feather, Pause, Play, RotateCcw, Volume2, VolumeX, X} from 'lucide-react';
import {CompanionPortrait, usePortrait, useSceneMotion} from './companion-portrait';
import {localDay} from './letter-paper';
import {advance, newReading, showTime, type Duration} from './reading-clock';
import {bookmarkPaper, printBookmark} from './reading-bookmark';
import {useRain} from './rain';

function OpenBook() {
  return <svg className="wd-open-book" viewBox="0 0 640 260" aria-hidden="true">
    <defs>
      <linearGradient id="wd-binding" x2="1" y2=".2">
        <stop stopColor="#0f3030"/><stop offset=".28" stopColor="#275554"/>
        <stop offset=".49" stopColor="#163e3d"/><stop offset=".53" stopColor="#122f2f"/>
        <stop offset=".85" stopColor="#366860"/><stop offset="1" stopColor="#1c3837"/>
      </linearGradient>
      <linearGradient id="wd-leaves" x2="1" y2="0">
        <stop stopColor="#d1ae74"/><stop offset=".27" stopColor="#fff2c2"/>
        <stop offset=".5" stopColor="#a8733f"/><stop offset=".77" stopColor="#fff1be"/>
        <stop offset="1" stopColor="#ecd795"/>
      </linearGradient>
      <g id="wd-leaf">
        <path d="M0 0Q15 -22 37 -25Q24 1 0 0M7 -3Q-1 -22 -23 -30Q-26 -12 7 -3" fill="#c29452"/>
      </g>
    </defs>
    <path d="M42 29Q188 -8 320 68Q459 -6 598 29L563 216H90Z" fill="url(#wd-leaves)"/>
    {[0,1,2].map(i => <path key={i} d="M44 35Q175 9 320 74Q465 5 596 35"
      transform={'translate(0 ' + i*6 + ')'} stroke="#b18b53" strokeWidth="2.4" fill="none"/>)}
    <path d="M17 41Q166 14 320 84Q480 11 623 41L561 222Q436 201 345 246Q322 263 295 246Q211 203 78 222Z"
      fill="url(#wd-binding)" stroke="#562e1e" strokeWidth="5"/>
    <g fill="none" stroke="#c29655" strokeWidth="2.5">
      <path d="M35 54Q161 32 295 88L297 232Q217 189 88 210ZM605 54Q478 32 345 88L343 232Q430 190 552 210Z"/>
      <path d="M302 80L305 247M338 80L335 247"/>
      <path d="M151 174Q226 182 236 121"/>
    </g>
    <g transform="translate(469 136) rotate(-9)" fill="#e6bc71">
      <path d="M0 -49Q5 -4 50 0Q5 5 0 47Q-5 5 -50 0Q-5 -5 0 -49"/>
      <circle r="34" stroke="#dba653" fill="none" strokeWidth="1.7"/>
      <circle cx="-45" cy="-30" r="4"/><circle cx="45" cy="30" r="4"/>
    </g>
    <use href="#wd-leaf" transform="translate(180 173) rotate(-18) scale(.77)"/>
    <use href="#wd-leaf" transform="translate(213 160) rotate(-31) scale(.76)"/>
    <use href="#wd-leaf" transform="translate(232 137) rotate(-49) scale(.6)"/>
    <path d="M370 58L348 65L354 137L366 118L383 131Z" fill="#af4325" stroke="#eb9753" strokeWidth="2"/>
  </svg>;
}

function ReadingScene({paused, started}: {paused: boolean; started: boolean}) {
  const {image, failed, retry} = usePortrait();
  const motion = useSceneMotion();
  const moving = motion === 'live' && !paused;
  return <div className="wd-by-window" data-animate={moving}>
    <div className="wd-drizzle" aria-hidden="true"/>
    <div className="wd-reader">
      <CompanionPortrait image={image} frame={started ? 0 : 2} moving={moving}/>
      {image && <OpenBook/>}
    </div>
    {failed && <button type="button" className="wd-reload" onClick={retry}><RotateCcw/>重新加载人物</button>}
  </div>;
}

function Dial({left, minutes}: {left: number; minutes: Duration}) {
  return <div className="wd-dial">
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <circle cx="120" cy="120" r="116" stroke="#dec7a2" strokeWidth="1.25" fill="none"/>
      {Array.from({length:60}, (_,i) => <path key={i} d={i%5 ? 'M120 16v4' : 'M120 15v10'}
        transform={'rotate(' + i*6 + ' 120 120)'} stroke={i%5 ? '#d6bea2' : '#9e672f'} strokeWidth={i%5 ? 1.6 : 2}/>)}
      <circle cx="120" cy="120" r="116" stroke="currentColor" strokeWidth="5" strokeLinecap="round"
        pathLength="1" fill="none" strokeDasharray="1" strokeDashoffset={1-left/(minutes*60000)}
        transform="rotate(-90 120 120)"/>
    </svg>
    <span role="timer" aria-label="剩余阅读时间">{showTime(left)}</span>
  </div>;
}

type FinishProps = {day: string; minutes: Duration; restart: () => void; leave: () => void};

function ReadingBookmark({day, minutes, restart, leave}: FinishProps) {
  const picture = useRef<HTMLCanvasElement | null>(null);
  const sheet = useRef<HTMLCanvasElement | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [problem, setProblem] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const print = useCallback((canvas: HTMLCanvasElement | null) => {
    picture.current = canvas;
    if (!canvas) return;
    setError('');
    try {
      sheet.current ??= bookmarkPaper(day, minutes);
      const ok = printBookmark(canvas, sheet.current, field.current?.value || '');
      setProblem(ok ? '' : '书签能放四行，请缩短摘句。');
    } catch {
      setProblem('浏览器无法绘制书签。摘句仍可手动复制。');
    }
  }, [day, minutes]);

  function save() {
    const canvas = picture.current;
    if (!canvas) return;
    setError('');
    setPending(true);
    const done = (blob: Blob | null) => {
      if (!canvas.isConnected) return;
      setPending(false);
      if (!blob?.size) {
        setError('图片生成失败，请再试一次。');
        return;
      }
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = '晚灯书签-' + day + '-' + minutes + '分钟.png';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    try { canvas.toBlob(done, 'image/png'); }
    catch { done(null); }
  }

  return <>
    <div className="wd-bookmark-view">
      <canvas width="900" height="1500" ref={print} role="img" aria-label="月下小猫书签预览"/>
    </div>
    <div className="wd-reading-panel">
      <h2 role="status">读完了 {minutes} 分钟</h2>
      <label className="wd-excerpt">摘一句到书签上
        <textarea ref={field} onChange={() => print(picture.current)} readOnly={pending}
          placeholder="也可以留白，打印后手写" spellCheck={false} aria-describedby="wd-excerpt-note"/>
      </label>
      <p id="wd-excerpt-note" role="status" data-problem={!!(problem || error)}>
        {problem || error || '摘句留在本页，关闭后清空。'}
      </p>
      <button type="button" className="wd-read-primary" disabled={!!problem || pending} onClick={save}>
        <Download/>{pending ? '正在生成' : '下载书签'}
      </button>
      <div className="wd-read-links">
        <button type="button" onClick={restart}><RotateCcw/>再读一段</button>
        <button type="button" onClick={leave}><Feather/>回去写</button>
      </div>
    </div>
  </>;
}

export function ReadingRoom({close}: {close: (write: boolean) => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [clock, setClock] = useState(() => newReading(15));
  const {rain, toggleRain, stopRain, soundError} = useRain();
  const {phase, minutes, left} = clock;
  const until = clock.phase === 'running' ? clock.until : null;

  useEffect(() => {
    const box = dialog.current!;
    if (!box.open) box.showModal();
    box.querySelector<HTMLElement>('.wd-read-primary')?.focus({preventScroll:true});
  }, [phase]);

  useEffect(() => {
    if (!until) return;
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      const remaining = until! - now;
      setClock(state => advance(state, 'refresh', now));
      if (remaining <= 0) stopRain();
      else timer = window.setTimeout(sync, remaining % 1000 || 1000);
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [until, stopRain]);

  function toggle() {
    if (phase === 'running') stopRain();
    const now = Date.now();
    setClock(state => advance(state, 'toggle', now));
  }
  function leave() {
    dialog.current?.close('write');
  }
  const reset = () => setClock(newReading(minutes));

  return <dialog ref={dialog} className="wd-reading-room" aria-label="雨夜伴读" data-phase={phase}
    onClose={e => close(e.currentTarget.returnValue === 'write')}>
    <div className="wd-reading-spread">
      <button type="button" className="wd-read-close" aria-label="关闭伴读" onClick={() => dialog.current?.close()}><X/></button>
      {clock.phase === 'finished' ?
        <ReadingBookmark minutes={minutes} day={localDay(new Date(clock.end))} restart={reset} leave={leave}/> :
        <>
          <ReadingScene paused={phase==='paused'} started={phase!=='ready'}/>
          <div className="wd-reading-panel">
            <h2>{phase === 'paused' ? '已暂停' : '雨夜伴读'}</h2>
            <Dial left={left} minutes={minutes}/>
            {phase === 'ready' ? <div className="wd-read-times" role="group" aria-label="选择时长">
              {([5,15,25] as const).map(value => <button type="button" key={value} aria-pressed={minutes === value}
                onClick={() => setClock(newReading(value))}>{value} 分钟</button>)}
            </div> : <div className="wd-read-links">
              {phase === 'paused' ? <button type="button" onClick={reset}><RotateCcw/>重新选时长</button> :
                <button type="button" onClick={toggleRain} aria-pressed={rain}>
                  {rain ? <Volume2/> : <VolumeX/>}{rain ? '关雨声' : '开雨声'}
                </button>}
            </div>}
            <button type="button" className="wd-read-primary" onClick={toggle}>
              {phase==='running' ? <Pause/> : phase==='ready' ? <BookOpen/> : <Play/>}
              {phase==='running' ? '暂停' : phase==='ready' ? '开始伴读' : '继续伴读'}
            </button>
            <p role="status" data-problem={!!soundError}>{soundError || (phase==='paused' ?
              '关闭房间会结束本次伴读。' : phase==='ready' ? '读完可以带走一枚摘句书签。' : '切到别处继续计时，雨声会停。')}</p>
          </div>
        </>}
    </div>
  </dialog>;
}
