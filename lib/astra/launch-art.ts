import type {Book} from './launch';

export type Paint = (context:CanvasRenderingContext2D, w:number, h:number, options:{
  t:number; x:number; y:number; chapter:number; zoom:number;
}) => void;

let failures = 0;

/** The public reader, the on-screen proof and the downloadable plan share one painter. */
export async function openEdition(id: Book['id']):Promise<Paint> {
  // An absolute public URL keeps Vite from turning the reader's file into a bundle import.
  const url = new URL('/apps/novel-studio/stories/plates.mjs',window.location.origin);
  // A failed module fetch can be cached in this document until the next navigation.
  if (failures) url.searchParams.set('retry',String(failures));
  let timer = 0;
  try {
    const {makeScene} = await Promise.race([
      import(/* webpackIgnore: true */ /* @vite-ignore */ url.href),
      new Promise<never>((_,reject) => {
        timer = window.setTimeout(() => reject(Error('插图载入超时')),15000);
      }),
    ]);
    return makeScene(id,1);
  } catch (error) {
    failures++;
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

type Camera = {t:number; x:number; y:number; chapter:number};
const detail = {
  whale: {zoom:2.14,x:.12,y:.29},
  snow: {zoom:2.24,x:.41,y:.9},
  scale: {zoom:2.37,x:.56,y:.29},
} as const;

export function compose(draw: Paint, c: CanvasRenderingContext2D, book:Book, camera:Camera, shot?:number) {
  const {width:w,height:h} = c.canvas;
  if (shot === undefined) {
    draw(c,w,h,{...camera,zoom:1});
    return;
  }
  // Change the framing before painting the individual layers, preserving their relative movement.
  const {x,y,zoom} = shot === 1 ? detail[book.id] : {
    x:.5,y:.5,zoom:shot === 0 ? 1+.065*(1-Math.cos(camera.t*.6)) : 1,
  };
  c.save();
  c.translate(w*(1-zoom)*x,h*(1-zoom)*y);
  draw(c,w*zoom,h*zoom,{...camera,zoom:1});
  c.restore();
  if (shot !== 2) return;
  c.save();
  c.fillStyle = '#05182394';
  c.fillRect(0,0,w,h);
  const size = Math.min(.112*w,.19*h);
  c.font = '600 '+size+'px "Songti SC",SimSun,serif';
  c.letterSpacing = size*.13+'px';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff1cc';
  c.shadowColor = '#00161c';
  c.shadowBlur = size*.38;
  c.fillText(book.title,w*.5,h*.4,w*.8);
  c.fillRect(w*.43,h*.4+size*.95,w*.14,Math.max(1,h/250));
  c.restore();
}

export async function stills(book:Book, chapter:number) {
  const draw = await openEdition(book.id);
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d',{alpha:false});
  if (!c) throw Error('无法绘制插画');
  const jpeg = (h:number,shot?:number) => {
    canvas.width = 640;
    canvas.height = h;
    compose(draw,c,book,{t:shot ? 2.6*shot : 0,x:0,y:0,chapter},shot);
    const image = canvas.toDataURL('image/jpeg',.9);
    if (image === 'data:,') throw Error('无法保存插图');
    return image;
  };
  return {cover:jpeg(810),shots:[0,1,2].map(i=>jpeg(400,i))};
}
