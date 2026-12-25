import { mount, type Music } from './stage';
import type { RescueTurn } from '../../../lib/short-games/types';

type Track = {
  src: string; loop: boolean;
  onEnded(cb: () => void): void;
  onError(cb: () => void): void;
  onPlay(cb: () => void): void;
  play(): void; destroy(): void;
};
type Point = { identifier?: number; clientX:number; clientY:number };
type Tap = { touches:Point[]; changedTouches:Point[] };
type Runtime = {
  createCanvas(): HTMLCanvasElement;
  createImage(): HTMLImageElement;
  getSystemInfoSync(): {windowWidth:number; windowHeight:number; pixelRatio:number; safeArea?:{top:number;bottom:number}};
  getMenuButtonBoundingClientRect?(): {bottom:number};
  createInnerAudioContext(): Track;
  onTouchStart(cb:(event:Tap)=>void): void;
  onTouchMove(cb:(event:Tap)=>void): void;
  onTouchEnd(cb:(event:Tap)=>void): void;
  onTouchCancel(cb:()=>void): void;
  onShow(cb:()=>void):void;
  onHide(cb:()=>void):void;
  onWindowResize?(cb:()=>void):void;
};

function player(api: Runtime, failed:()=>void): Music {
  const active = new Set<Track>();
  let bed: Track | undefined;
  let phrase: Track | undefined;
  let beat = -1, started = 0;
  const queued = new Set<ReturnType<typeof setTimeout>>();
  function release(track?:Track) {
    if (track && active.delete(track)) track.destroy();
  }
  function finish() { release(bed); bed=undefined; }
  function stop() { release(phrase); phrase=undefined; beat=-1; }
  function pause() {
    finish(); stop();
    for (const t of queued) clearTimeout(t);
    queued.clear();
    for (const track of active) release(track);
  }
  function play(file:string, loop=false, ended?:()=>void, onStart?:()=>void) {
    try {
      const track = api.createInnerAudioContext();
      active.add(track);
      track.onError(() => { if (active.has(track)) failed(); });
      track.onEnded(() => {
        if (!active.has(track)) return;
        release(track); ended?.();
      });
      if (onStart) track.onPlay(() => { if (active.has(track)) onStart(); });
      track.loop = loop;
      track.src = 'audio/' + file + '.wav';
      track.play();
      return track;
    } catch { failed(); }
  }
  return {
    unlock() { /* bundled audio is started by the first gesture */ },
    pause, finish, stop,
    tick() { bed ??= play('isles', true); },
    chime(...notes) {
      for (const t of queued) clearTimeout(t);
      queued.clear();
      if (!play('n'+notes[0])) return;
      notes.slice(1).forEach((n,i) => {
        const timer = setTimeout(() => { queued.delete(timer); play('n'+n); }, (i+1)*76);
        queued.add(timer);
      });
    },
    play(turns:readonly RescueTurn[], done:()=>void) {
      pause();
      function next(i:number) {
        const t = turns[i];
        const clip = t ? 'p'+t.kind+(t.loop?'r':t.companion?.kind ?? 's') : 'end';
        phrase=play(clip,false,() => {
          if (i<turns.length) next(i+1);
          else { stop(); done(); }
        },() => { beat=i; started=Date.now(); });
      }
      next(0);
      return !!phrase;
    },
    position:() => beat<0 ? -1 : beat + Math.min(.999,(Date.now()-started)/1111),
  };
}

function start(api: Runtime) {
  const stage = mount({
    canvas:api.createCanvas(),
    atlas:api.createImage(),
    source:'creature-atlas.webp',
    reduced:false,
    sound:failed=>player(api,failed),
    screen() {
      const {windowWidth:width,windowHeight:height,pixelRatio:ratio,safeArea}=api.getSystemInfoSync();
      const top = Math.max(safeArea?.top || 0,api.getMenuButtonBoundingClientRect?.()?.bottom || 42)+4;
      return {width,height,ratio,top,bottom:Math.max(height-(safeArea?.bottom??height),8)};
    },
  });
  let touch: number | undefined;
  function cancel() { touch=undefined; stage.pointer('cancel'); }
  api.onTouchStart(({touches}) => {
    if (touches.length !== 1) { cancel(); return; }
    const t=touches[0]; touch=t.identifier ?? 0;
    stage.pointer('down',t.clientX,t.clientY);
  });
  api.onTouchMove(({touches}) => {
    const t=touches[0];
    if (touches.length !== 1 || touch !== (t.identifier ?? 0)) { cancel(); return; }
    stage.pointer('move',t.clientX,t.clientY);
  });
  api.onTouchEnd(({changedTouches}) => {
    const t=changedTouches[0];
    if (!t || touch !== (t.identifier ?? 0)) { cancel(); return; }
    touch=undefined; stage.pointer('up',t.clientX,t.clientY);
  });
  api.onTouchCancel(cancel);
  api.onHide(() => { touch=undefined; stage.hide(); });
  api.onShow(stage.show);
  api.onWindowResize?.(stage.resize);
}

declare const tt: Runtime, ks: Runtime, __DOUYIN__: boolean;
start(__DOUYIN__ ? tt : ks);
