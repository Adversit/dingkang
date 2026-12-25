'use client';

import {focusStudioTitle} from './StudioFocus';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ArrowLeft, Download, MailOpen, Maximize, Minimize, Music2, Pause, Play, RotateCcw, Share2, Square, Volume2, VolumeX, X} from 'lucide-react';
import type {buildBloomScene} from '@/lib/hub/bloom-scene';
import {
  addLight, lightPath, paintInvitation, palettes, phrase, pitch, pitches, posterFrame, printSize, projectLights, scoreStars,
  type BloomDraft, type BloomPoint,
} from '@/lib/hub/bloom-product';
import styles from './BloomStudio.module.css';

type Props = {motion: boolean; onBack(): void; onShare(): void};
const clamp = (n: number) => Math.min(1, Math.max(-1, n));
const steps: Record<string, [number, number]> = {
  ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, .09], ArrowDown: [0, -.09],
  ' ': [0, 0], Enter: [0, 0],
};

function chime(ctx: AudioContext, x: number, root: number, at=ctx.currentTime, onEnd?:()=>void) {
  for (const [ratio, amplitude] of [[1, .065], [2, .019 + x * .013], [3, .012 - x * .009]]) {
    const tone = ctx.createOscillator(), gain = ctx.createGain();
    tone.frequency.value = root * ratio;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(amplitude, at + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, at + 1.45 / ratio);
    tone.connect(gain).connect(ctx.destination);
    if (ratio===1 && onEnd) tone.onended=onEnd;
    tone.start(at);
    tone.stop(at + 1.5 / ratio);
  }
}

type Print = {art:HTMLCanvasElement; points:BloomPoint[]; notes:number[]; poster:boolean};
type EditorProps = {
  print:Print;
  draft:BloomDraft;
  motion:boolean;
  onChange:(draft:BloomDraft)=>void;
  onClose:()=>void;
};

function Invitation({print, draft, motion, onChange, onClose}: EditorProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const tune=useRef<AudioContext|null>(null);
  const [playing,setPlaying]=useState(false);
  const [encoding,setEncoding]=useState(false);
  const [message,setMessage]=useState('');
  const [image,setImage]=useState('');

  function silence() {
    void tune.current?.close();
    tune.current=null;
    setPlaying(false);
  }
  function listen() {
    if (tune.current) return silence();
    setMessage('');
    try {
      const ctx=new AudioContext();
      tune.current=ctx;
      setPlaying(true);
      const end=()=>{if (tune.current===ctx) silence();};
      void ctx.resume().then(()=>{
        if (tune.current!==ctx) return;
        const at=ctx.currentTime+.025;
        print.notes.forEach((note,i)=>{
          chime(ctx,Math.sin(i),pitches[note],at+i*.375,i===7?end:undefined);
        });
      }).catch(()=>{
        if (tune.current===ctx) {
          silence();
          setMessage('无法播放声音，可继续下载。');
        }
      });
    } catch {
      silence();
      setMessage('无法播放声音，可继续下载。');
    }
  }

  useEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    function hidden(){if (document.hidden) silence();}
    document.addEventListener('visibilitychange',hidden);
    return ()=>{
      document.removeEventListener('visibilitychange',hidden);
      void tune.current?.close();
      tune.current=null;
      panel.close();
    };
  },[]);
  useEffect(()=>()=>{if (image) URL.revokeObjectURL(image);},[image]);
  useLayoutEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!;
    paintInvitation(ctx,print.art,print.points,print.notes,draft);
  },[print,draft]);

  function edit(patch:Partial<BloomDraft>) {
    setMessage('');
    setImage('');
    onChange({...draft,...patch});
  }
  function save() {
    const sheet=canvas.current!;
    setEncoding(true);
    setMessage('');
    sheet.toBlob(blob=>{
      if (!sheet.isConnected) return;
      setEncoding(false);
      if (!blob) {
        setMessage('PNG 生成失败，请重新下载。');
        return;
      }
      const href=URL.createObjectURL(blob);
      setImage(href);
      const download=document.createElement('a');
      download.download='光蝶星云.png';
      download.href=href;
      download.click();
    },'image/png');
  }

  return <dialog ref={dialog} className={styles.editor} aria-label="光绘请柬"
    onCancel={event=>{event.preventDefault();onClose();}}>
    <div className={styles.layout}>
      <header className={styles.heading}>
        <h2>光绘请柬</h2>
        <label className={styles.artOnly}>
          <input type="checkbox" checked={draft.artOnly} disabled={encoding}
            onChange={e=>edit({artOnly:e.target.checked})}/>无字版
        </label>
        <button type="button" aria-label="返回光蝶" onClick={onClose}><X size={22}/></button>
      </header>
      <div className={styles.print}>
        <canvas ref={canvas} {...printSize} role="img"
          aria-label={draft.artOnly?'无字光绘预览':'光绘预览 '+[draft.title,draft.time,draft.venue].join(' ')}/>
        {playing&&motion&&scoreStars(print.notes).map(({x,y},i)=>
          <span key={x} aria-hidden="true" style={{
            left:x/printSize.width*100+'%',top:y/printSize.height*100+'%',animationDelay:25+i*375+'ms',
          }}/>)}
      </div>
      <fieldset className={styles.inputs} disabled={encoding}>
        <label>标题<input disabled={draft.artOnly} value={draft.title} maxLength={24} autoComplete="off" placeholder="例如 星光音乐会"
          onFocus={e=>e.currentTarget.select()} onChange={e=>edit({title:e.target.value})}/></label>
        <label>时间<input disabled={draft.artOnly} value={draft.time} maxLength={28} autoComplete="off" placeholder="例如 6 月 21 日 19:30"
          onChange={e=>edit({time:e.target.value})}/></label>
        <label>地点<input disabled={draft.artOnly} value={draft.venue} maxLength={32} autoComplete="off" placeholder="例如 湖畔音乐厅"
          onChange={e=>edit({venue:e.target.value})}/></label>
        <div className={styles.colors} role="group" aria-label="请柬配色">
          {palettes.map((item,i)=><button type="button" key={item.name} onClick={()=>edit({palette:i})}
            aria-pressed={draft.palette===i}>
            <span style={{background:'linear-gradient(130deg,'+item.sky+','+item.glow+')'}}/>
            {item.name}
          </button>)}
        </div>
      </fieldset>
      <div className={styles.export}>
        <p role="status">{message||(playing?'试听八拍旋律，PNG 保存静态画面':image?<a href={image} target="_blank" rel="noreferrer">PNG 已生成，打开图片</a>
          :print.poster?'静态底图 · 本机生成 1440 × 1920':'仅本机处理 · 1440 × 1920')}</p>
        <div>
          <button type="button" onClick={listen} aria-pressed={playing}>
            {playing?<Square size={16} fill="currentColor"/>:<Music2 size={18}/>}{playing?'停止试听':'试听光轨'}
          </button>
          <button type="button" className={styles.primary} onClick={save} disabled={encoding}>
            <Download size={18}/>{encoding?'生成中…':'下载 PNG'}
          </button>
        </div>
      </div>
    </div>
  </dialog>;
}

