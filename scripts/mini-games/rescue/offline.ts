import game from '../../../lib/short-games/starfall-creature-isles';
import { soundtrack } from '../../../lib/short-games/audio';
import { islandSong, songWav } from '../../../lib/short-games/rescue-song';
import { resultCard } from '../../../lib/short-games/card';
import { drawing } from './drawing';
import { mount } from './stage';

declare const __ATLAS__: string;
const canvas = document.querySelector('canvas')!;
const dialog = document.querySelector('dialog')!;
const card = dialog.querySelector('img')!;
const song = dialog.querySelector('audio')!;
const picture = dialog.querySelector<HTMLAnchorElement>('#picture')!;
const wav = dialog.querySelector<HTMLAnchorElement>('#music')!;
const stage = mount({
  atlas: new Image(), source:__ATLAS__, canvas,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  screen:() => ({
    width:canvas.clientWidth, height:canvas.clientHeight, ratio:devicePixelRatio, top:3, bottom:3,
  }),
  sound(failed) {
    const engine=soundtrack(game,failed);
    return {
      ...engine, stop:engine.stopSong, position:engine.songPosition,
      play:(turns,done)=>engine.playSong(islandSong(turns),done),
    };
  },
  keepsake(round) {
    const page=resultCard(game, {
      ...round, draw(c,snapshot){ round.draw(drawing(c),snapshot); },
      status:round.status, pointer:round.pointer, tick:round.tick,
    },null);
    card.src=picture.href=page.toDataURL('image/png');
    song.src=wav.href=URL.createObjectURL(songWav(islandSong(round.home!.turns)));
    dialog.showModal();
    stage.hide();
  },
});

let active:number | undefined;
function cancel() {
  if (active !== undefined) stage.pointer('cancel');
  active=undefined;
}
for (const kind of ['down','move','up'] as const) {
  canvas.addEventListener('pointer'+kind, (raw) => {
    const e=raw as PointerEvent;
    if (kind==='down') {
      if (!e.isPrimary || e.button!==0 || active!==undefined) { cancel(); return; }
      active=e.pointerId; canvas.setPointerCapture(active);
    }
    if (e.pointerId!==active) return;
    const bounds=canvas.getBoundingClientRect();
    stage.pointer(kind,e.clientX-bounds.left,e.clientY-bounds.top);
    if (kind==='up') active=undefined;
  });
}
// Prevent the follow-up synthetic click landing on a freshly opened dialog control.
canvas.addEventListener('touchstart',e=>{ if (e.cancelable) e.preventDefault(); },{ passive:false });
canvas.addEventListener('pointercancel',cancel);
canvas.addEventListener('lostpointercapture',cancel);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('resize',stage.resize);
window.addEventListener('keydown',e=>{
  if (dialog.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (/^(Enter| |Arrow(Up|Down|Left|Right)|[1-4smnp]|Escape)$/.test(e.key)) {
    e.preventDefault(); stage.key(e.key);
  }
});
function hide() { cancel(); song.pause(); stage.hide(); }
function show() { if (!document.hidden && !dialog.open) stage.show(); }
window.addEventListener('blur',hide);
window.addEventListener('focus',show);
document.addEventListener('visibilitychange',()=>document.hidden ? hide() : show());
dialog.addEventListener('close',()=>{
  song.pause(); URL.revokeObjectURL(wav.href);
  song.removeAttribute('src'); song.load();
  show();
});
