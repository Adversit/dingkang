'use client';

import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Maximize, Minimize, Pause, Play, RotateCcw, Share2, Volume2, VolumeX} from 'lucide-react';
import type {buildBloomScene} from '@/lib/hub/bloom-scene';
import styles from './BloomStudio.module.css';

type Props = {motion: boolean; onBack(): void; onShare(): void};
const notes = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26, 784, 880];
const clamp = (n: number) => Math.min(1, Math.max(-1, n));
const steps: Record<string, [number, number]> = {
  ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, .09], ArrowDown: [0, -.09],
  ' ': [0, 0], Enter: [0, 0],
};

function chime(ctx: AudioContext, x: number, y: number) {
  const root = notes[Math.round((y + 1) * .5 * (notes.length - 1))];
  const at = ctx.currentTime;
  for (const [ratio, amplitude] of [[1, .065], [2, .019 + x * .013], [3, .012 - x * .009]]) {
    const tone = ctx.createOscillator(), gain = ctx.createGain();
    tone.frequency.value = root * ratio;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(amplitude, at + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, at + 1.45 / ratio);
    tone.connect(gain).connect(ctx.destination);
    tone.start(at);
    tone.stop(at + 1.5 / ratio);
  }
}

export default function BloomStudio({motion, onBack, onShare}: Props) {
  const root = useRef<HTMLElement>(null), mount = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof buildBloomScene> | null>(null);
  const point = useRef({x: 0, y: 0, held: false, strength: 0, pointer: -1});
  const seconds = useRef(0), lastNote = useRef(-1);
  const audio = useRef<AudioContext | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'poster'>('loading');
  const [sound, setSound] = useState<'off' | 'on' | 'error'>('off');
  const [expanded, setExpanded] = useState(false);
  const [manual, setManual] = useState<{preference: boolean; play: boolean}>();
  const playing = manual?.preference === motion ? manual.play : motion;
  const ready = status === 'ready';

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
    seconds.current = 0;
    point.current.x = point.current.y = point.current.strength = 0;
    mount.current?.style.removeProperty('--x');
    mount.current?.style.removeProperty('--y');
    draw();
  }

  useEffect(() => {
    const host = root.current!, surface = mount.current!;
    const header = host.closest('.hub-shell')?.querySelector('.hub-topbar');
    let disposed = false;
    const resize = new ResizeObserver(() => {
      if (header) host.style.setProperty('--nav-height', header.clientHeight + 'px');
      if (document.hidden) return;
      scene.current?.resize();
      draw();
    });
    if (header) resize.observe(header);
    resize.observe(surface);
    function fallback() {
      if (disposed) return;
      scene.current?.dispose();
      scene.current = null;
      void audio.current?.close();
      audio.current = null;
      setStatus('poster');
    }
    function fullscreenChanged() {
      setExpanded(document.fullscreenElement === host);
    }
    function exit(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.fullscreenElement) setExpanded(false);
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
    if (!ready) return;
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
  }, [playing, ready]);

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
        if (audio.current === ctx && !document.hidden) chime(ctx, 0, 0);
      }).catch(() => { if (audio.current === ctx) soundUnavailable(); });
    } catch { soundUnavailable(); }
  }
  function scatter(x: number, y: number) {
    const p = point.current, surface = mount.current!;
    const start = !p.held;
    p.x = clamp(x);
    p.y = clamp(y);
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
    chime(ctx, p.x, p.y);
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
    <div ref={mount} className={styles.canvas} data-state={status} role={ready ? 'button' : 'img'}
      tabIndex={ready ? 0 : undefined} aria-label={ready ? '拨开星尘，方向键移动，按住空格或回车散开，松开重聚' : '光丝交织成一只蝴蝶'}
      onPointerDown={e => {
        if (!ready || !e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        point.current.pointer = e.pointerId;
        move(e.clientX, e.clientY);
      }}
      onPointerMove={e => { if (point.current.pointer === e.pointerId) move(e.clientX, e.clientY); }}
      onLostPointerCapture={e => lift(e.pointerId)} onPointerCancel={e => lift(e.pointerId)}
      onPointerUp={e => lift(e.pointerId)} onBlur={() => lift()}
      onKeyDown={e => {
        if (!ready || !Object.hasOwn(steps, e.key)) return;
        e.preventDefault();
        const [dx, dy] = steps[e.key];
        scatter(point.current.x + dx, point.current.y + dy);
      }}
      onKeyUp={e => { if (Object.hasOwn(steps, e.key)) lift(); }}/>
    <header className={styles.top}>
      <button type="button" onClick={onBack}><ArrowLeft size={20}/>返回</button>
      <h1>光蝶星云</h1>
      <button type="button" onClick={onShare}><Share2 size={18}/>分享</button>
    </header>
    <div className={styles.bottom}>
      <p role="status">{status === 'loading' ? '正在点亮星尘…' : status === 'poster' ? '实时画面暂不可用，当前为静态作品。'
        : sound === 'error' ? '声音暂不可用，可继续拨动星尘。'
        : <>按住拖动，松开让星尘重聚<span className={styles.keyboard}>。也可用方向键和空格</span></>}</p>
      <div className={styles.controls}>
        {ready && <>
          <button type="button" className={styles.play} onClick={() => setManual({preference: motion, play: !playing})}>
            {playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}{playing ? '暂停' : '播放'}
          </button>
          <button type="button" onClick={reset}><RotateCcw size={18}/>重聚</button>
          <button type="button" aria-label="音效" aria-pressed={sound === 'on'} title={sound === 'on' ? '关闭音效' : '开启音效'} onClick={toggleSound}>
            {sound === 'on' ? <Volume2 size={20}/> : <VolumeX size={20}/>}<span>音效</span>
          </button>
        </>}
        <button type="button" aria-label={expanded ? '退出全屏' : '全屏'} onClick={toggleFullscreen}>
          {expanded ? <Minimize size={20}/> : <Maximize size={20}/>}<span>{expanded ? '退出全屏' : '全屏'}</span>
        </button>
      </div>
    </div>
  </section>;
}
