import {indigoWhite, type Instrument, type Lens} from './instrument';

type Surface = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const glass = 415;
const colors = ['#60f6ea', '#ffb851', '#fd9784'];
const brass = ['#4d2a15', '#e8ab62', '#ffdda1', '#71483b', '#311a10', '#daa166', '#fff0c4', '#583619', '#c18c54', '#f5ca83', '#714739', '#402415', '#f6cb93', '#4d2a15'];

function gradient(g: CanvasGradient, shades: string[]) {
  shades.forEach((shade, i) => g.addColorStop(i / (shades.length - 1), shade));
  return g;
}

function disk(c: Surface, radius: number, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(0, 0, radius, 0, tau);
  c.fill();
}

function ring(c: Surface, radius: number, width: number, shade: string | CanvasGradient) {
  c.strokeStyle = shade;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, radius, 0, tau);
  c.stroke();
}

function jewel(c: Surface, color: string, on: boolean) {
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 33);
  disk(c, 33, gradient(shadow, [on ? color : '#000', on ? color + '55' : '#0008', '#0000']));
  disk(c, 15, gradient(c.createLinearGradient(0, -14, 0, 14), ['#100906', '#9b633b', '#ffe5a6']));
  disk(c, 12, '#131412');
  disk(c, 9, gradient(c.createRadialGradient(0, 3, 0, 0, 0, 9),
    on ? ['#fff', color, '#ce803f'] : [color + 'd0', color + '64', '#161e20']));
  c.save();
  c.translate(-2, -4);
  disk(c, 2.5, '#fffbd9e8');
  c.restore();
}

// Work in a fixed optical coordinate system. The bevels, engraved divisions
// and bead positions remain aligned at any device pixel ratio.
function rim(c: Surface, lens: Lens, beat: number) {
  const metal = gradient(c.createConicGradient(-.71, 0, 0), brass);
  const edge = gradient(c.createConicGradient(.38, 0, 0), brass);
  disk(c, 493, '#070e10');
  ring(c, 487, 5, metal);
  ring(c, 478, 11, edge);
  ring(c, 471, 2, '#ffe2aa');
  ring(c, 468, 3, '#362311');
  ring(c, 447, 40, gradient(c.createLinearGradient(0, -464, 0, 464), ['#171815', '#4a4031', '#1b211d', '#142426', '#49341e']));
  ring(c, 466, 1, '#ac8154');
  ring(c, 459, 1.8, '#c9995e');
  ring(c, 432, 1.2, '#f8d397');
  ring(c, 424, 10, metal);
  ring(c, 419, 2, '#442918');
  ring(c, 417, 2, '#d9b883');
  c.save();
  for (let i = 0; i < 192; i++) {
    c.fillStyle = i % 4 === 0 ? '#efd594' : '#ca9b62';
    c.fillRect(-1, -457, i % 4 === 0 ? 2.4 : 1.4, i % 4 === 0 ? 19 : 7);
    c.fillStyle = '#291b159e';
    c.fillRect(-1, -484, 1.5, 10);
    c.rotate(tau / 192);
  }
  c.restore();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8 - .25) * tau;
    c.save();
    c.translate(Math.cos(angle) * 446, Math.sin(angle) * 446);
    jewel(c, colors[lens.film], i === beat);
    c.restore();
  }
}

