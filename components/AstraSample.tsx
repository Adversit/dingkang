import {useEffect, useRef, useState} from 'react';
import {Pause, Play, RotateCw} from 'lucide-react';
import type {Book} from '@/lib/astra/launch';
import {compose,openEdition,type Paint} from '@/lib/astra/launch-art';
import css from './AstraLaunch.module.css';

type Props = {book: Book; pick:number; chapter:number; motion:boolean; subtitle?:string};

export default function AstraSample({book,pick,chapter,motion,subtitle}:Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef({pose:'',t:0,x:0,y:0});
  const [paint,setPaint] = useState<Paint | null>(null);
  const [failed,setFailure] = useState(false);
  const [attempt,reload] = useState(0);
  const [paused,setPause] = useState(!motion);
  const shot = subtitle ? pick : undefined;

  useEffect(() => {
    let disposed = false;
    void openEdition(book.id).then(draw => {
      if (!disposed) setPaint(() => draw);
    }).catch(() => {
      if (!disposed) setFailure(true);
    });
    return () => {disposed = true;};
  },[book.id,attempt]);

  useEffect(() => {
    const target = canvas.current;
    if (!paint || !target) return;
    const ctx = target.getContext('2d',{alpha:false});
    if (!ctx) return;
    const pose = [shot,chapter].join('-');
    if (clock.current.pose !== pose) clock.current = {pose,t:shot ? 2.6*shot : 0,x:0,y:0};
    const camera = clock.current;
    let px = 0, py = 0;
    let frame = 0, last = 0, visible = false;
    const draw = () => {
      if (!visible || document.hidden) return;
      compose(paint,ctx,book,{t:camera.t,x:camera.x,y:camera.y,chapter},shot);
    };
    const resize = () => {
      const scale = Math.min(2,devicePixelRatio);
      target.width = Math.round(target.clientWidth*scale);
      target.height = Math.round(target.clientHeight*scale);
      draw();
    };
    const tick = (now:number) => {
      if (now - last > 32) {
        if (last) camera.t += Math.min(.09,(now-last)*.001);
        last = now;
        camera.x += (px-camera.x)*.12;
        camera.y += (py-camera.y)*.12;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden) {
        if (paused) draw();
        else frame = requestAnimationFrame(tick);
      }
    };
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const move = (event:PointerEvent) => {
      const box = target.getBoundingClientRect();
      px = (event.clientX - box.left)/box.width*2-1;
      py = (event.clientY - box.top)/box.height*2-1;
    };
    const reset = () => {px = py = 0;};
    const layout = new ResizeObserver(resize);
    layout.observe(target);
    sight.observe(target);
    resize();
    target.addEventListener('pointermove',move);
    target.addEventListener('pointerleave',reset);
    document.addEventListener('visibilitychange',sync);
    return () => {
      cancelAnimationFrame(frame);
      layout.disconnect();
      sight.disconnect();
      target.removeEventListener('pointermove',move);
      target.removeEventListener('pointerleave',reset);
      document.removeEventListener('visibilitychange',sync);
    };
  },[paint,shot,book,chapter,paused]);

  return <div className={css.canvas} data-film={!!subtitle}>
    {failed ? <div role="alert">
      <p>插图未能载入，仍可打开作品。</p>
      <button type="button" onClick={() => {setFailure(false); reload(n => n+1);}}>
        <RotateCw size={17}/>重新载入插图
      </button>
    </div> : !paint ? <span role="status">正在装帧…</span> : <>
      <canvas ref={canvas} aria-label={book.title+(subtitle?'分镜':'插画')} role="img"/>
      <strong data-long={!!subtitle && subtitle.length>24}>{subtitle ?? book.title}</strong>
      <button type="button" aria-label={paused?'播放插画':'暂停插画'} onClick={() => setPause(!paused)}>
        {paused ? <Play size={17} fill="currentColor"/> : <Pause size={17} fill="currentColor"/>}
      </button>
    </>}
  </div>;
}