export default function BloomStudio({motion, onBack, onShare}: Props) {
  const root = useRef<HTMLElement>(null), mount = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof buildBloomScene> | null>(null);
  const trail = useRef<SVGPathElement>(null);
  const points = useRef<BloomPoint[]>([]);
  const [print,setPrint]=useState<Print|null>(null);
  const [preparing,setPreparing]=useState(false);
  const [captureError,setCaptureError]=useState('');
  const [draft,setDraft]=useState<BloomDraft>({title:'光蝶之夜',time:'',venue:'',palette:0,artOnly:false});
  const editing=preparing||!!print;
  const point = useRef({x: 0, y: 0, held: false, strength: 0, pointer: -1});
  const seconds = useRef(0), lastNote = useRef(-1);
  const audio = useRef<AudioContext | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'poster'>('loading');
  const [sound, setSound] = useState<'off' | 'on' | 'error'>('off');
  const [expanded, setExpanded] = useState(false);
  const [manual, setManual] = useState<{preference: boolean; play: boolean}>();
  const playing = manual?.preference === motion ? manual.play : motion;
  const ready = status === 'ready';
  const drawable = status !== 'loading';

  function draw() {
    const {x, y, strength} = point.current;
    scene.current?.render(seconds.current, x, y, strength);
  }
  function release() {
    const p = point.current;
    p.held = false;
    p.pointer = -1;
    mount.current?.removeAttribute('data-held');
  }
  function reset() {
    release();
    points.current=[];
    trail.current?.removeAttribute('d');
    seconds.current = 0;
    point.current.x = point.current.y = point.current.strength = 0;
    mount.current?.style.removeProperty('--x');
    mount.current?.style.removeProperty('--y');
    draw();
  }

  async function compose() {
    setPreparing(true);
    setCaptureError('');
    release();
    const {x,y}=point.current;
    const samples=points.current.slice();
    const {clientWidth,clientHeight}=mount.current!;
    const projected=projectLights(samples,clientWidth,clientHeight);
    try {
      const art=Object.assign(document.createElement('canvas'),printSize);
      const ctx=art.getContext('2d');
      if (!ctx) throw Error('Canvas unavailable');
      const poster=!scene.current?.capture(ctx,seconds.current,x,y);
      if (poster) await posterFrame(ctx);
      if (root.current) setPrint({art,points:projected,notes:phrase(samples),poster});
    } catch {
      if (root.current) setCaptureError('请柬画面未能载入，点「做请柬」重试。');
    } finally {
      if (root.current) setPreparing(false);
    }
  }

  useEffect(() => {
    const host = root.current!, surface = mount.current!;
    const header = host.closest('.hub-shell')?.querySelector('.hub-topbar');
    let disposed = false;
    let layoutFrame=0;
    function layout() {
      layoutFrame=0;
      if (header) host.style.setProperty('--nav-height',header.getBoundingClientRect().height+'px');
      if (document.hidden) return;
      scene.current?.resize();
      draw();
    }
    layout();
    // The kinetic theme also observes its parent. Resize outside the observation pass.
    const resize = new ResizeObserver(() => {
      if (!layoutFrame) layoutFrame=requestAnimationFrame(layout);
    });
    if (header) resize.observe(header);
    resize.observe(surface);
    function fallback() {
      if (disposed) return;
      scene.current?.dispose();
      scene.current = null;
      void audio.current?.close();
      audio.current = null;
      setSound('off');
      setStatus('poster');
    }
    function fullscreenChanged() {
      setExpanded(document.fullscreenElement === host);
    }
    function exit(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.fullscreenElement && !host.querySelector('dialog[open]')) setExpanded(false);
    }
    document.addEventListener('fullscreenchange', fullscreenChanged);
    document.addEventListener('keydown', exit);
    surface.addEventListener('webglcontextlost', fallback, true);
    void import('@/lib/hub/bloom-scene').then(({buildBloomScene}) => {
      if (disposed) return;
      scene.current = buildBloomScene(surface);
      if (!document.hidden) draw();
      setStatus('ready');
    }).catch(fallback);
    return () => {
      disposed = true;
      resize.disconnect();
      cancelAnimationFrame(layoutFrame);
      document.removeEventListener('fullscreenchange', fullscreenChanged);
      document.removeEventListener('keydown', exit);
      surface.removeEventListener('webglcontextlost', fallback, true);
      scene.current?.dispose();
      scene.current = null;
      void audio.current?.close();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || editing) return;
    let frame = 0, previous = 0;
    function animate(now: number) {
      const delta = previous ? Math.min((now - previous) / 1000, .05) : 0;
      previous = now;
      seconds.current += delta;
      const p = point.current;
      p.strength = p.held ? Math.min(1, p.strength + delta * 2.5) : Math.max(0, p.strength - delta * 1.25);
      draw();
      frame = requestAnimationFrame(animate);
    }
    function stop() {
      cancelAnimationFrame(frame);
      previous = 0;
      release();
      point.current.strength = 0;
      lastNote.current = -1;
      if (audio.current?.state === 'running') void audio.current.suspend();
    }
    function sync() {
      if (document.hidden) return stop();
      cancelAnimationFrame(frame);
      scene.current?.resize();
      draw();
      if (playing) frame = requestAnimationFrame(animate);
    }
    sync();
    window.addEventListener('blur', stop);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [playing, ready, editing]);

  function soundUnavailable() {
    void audio.current?.close();
    audio.current = null;
    setSound('error');
  }
  function toggleSound() {
    if (audio.current) {
      void audio.current.close();
      audio.current = null;
      setSound('off');
      return;
    }
    try {
      const ctx = audio.current = new AudioContext();
      lastNote.current = -1;
      setSound('on');
      void ctx.resume().then(() => {
        if (audio.current === ctx && !document.hidden) chime(ctx, 0, pitches[5]);
      }).catch(() => { if (audio.current === ctx) soundUnavailable(); });
    } catch { soundUnavailable(); }
  }
  function scatter(x: number, y: number) {
    const p = point.current, surface = mount.current!;
    const start = !p.held;
    p.x = clamp(x);
    p.y = clamp(y);
    addLight(points.current,p.x,p.y,start&&p.pointer!==-1);
    trail.current?.setAttribute('d',lightPath(points.current));
    p.held = true;
    p.strength = playing ? Math.max(.18, p.strength) : 1;
    surface.setAttribute('data-held', '');
    surface.style.setProperty('--x', (p.x + 1) * 50 + '%');
    surface.style.setProperty('--y', (1 - p.y) * 50 + '%');
    if (start || !playing) draw();
    const ctx = audio.current;
    if (!ctx || document.hidden || ctx.currentTime - lastNote.current < .14) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {
      if (audio.current === ctx) soundUnavailable();
    });
    lastNote.current = ctx.currentTime;
    chime(ctx,p.x,pitches[pitch(p)]);
  }
  function move(clientX: number, clientY: number) {
    const bounds = mount.current!.getBoundingClientRect();
    scatter(2 * (clientX - bounds.left) / bounds.width - 1, 1 - 2 * (clientY - bounds.top) / bounds.height);
  }
  function lift(pointerId?: number) {
    if (pointerId !== undefined && point.current.pointer !== pointerId) return;
    release();
    if (!playing) {
      point.current.strength = 0;
      draw();
    }
  }
  function toggleFullscreen() {
    if (document.fullscreenElement === root.current) void document.exitFullscreen();
    else if (expanded) setExpanded(false);
    else if (document.fullscreenEnabled) void root.current!.requestFullscreen().catch(() => setExpanded(true));
    else setExpanded(true);
  }

  return <section ref={root} className={styles.studio} aria-label="光蝶星云" data-expanded={expanded}>
    <div ref={mount} className={styles.canvas} data-state={status} role={drawable ? 'button' : 'img'}
      tabIndex={drawable ? 0 : undefined} aria-label={ready ? '拨开星尘，方向键移动，按住空格或回车散开，松开重聚'
        : drawable ? '在静态光蝶上画光轨，方向键移动' : '光丝交织成一只蝴蝶'}
      onPointerDown={e => {
        if (!drawable || !e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        point.current.pointer = e.pointerId;
        move(e.clientX, e.clientY);
      }}
      onPointerMove={e => { if (point.current.pointer === e.pointerId) move(e.clientX, e.clientY); }}
      onLostPointerCapture={e => lift(e.pointerId)} onPointerCancel={e => lift(e.pointerId)}
      onPointerUp={e => lift(e.pointerId)} onBlur={() => lift()}
      onKeyDown={e => {
        if (!drawable || !Object.hasOwn(steps, e.key)) return;
        e.preventDefault();
        const [dx, dy] = steps[e.key];
        scatter(point.current.x + dx, point.current.y + dy);
      }}
      onKeyUp={e => { if (Object.hasOwn(steps, e.key)) lift(); }}/>
    <svg className={styles.trail} aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">
      <path ref={trail} vectorEffect="non-scaling-stroke"/>
    </svg>
    <header className={styles.top}>
      <button type="button" onClick={onBack}><ArrowLeft size={20}/>返回</button>
      <h1 tabIndex={-1} ref={focusStudioTitle}>光蝶星云</h1>
      <button type="button" onClick={onShare} title="只分享光蝶体验入口"><Share2 size={18}/>分享</button>
    </header>
    <div className={styles.bottom}>
      <p role="status">{captureError||(status === 'loading' ? '正在点亮星尘…' : status === 'poster' ? '静态底图，可画光轨做请柬。'
        : sound === 'error' ? '声音暂不可用，可继续拨动星尘。'
        : <>拖动画光轨，松手成蝶<span className={styles.keyboard}>。也可用方向键和空格</span></>)}</p>
      <div className={styles.controls}>
        {ready && <>
          <button type="button" className={styles.play} aria-label={playing?'暂停':'播放'} onClick={() => setManual({preference: motion, play: !playing})}>
            {playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}<span>{playing ? '暂停' : '播放'}</span>
          </button>
          <button type="button" aria-label="重聚" title="重聚并清除光轨" onClick={reset}><RotateCcw size={18}/><span>重聚</span></button>
          <button type="button" aria-label="音效" aria-pressed={sound === 'on'} title={sound === 'on' ? '关闭音效' : '开启音效'} onClick={toggleSound}>
            {sound === 'on' ? <Volume2 size={20}/> : <VolumeX size={20}/>}<span>音效</span>
          </button>
        </>}
        {status==='poster'&&<button type="button" aria-label="清除光轨" onClick={reset}><RotateCcw size={18}/><span>清除光轨</span></button>}
        <button type="button" aria-label={expanded ? '退出全屏' : '全屏'} onClick={toggleFullscreen}>
          {expanded ? <Minimize size={20}/> : <Maximize size={20}/>}<span>{expanded ? '退出全屏' : '全屏'}</span>
        </button>
        <button type="button" className={styles.primary} disabled={!drawable||preparing} onClick={compose}>
          <MailOpen size={18}/>{preparing?'取景中':'做请柬'}
        </button>
      </div>
    </div>
    {print&&<Invitation print={print} draft={draft} motion={motion} onChange={setDraft} onClose={()=>setPrint(null)}/>}
  </section>;
}
