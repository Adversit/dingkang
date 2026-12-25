import game from '../../../lib/short-games/starfall-creature-isles';
import { drawIsland } from '../../../lib/short-games/rescue-island';
import type { RescueTurn, ShortRound } from '../../../lib/short-games/types';
import { boxPath, drawing, Portrait } from './drawing';

export type Screen = { width: number; height: number; ratio: number; top: number; bottom: number };
export type Music = {
  unlock(): void;
  pause(): void;
  finish?(): void;
  tick(score: number): void;
  chime(...notes: number[]): void;
  play(turns: readonly RescueTurn[], done: () => void): boolean;
  position(): number;
  stop(): void;
};
type Point = { x: number; y: number };
type Button = Point & { w:number; h:number; id:string; action(): void };
type Host = {
  canvas: HTMLCanvasElement;
  screen(): Screen;
  atlas: HTMLImageElement;
  source: string;
  sound(failed: () => void): Music;
  reduced: boolean;
  keepsake?(round: ShortRound): void;
};

export function mount(host: Host) {
  const { canvas, atlas } = host;
  const c = canvas.getContext('2d')!;
  const board = drawing(c);
  let started = false, visible = true, paused = false, enabled = true, canPlay = true, singing = false;
  let scale = 1, left = 0, top = 0, width = 0, height = 0, ratio = 1;
  let boardY = 0, buttons: Button[] = [];
  let pressed: Button | undefined, drag: Point | undefined;
  let frame = 0, last = 0;
  let safe = host.screen();
  let finished = false;
  const sound = host.sound(() => {
    canPlay = enabled = singing = false;
    sound.pause();
    paint();
  });
  const make = () => game.create({
    random: Math.random, reducedMotion: host.reduced,
    chime(...notes) { if (enabled) sound.chime(...notes); },
    drawIsland(ctx, view) { drawIsland(ctx, view, view.snapshot ? -1 : sound.position()); },
  });
  let round: ShortRound = make();
  function cancel() {
    if (drag) round.pointer('cancel', 0, 0);
    pressed = drag = undefined;
  }
  function resize() {
    cancel();
    const screen = safe = host.screen();
    width = screen.width;
    height = screen.height;
    ratio = Math.min(screen.ratio, 2.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    paint();
  }
  function box(x:number, y:number, w:number, h:number, r:number, color:string) {
    c.fillStyle = color; c.beginPath(); boxPath(c, x,y,w,h,r); c.fill();
  }
  function label(value:string, x:number, y:number, size:number, color:string, max = 348, align:CanvasTextAlign='center') {
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = 'bold ' + size + 'px system-ui, sans-serif';
    c.fillStyle = color;
    c.fillText(value, x, y, max);
  }
  function button(id:string, title:string, x:number, y:number, w:number, fn:() => void, primary = false) {
    const down = pressed?.id === id ? 3 : 0;
    buttons.push({id, x, y, w, h:55, action:fn});
    box(x,y + 6,w,46,17,primary?'#b26834':'#082f45');
    box(x,y + 2 + down,w,46,17,primary?'#ffe18c':'#28647a');
    box(x + 2,y + 4 + down,w-4,42,15,primary?'#ffe18c':'#1d5367');
    label(title,x+w/2,y+26+down,18,primary?'#593011':'#f3fff8',w-10);
  }
  function hint(x:number, y:number, message:string) {
    c.font = 'bold 18px system-ui, sans-serif';
    let split = message.length;
    while (split > 1 && c.measureText(message.slice(0,split)).width > 334) split--;
    if (split === message.length) label(message,x,y,18,'#fff3be');
    else {
      const breakAt = Math.max(message.lastIndexOf('，',split-1),message.lastIndexOf('。',split-1));
      if (breakAt > 5 && message.length - breakAt < 19) split = breakAt + 1;
      label(message.slice(0,split),x,y-12,18,'#fff3be');
      label(message.slice(split),x,y+12,18,'#fff3be');
    }
  }
  function paint() {
    if (!visible || !width) return;
    if (round.result && !finished) sound.finish?.();
    finished = !!round.result;
    const room = height - safe.top - safe.bottom;
    const wide = width > room * 1.32;
    const {result, home} = round;
    const gap = width >= 960 ? 48 : 10;
    const stageWidth = wide ? 720 + gap : 360;
    const stageHeight = wide ? 420 : result ? 630 : 570;
    scale = Math.min(1.55,(width - 10) / stageWidth, (room - 8) / stageHeight);
    left = (width - stageWidth * scale) / 2;
    top = safe.top + (room - stageHeight * scale) / 2;
    boardY = wide ? 0 : 92;
    const px = wide ? 360 + gap : 0;
    const py = wide ? 64 : 0;
    buttons = [];
    c.save();
    c.scale(ratio,ratio);
    const sky = c.createLinearGradient(0,0,0,height);
    sky.addColorStop(0,'#0a293f'); sky.addColorStop(.58,'#176676'); sky.addColorStop(1,'#092c43');
    c.fillStyle = sky; c.fillRect(0,0,width,height);
    for (let i = 1; i < 85; i++) {
      const x = (i*283.7) % width, y = (i*i*5.71)%height;
      c.fillStyle = i % 3 ? '#fcf6be59' : '#feeba9';
      c.beginPath(); c.arc(x,y, i%9 ? 1 : 1.8,0,Math.PI*2); c.fill();
    }
    // Reflect the starlight at the waterline without adding another animation loop.
    const shore = top + scale*stageHeight;
    const coast = (height-shore)/height;
    if (coast>.045) {
      for (let i=0; i<3; i++) {
        const delta=height-shore, y=height-delta*(.72-.17*i);
        c.fillStyle=['#236477','#144d63','#0d3a54'][i];
        c.beginPath(); c.moveTo(0,y-delta*.16);
        c.bezierCurveTo(width*.27,y+delta*.38,width*.53,y-delta*.27,width*.7,y);
        c.quadraticCurveTo(width*.8,y+delta*.12,width,y-delta*.29);
        c.lineTo(width,height); c.lineTo(0,height); c.closePath(); c.fill();
      }
      c.fillStyle='#fce4a677';
      for(let i=0;i<11;i++) {
        c.fillRect(width*(.24+Math.sin(i*8)*.09),height-(height-shore)*(.03+i*.045),i%3?8:19,1.4);
      }
    }
    c.translate(left,top); c.scale(scale,scale);
    if (wide) box(px-3,py-18,366,342,24,'#092f46ad');
    const title = result ? result.won ? '挑战成功' : '本局结束' : game.title;
    label(title,px+5,py+28,24,'#ffecae',126,'left');
    label(round.score+' 分',px+172,py+28,19,'#fff',73);
    const soundX = px + (result && !host.keepsake ? 288 : 214);
    if (canPlay) button('audio',enabled?'静音':'开声音',soundX,py,68,toggleSound);
    else label('无音频',soundX+34,py+28,16,'#ddd');
    if (!result) button('pause','暂停',px+288,py,70,pause);
    else if (host.keepsake) button('save','保存',px+288,py,70,()=>{stop();host.keepsake!(round);});
    label(round.status,px+180,py+(wide?84:73),19,'#e5fffa');
    c.save(); c.translate(0,boardY);
    c.beginPath(); boxPath(c,0,0,360,420,21); c.clip();
    c.textBaseline = 'alphabetic';
    round.draw(board);
    c.restore();
    const guide=round.status.includes('围圈成功')?'松手救出全部同类，补回双星。':round.instruction || home!.message;
    hint(px+180,wide ? 230 : 541,guide);
    if (wide && !result) label('沿同类滑回起点，可救出全部同类',px+180,336,16,'#c6e6dc');
    if (result) {
      const y = wide ? 315 : 573;
      if (canPlay) button('song',singing?'停止岛歌':'听岛歌',px+2,y,104,sing);
      button('same','好友同盘',px+(canPlay?112:2),y,canPlay?128:175,()=>restart(true),true);
      button('new','换一局',px+(canPlay?246:182),y,canPlay?112:176,()=>restart(false));
    }
    if (paused) {
      buttons = [];
      c.fillStyle='#08273ec9'; c.fillRect(-left/scale,-top/scale,width/scale,height/scale);
      const x = stageWidth/2, y=stageHeight/2;
      box(x-159,y-109,318,218,25,'#123f53');
      label('暂停中',x,y-69,26,'#ffe5a6');
      label('点金框相救，沿同类划一圈全救',x,y-22,18,'#edfff9');
      button('continue','继续游戏',x-140,y+23,134, resume,true);
      button('retry','重新开始',x+6,y+23,134,()=>restart(true));
    }
    c.restore();
  }
  function pulse(now:number) {
    frame = 0;
    if (!visible || paused) return;
    if (now - last >= 30 || !last) {
      const dt = last ? Math.min(.12, (now-last)/1000) : 0;
      last = now;
      round.tick(dt);
      if (started && enabled && !round.result) sound.tick(round.score);
      paint();
    }
    schedule();
  }
  function schedule() {
    if (!frame && visible && !paused && (!host.reduced || drag || singing || (started && enabled && !round.result))) frame = requestAnimationFrame(pulse);
  }
  function stop() {
    singing = false;
    sound.stop();
  }
  function pause() {
    cancel();
    paused = !round.result;
    stop(); sound.pause(); last = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    paint();
  }
  function unlock() {
    started = true;
    sound.unlock();
  }
  function resume() {
    paused = false;
    if (enabled) unlock();
    last = 0; schedule(); paint();
  }
  function restart(same:boolean) {
    stop();
    round = same ? round.rematch!() : make();
    resume();
  }
  function toggleSound() {
    enabled = !enabled;
    if (enabled) unlock(); else { stop(); sound.pause(); }
  }
  function sing() {
    if (singing) { stop(); return; }
    enabled = true; unlock();
    if (canPlay) singing = sound.play(round.home!.turns, () => { singing=false; paint(); });
  }
  function find(x:number,y:number) {
    return buttons.find(b => x >= b.x && x <= b.x+b.w && y >= b.y && y <= b.y+b.h);
  }
  function pointer(kind:'down'|'move'|'up'|'cancel', pageX=0, pageY=0) {
    if (!visible) return;
    const x = (pageX-left)/scale, y = (pageY-top)/scale;
    const target = find(x,y);
    const v = y - boardY;
    if (kind === 'cancel') cancel();
    else if (kind === 'down') {
      cancel();
      if (target) pressed = target;
      else if (!paused && x >= 0 && x < 360 && v >= 0 && v < 420) {
        if (enabled) unlock();
        const result = round.result;
        const n = round.home!.residents.findIndex(r => Math.abs(r.x-x)<(result?55:41) && Math.abs(r.y-v)<(result?48:31));
        if (n>=0) {
          const hit = round.home!.residents[n];
          pressed = { id:'island', x:hit.x, y:hit.y, w:result?55:41, h:result?48:31, action:()=>round.key!(String(n+1)) };
        } else if (!result && v>=81 && v<405 && x>=18 && x<342) {
          round.pointer('down',x,v); drag = {x,y:v}; last=0;
        }
      }
    } else if (pressed) {
      const action = pressed;
      const inside = action.id === 'island' ? Math.abs(x-action.x)<action.w && Math.abs(v-action.y)<action.h :
        action.id === target?.id;
      if (kind === 'up' || !inside) pressed=undefined;
      if (inside && kind === 'up') action.action();
    } else if (drag) {
      if (x<0 || v<0 || x>=360 || v>=420) cancel();
      else {
        if (kind === 'move') {
          const steps = Math.ceil(Math.hypot(x-drag.x, v-drag.y)/22);
          for (let i=1;i<=steps;i++) round.pointer('move', drag.x+(x-drag.x)*i/steps, drag.y+(v-drag.y)*i/steps);
          drag={x,y:v};
        } else {
          round.pointer('up',x,v);
          drag=undefined;
        }
      }
    }
    paint(); schedule();
  }
  function key(key:string) {
    if (!visible) return;
    if (key === 'Escape' && !round.result) { if (paused) resume(); else pause(); }
    else if (paused) { if (key==='Enter') resume(); }
    else {
      if (enabled) unlock();
      if (key === 'm' && canPlay) toggleSound();
      else if (round.result && key === 'p' && host.keepsake) { stop();host.keepsake(round); }
      else if (round.result && key === 'Enter') restart(true);
      else if (round.result && key === 'n') restart(false);
      else if (round.result && key === 's' && canPlay) sing();
      else round.key!(key);
    }
    paint(); schedule();
  }
  atlas.onload = () => { Portrait.sheet=atlas; paint(); };
  atlas.src=host.source;
  resize(); schedule();
  return {
    resize, pointer, key,
    hide() { visible=false; pause(); },
    show() { if (!visible) { visible=true; resize(); schedule(); } },
  };
}
