'use client';

import {useEffect, useRef, useState} from 'react';
import {BookOpen, Coffee, Feather, LampDesk, Pause, Play, RotateCcw, Volume2, VolumeX, X} from 'lucide-react';
import {paintWindow} from './moon-window';
import {secondsLeft} from './night-note';
import {useRain} from './rain';
import {ReadingRoom} from './reading-room';

type View = {date: string; mood: string};

// Redraw only for scenery changes and resizes. Lights are independent of the bitmap.
function WindowView({date, mood, rain = false}: View & {rain?: boolean}) {
  const image = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = image.current!;
    const c = canvas.getContext('2d');
    if (!c) return;
    let painted = '';
    function paint() {
      const {clientWidth: w, clientHeight: h} = canvas;
      if (!w || !h || document.hidden) return;
      const dpr = Math.min(2, 1500/Math.max(w,h), window.devicePixelRatio || 1);
      const width = Math.round(w*dpr), height = Math.round(h*dpr);
      const size = width + ':' + height;
      if (size === painted) return;
      canvas.width = width;
      canvas.height = height;
      paintWindow(c!, date, mood, rain);
      painted = size;
    }
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', paint);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', paint);
    };
  }, [date, mood, rain]);
  return <canvas className="wd-panorama" ref={image} aria-hidden="true"/>;
}

function QuietMinute({date, mood, close}: View & {close: (write: boolean) => void}) {
  const box = useRef<HTMLDialogElement>(null);
  const remaining = useRef(60000);
  const [running, setRunning] = useState(true);
  const [seconds, setSeconds] = useState(60);
  const {rain, toggleRain, stopRain, soundError} = useRain();

  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
  }, []);

  useEffect(() => {
    if (!running) return;
    const end = performance.now() + remaining.current;
    const pause = () => {
      stopRain();
      setRunning(false);
    };
    const onVisibility = () => { if (document.hidden) pause(); };
    const timer = window.setInterval(() => {
      const next = secondsLeft(end - performance.now());
      setSeconds(next);
      if (!next) pause();
    }, 200);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', pause);
    return () => {
      remaining.current = Math.max(0, end - performance.now());
      window.clearInterval(timer);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running, stopRain]);

  function toggleClock() {
    if (running) stopRain();
    if (seconds === 0) {
      remaining.current = 60000;
      setSeconds(60);
    }
    setRunning(!running);
  }
  const hint = !seconds ? '这一分钟，留给了自己。' : !running ? '小憩已暂停' :
    seconds > 40 ? '松一松肩膀，让手也歇一会儿。' :
    seconds > 20 ? '看看月光落在水面上的样子。' : '想写几句，或是再坐一会儿？';

  return <dialog ref={box} className="wd-rest" aria-label="湖边小憩" onClose={() => close(false)}>
    <div className="wd-rest-view" data-running={running} data-rain={rain}>
      <WindowView date={date} mood={mood} rain={rain}/>
      <button type="button" className="wd-rest-close" aria-label="关闭小憩" onClick={() => box.current?.close()}><X/></button>
      <div className="wd-rest-time">
        <span role="timer">{seconds === 60 ? '1:00' : '0:' + String(seconds).padStart(2, '0')}</span>
        <progress aria-label="小憩进度" max={60} value={60-seconds}/>
      </div>
    </div>
    <div className="wd-rest-actions">
      <p role="status">{soundError || hint}</p>
      <div>
        <button type="button" onClick={toggleClock}>
          {!seconds ? <RotateCcw/> : running ? <Pause/> : <Play/>}
          {!seconds ? '再歇一分钟' : running ? '暂停' : '继续'}
        </button>
        {seconds > 0 && <button type="button" onClick={toggleRain} disabled={!running} aria-pressed={rain}>
          {rain ? <Volume2/> : <VolumeX/>}{rain ? '关雨声' : '开雨声'}
        </button>}
        <button type="button" onClick={() => close(true)}><Feather/>回去写</button>
      </div>
    </div>
  </dialog>;
}

type SeatProps = View & {
  lit: boolean;
  toggleLight: () => void;
  lights: number;
  write: () => void;
  children: React.ReactNode;
};

export function WindowSeat({date, mood, lit, toggleLight, lights, write, children}: SeatProps) {
  const [room, setRoom] = useState<'rest' | 'read' | null>(null);
  const reading = useRef<HTMLButtonElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  function back(resume: boolean) {
    const opener = room === 'read' ? reading : start;
    setRoom(null);
    requestAnimationFrame(() => {
      if (resume) write();
      else opener.current?.focus({preventScroll:true});
    });
  }

  return <div className="wd-picture">
    <WindowView date={date} mood={mood}/>
    <div className="wd-floating" aria-hidden="true">
      {Array.from({length: lights}, (_, i) => <i key={i}/>)}
    </div>
    <button type="button" className="wd-read-entry" aria-haspopup="dialog" ref={reading} onClick={() => setRoom('read')}>
      <BookOpen size={18}/>伴读
    </button>
    <button type="button" className="wd-lamp" aria-pressed={lit} onClick={toggleLight}>
      <LampDesk size={18}/><span>{lit ? '调暗灯光' : '调亮灯光'}</span>
    </button>
    <div className="wd-sill">
      <button type="button" className="wd-breathe" aria-haspopup="dialog" ref={start} onClick={() => setRoom('rest')}>
        <Coffee size={19}/>歇一分钟
      </button>
      {children}
    </div>
    {room==='rest' && <QuietMinute date={date} mood={mood} close={back}/>}
    {room==='read' && <ReadingRoom close={back}/>}
  </div>;
}
