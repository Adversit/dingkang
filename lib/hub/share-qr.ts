import {aperturePath, readAperture} from '../aperture/recipe';
import {musicBoxPath, readMusicBox} from '../astra/music-box-link';
import {porcelainPath, readRecipe} from '../porcelain/recipe';
import {Ecc, QrCode, QrSegment} from './vendor/qrcodegen';
import {readMeeting} from './meeting-card';
import {sampleBooks} from './public-works';
import {hometownId,parseMapPlace} from './theme';

const styles = new Set(['classic', 'kinetic', 'cozy', 'night-harbor']);
const works = new Set(['astra', 'hometown', 'research', 'agent']);
const demos = new Set(['tide', 'bloom', 'astra', 'lantern']);

function isBeacon(code: string) {
  if (/^w\d{4}$/.test(code)) return true;
  if (/^c(?:0[1-9]|[12]\d|30)$/.test(code)) return true;
  if (!/^d\d{8}$/.test(code)) return false;
  const date = code.slice(1, 5) + '-' + code.slice(5, 7) + '-' + code.slice(7);
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

// Only reviewed public routes can leave the page on a card. Reconstruct the query after validation.
function shareTarget(href: string | URL) {
  if (typeof location === 'undefined') return null;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    && (location.protocol === 'http:' || location.protocol === 'https:');
  if (!local && location.origin !== 'https://dingkang.vercel.app') return null;

  let target: URL;
  try { target = new URL(href, location.origin); } catch { return null; }
  if (target.origin !== location.origin || target.username || target.password) return null;
  if (target.pathname === '/studio/aperture') {
    const lens = readAperture(target.hash);
    return lens && target.href === target.origin + aperturePath(lens) ? target.href : null;
  }
  if (target.pathname === '/meet' && !target.search && readMeeting(target.hash)) return target.origin + '/meet' + target.hash;
  if (sampleBooks.some(book => target.href === target.origin + book.href)) return target.href;
  if (target.pathname !== '/' || target.hash) return null;
  const query = target.searchParams;
  const keys = [...query.keys()];
  if (new Set(keys).size !== keys.length) return null;
  const only = (...names: string[]) => keys.every(key => key === 'style' || names.includes(key));
  if (query.has('style') && !styles.has(query.get('style')!)) return null;
  const space = query.get('space');
  if (query.get('app') === hometownId) {
    if ((space !== null && space !== 'play') || !only('app', 'space', 'map')) return null;
    if (query.has('map') && !parseMapPlace(query.get('map'))) return null;
  } else if (space === 'portfolio') {
    if (query.get('view') !== 'show' || !works.has(query.get('work')!) || !only('space', 'view', 'work')) return null;
  } else if (space === 'play') {
    const demo = query.get('demo');
    if (demo === 'music-box') {
      const {lens, issue} = readMusicBox(query);
      const path = musicBoxPath(lens);
      return !issue && path === target.pathname + target.search ? location.origin + path : null;
    }
    if (demo === 'porcelain') {
      const {recipe, issue} = readRecipe(query);
      const path = porcelainPath(recipe);
      return !issue && path === target.pathname + target.search ? location.origin + path : null;
    }
    if (!demo || !demos.has(demo) || !only('space', 'demo', 'beacon', 'indigo')) return null;
    if (query.has('beacon') && (demo !== 'lantern' || !isBeacon(query.get('beacon')!))) return null;
    if (query.has('indigo')) {
      const value = query.get('indigo')!;
      if (demo !== 'astra' || !/^[1-9]\d{0,4}$/.test(value) || Number(value) > 65534) return null;
    }
  } else return null;
  return location.origin + '/?' + query.toString();
}

/**
 * Lazy-import this module on an explicit export. Pass an axis-aligned square in the existing
 * canvas coordinates. The image includes its own white quiet zone. False leaves the canvas intact.
 */
export function drawShareQr(ctx: CanvasRenderingContext2D, href: string | URL, x: number, y: number, size: number) {
  const link = shareTarget(href);
  if (!link || ![x, y, size].every(Number.isFinite) || size <= 0) return false;
  const transform = ctx.getTransform();
  if (transform.b || transform.c || transform.a <= 0 || transform.d <= 0) return false;
  const side = Math.floor(size * Math.min(transform.a, transform.d));
  const left = Math.round(x * transform.a + transform.e);
  const top = Math.round(y * transform.d + transform.f);
  if (left < 0 || top < 0 || left + side > ctx.canvas.width || top + side > ctx.canvas.height) return false;
  const url = new URL(link);
  const brief = url.searchParams.get('space') === 'portfolio';
  // Keep the public address intact. Two consecutive segments avoid the dense
  // patterns seen on these closely related URLs, while retaining automatic masking.
  const qr = brief || url.searchParams.has('book')
    ? QrCode.encodeSegments([url.origin, url.pathname + url.search].flatMap(part => QrSegment.makeSegments(part)), Ecc.QUARTILE)
    : QrCode.encodeText(link, url.searchParams.get('demo') === 'porcelain' ? Ecc.QUARTILE : Ecc.MEDIUM);
  let step = Math.floor(side / (qr.size + 8));
  // WorkBrief embeds a 360px square at 120px. Give each module whole pixels at both scales.
  if (brief && side === 360) step -= step % 3;
  if (step < 2) return false;
  const margin = Math.floor((side - step * qr.size) / 2);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';
  ctx.filter = 'none';
  ctx.fillStyle = '#fff';
  ctx.fillRect(left, top, side, side);
  ctx.fillStyle = '#092239';
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      if (qr.getModule(col, row)) ctx.fillRect(left + margin + col * step, top + margin + row * step, step, step);
    }
  }
  ctx.restore();
  return true;
}
