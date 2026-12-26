import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject} from 'react';
import {Maximize2, Minimize2, MonitorDown, RefreshCw} from 'lucide-react';
import {films, type Action, type Instrument} from '@/lib/astra/instrument';
import {animateLens, illuminate, indigoTexture, type FilmTexture} from '@/lib/astra/optics';
import styles from './AstraStudio.module.css';

type Props = {
  canvas: RefObject<HTMLCanvasElement | null>;
  state: Instrument;
  photo?: FilmTexture;
  motion: boolean;
  hidden: boolean;
  recording: boolean;
  expanded: boolean;
  showing: boolean;
  onExpand(): void;
  onKiosk(texture: FilmTexture): void;
  onAction(action: Action): void;
};

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14],
};

export default function AstraLens({canvas, state, photo, motion, hidden, recording, expanded, showing, onExpand, onKiosk, onAction}: Props) {
  const {lens, strike, source, indigo} = state;
  const [images, setImages] = useState<Record<number, FilmTexture | null>>({});
  const {film} = lens;
  const texture = source === 'photo' ? photo : source === 'indigo' ? images[3] : images[film];
  const position = useRef({x: lens.x, y: lens.y});
  const first = useRef(true);

  useEffect(() => {
    if (texture !== undefined || source === 'photo') return;
    if (source === 'indigo' && indigo) {
      const frame = requestAnimationFrame(() => {
        const art = indigoTexture(indigo);
        setImages(cache => ({...cache, 3: art}));
      });
      return () => cancelAnimationFrame(frame);
    }
    const image = new Image();
    let disposed = false;
    image.src = '/assets/astra/' + films[film].image;
    image.decode().then(() => {
      if (disposed) return;
      const art = illuminate(image, film);
      setImages(cache => ({...cache, [film]: art}));
    }).catch(() => {
      if (!disposed) setImages(cache => ({...cache, [film]: null}));
    });
    return () => { disposed = true; };
  }, [film, texture, source, indigo]);

  useLayoutEffect(() => {
    if (source !== 'photo') return;
    const surface = canvas.current!;
    return () => {
      const ctx = surface.getContext('2d')!;
      ctx.resetTransform();
      ctx.clearRect(0, 0, surface.width, surface.height);
    };
  }, [canvas, source, photo]);

  useLayoutEffect(() => {
    if (!texture || hidden) return;
    const ctx = canvas.current!.getContext('2d')!;
    const opening = first.current && motion && !strike && !new URLSearchParams(location.search).has('lens');
    first.current = false;
    return animateLens(ctx, texture, state, position, motion, opening);
  }, [canvas, state, strike, texture, hidden, motion]);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    onAction({
      type: 'point', press: event.type === 'pointerdown',
      x: (event.clientX - rect.left) * 100 / rect.width,
      y: (event.clientY - rect.top) * 100 / rect.height,
    });
  }

  return <div className={styles.projection} inert={recording}>
    <div className={styles.halo}/>
    {!expanded && texture && <div className={styles.dial} aria-hidden="true">
      {lens.notes.map((pitch, beat) => <i key={beat} data-active={beat === strike?.beat}
        style={{'--azimuth': beat * 45 + 'deg', '--pitch': pitch} as CSSProperties}/>)}
    </div>}
    <div className={styles.wheel}>
      <canvas ref={canvas} width={1080} height={1080} tabIndex={0} role="button"
        aria-label="万花镜，拖动或用方向键改变花纹和音高，回车换音"
        data-state={texture ? 'ready' : texture === null ? 'error' : 'loading'}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          point(event);
        }}
        onPointerMove={event => {
          if (event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
        }}
        onClick={event => {
          if (event.detail === 0) onAction({type: 'note', beat: Math.round(lens.x * 7 / 100)});
        }}
        onKeyDown={event => {
          if (Object.hasOwn(arrows, event.key)) {
            event.preventDefault();
            const [x, y] = arrows[event.key];
            onAction({type: 'point', x: lens.x + x, y: lens.y + y, press: true});
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onAction({type: 'note', beat: Math.round(lens.x * 7 / 100)});
          }
        }}/>
      {!texture && <div className={styles.load} role="status">
        {texture === null ? <>镜片未能载入
          <button type="button" onClick={() => {
            setImages(cache => {
              const next = {...cache};
              delete next[film];
              return next;
            });
          }}><RefreshCw size={17}/>重新载入</button></> : '正在点亮镜面…'}
      </div>}
    </div>
    {!expanded && <button type="button" className={styles.offline} disabled={!texture}
      onClick={() => texture && onKiosk(texture)} title="把当前图案和旋律带到断网展台">
      <MonitorDown size={18}/>离线展演
    </button>}
    <button type="button" className={styles.enlarge} onClick={onExpand}
      aria-label={showing ? '结束展陈' : expanded ? '收起镜面' : '放大镜面'}
      title={showing ? '结束展陈' : expanded ? '收起镜面' : '放大镜面，开启循环展陈'}>
      {expanded ? <Minimize2 size={19}/> : <Maximize2 size={19}/>}{showing && '结束展陈'}
    </button>
  </div>;
}