// Mirror a clipped sector around its two radial edges. Every ray samples real
// enamel or silk detail from the museum photograph, including the outer facets.
function reflections(c: Surface, art: FilmTexture, lens: Lens, blades: number, turn: number, depth: number) {
  const u = lens.x / 100 - .5, v = lens.y / 100 - .5;
  const [x, y, span] = art.custom ? [512 + u * 180, 512 + v * 180, 350] : [
    [332 + u * 48, 589 + v * 86, 143],
    [152 + u * 32, 450 + v * 126, 88],
    [282 + u * 100, 435 + v * 316, 207],
  ][lens.film];
  const size = (glass / (span * (1 + v * .29))) * depth;
  const arc = tau / blades;
  const sector = new Path2D();
  sector.moveTo(-1, -1);
  sector.lineTo(glass + 1, -1);
  sector.lineTo(glass + 1, Math.tan(arc) * (glass + 1) + 1);
  sector.closePath();
  c.save();
  c.rotate(turn);
  for (let i = 0; i < blades / 2; i++) {
    for (const side of [1, -1]) {
      c.save();
      c.scale(1, side);
      c.clip(sector);
      c.rotate(-.42 + (u * 2.6 + v * .7) * depth);
      c.scale(size, size);
      c.drawImage(art.image, art.x - x, art.y - y, art.w, art.h);
      c.restore();
    }
    c.rotate(arc * 2);
  }
  c.restore();
}

function facets(c: Surface, count: number, turn: number) {
  const wedge = tau / count;
  c.save();
  c.rotate(turn);
  for (let i = 0; i < count; i++) {
    const highlight = i % 2 ? '#fff5c038' : '#09031565';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(glass, 0);
    c.lineTo(glass * .78 * Math.cos(wedge), glass * .78 * Math.sin(wedge));
    c.closePath();
    c.fillStyle = gradient(c.createLinearGradient(0, 0, glass, 0), ['#0000', '#0000', highlight]);
    c.fill();
    c.strokeStyle = '#fffad341';
    c.lineWidth = 1.3;
    c.stroke();
    c.rotate(wedge);
  }
  c.restore();
}

export type FilmTexture = {image: HTMLCanvasElement; x: number; y: number; w: number; h: number; custom?: boolean};

export function filmArea(film: number) {
  const [x, y, w, h] = [[112, 348, 450, 478], [10, 258, 290, 390], [0, 15, 580, 840]][film];
  return {x, y, w, h};
}

export function indigoTexture(mask: number): FilmTexture {
  const image = document.createElement('canvas');
  image.width = image.height = 1024;
  const c = image.getContext('2d')!;
  c.scale(32, 32);
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 32, 32), ['#153a71', '#2364a4', '#153863']);
  c.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const white = indigoWhite(mask, x % 8, y % 8);
    c.save();
    c.translate(x + .5, y + .5);
    if (white) {
      for (const dx of [-.36, .36]) for (const dy of [-.36, .36]) {
        c.beginPath();
        c.arc(dx, dy, .051, 0, tau);
        c.fillStyle = '#fff5d9';
        c.fill();
      }
    }
    c.rotate(Math.PI / 4);
    const r = white ? .435 : .085;
    c.fillStyle = white ? '#fff5d9' : '#e1eceb7c';
    if ((x + y) % 2 === 0) c.fillRect(-r / Math.SQRT2, -r / Math.SQRT2, r * Math.SQRT2, r * Math.SQRT2);
    else disk(c, r * .85, c.fillStyle);
    if (white) {
      c.fillStyle = '#214d80';
      c.fillRect(-.09, -.09, .18, .18);
    }
    c.restore();
  }
  return {image, x: 0, y: 0, w: 1024, h: 1024, custom: true};
}

// Keep the usable region in memory so each reflection samples a small, already
// illuminated source, rather than decoding the full resolution photo per blade.
export function illuminate(art: HTMLImageElement, film: number): FilmTexture {
  const {x, y, w, h} = filmArea(film);
  const ratio = art.naturalHeight / 900;
  const size = Math.min(ratio, 2.6);
  const image = document.createElement('canvas');
  image.width = Math.ceil(w * size);
  image.height = Math.ceil(h * size);
  const c = image.getContext('2d')!;
  c.filter = [
    'brightness(1.25) saturate(1.38) contrast(1.18)',
    'saturate(1.21) contrast(1.42)',
    'saturate(1.52) contrast(1.22)',
  ][film];
  c.drawImage(art, x * ratio, y * ratio, w * ratio, h * ratio, 0, 0, image.width, image.height);
  return {image, x, y, w, h};
}

// Both the editor and exported instrument stop at the current optical
// position on interruption. Beat eight brings the mirror home.
export function animateLens(c: Surface, art: FilmTexture, {lens, run, strike}: Instrument,
  position: {current: {x: number; y: number}}, motion: boolean, opening = false) {
  const live = motion && strike && (run.kind === 'loop' || run.kind === 'arrange');
  const orbit = live && strike.beat !== 7;
  const x = orbit ? lens.x * .42 + strike.pitch / 7 * 58 : lens.x;
  const y = orbit ? lens.y * .58 + strike.beat * 6 : lens.y;
  const from = opening ? {x: 0, y: 97} : position.current;
  const started = performance.now();
  const duration = opening ? 1200 : live ? 60000 / lens.tempo - 35 : 0;
  let frame = 0, lastPaint = -Infinity;
  if (opening) c.canvas.dataset.opening = 'true';
  function draw(now: number) {
    const time = duration ? Math.max(0, 1 - Math.max(0, now - started) / duration) : 0;
    if (time > 0) frame = requestAnimationFrame(draw);
    if (time > 0 && now - lastPaint < 24) return;
    lastPaint = now;
    const t = time * time * (3 - 2 * time);
    position.current = {x: x + (from.x - x) * t, y: y + (from.y - y) * t};
    paintLens(c, art, {...lens, ...position.current}, strike?.beat ?? -1);
    if (!time) delete c.canvas.dataset.opening;
  }
  draw(started);
  return () => {
    cancelAnimationFrame(frame);
    delete c.canvas.dataset.opening;
  };
}

export function paintLens(c: Surface, art: FilmTexture, lens: Lens, beat: number) {
  const unit = c.canvas.width / 1000;
  c.setTransform(unit, 0, 0, unit, unit * 500, unit * 500);
  c.fillStyle = gradient(c.createRadialGradient(0, 0, 395, 0, 0, 705),
    ['#092326', '#123a3b', '#061416', '#031011']);
  c.fillRect(-500, -500, 1000, 1000);
  rim(c, lens, beat);
  c.save();
  c.beginPath();
  c.arc(0, 0, glass, 0, tau);
  c.clip();
  const count = [16, 12, 20][lens.film];
  const turn = lens.x / 95 + lens.y / 380;
  reflections(c, art, lens, count, turn, 1);
  c.save();
  c.beginPath();
  c.arc(0, 0, glass, 0, tau);
  c.arc(0, 0, glass * .82, 0, tau, true);
  c.clip();
  reflections(c, art, lens, count * 2, -turn * .73, 1.32);
  c.restore();
  facets(c, count * 2, turn);
  disk(c, glass, gradient(c.createRadialGradient(0, 0, 0, 0, 0, glass), [
    '#ffdd7c75', '#ffeda32d', '#ffbd6008', '#0000', '#0000', '#0000', '#06222948', '#03141588', '#03151db0',
  ]));
  ring(c, glass * .82, 3, '#ffeeaa76');
  ring(c, glass * .83, 5, '#071311aa');
  ring(c, glass * .89, 1, '#fffde650');
  ring(c, glass * .96, 1, '#fffde690');
  disk(c, glass, gradient(c.createRadialGradient(-169, -275, 0, -169, -275, 274), [
    '#fffad541', '#ddfff51a', '#badbff00',
  ]));
  if (beat >= 0) {
    const angle = (beat / 8 - .25) * tau;
    const u = Math.cos(angle) * glass, v = Math.sin(angle) * glass;
    c.globalCompositeOperation = 'lighter';
    disk(c, glass, gradient(c.createRadialGradient(u, v, 0, u, v, 248),
      [colors[lens.film] + 'cc', colors[lens.film] + '3c', '#0000']));
  }
  c.restore();
}
