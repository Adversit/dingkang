import {asset} from '../files.mjs';
import {
  encounters, pourTea, polish, woodSections, weights, oneJin, weigh, landscapePages, upsideDown, turnPage,
} from './encounters.mjs';
import { teaTable, woodBench, potato, scaleStand, landscapeCrop, paintLandscape } from './encounter-art.mjs';

function tea({work, hint, note, finish, signal}) {
  work.innerHTML = `<div class="meet-table">${teaTable()}
    <div class="meet-cups">${['左盏', '右盏'].map(side =>
      `<button type="button" aria-label="给${side}添茶"></button>`).join('')}</div>
    </div>`;
  const buttons = [...work.querySelectorAll('button')];
  const liquids = work.querySelectorAll('.meet-liquid');
  const steam = work.querySelectorAll('.meet-steam');
  let cups = [0, 0], hold, frame;
  function draw(levels) {
    levels.forEach((amount, i) => {
      liquids[i].setAttribute('transform', 'translate(0 ' + (64 - amount * 55) + ')');
      steam[i].style.opacity = amount;
    });
  }
  function cancel() {
    cancelAnimationFrame(frame);
    hold = undefined;
    delete work.dataset.pour;
    draw(cups);
  }
  function commit(i, result) {
    cups = result.cups;
    cancel();
    if (cups[i] === 1) {
      buttons[i].disabled = true;
      note(i ? 74 : 69);
      if (result.done) return finish();
      hint('这盏好了。再给另一盏添上。');
      buttons[1 - i].focus({preventScroll: true});
    } else {
      note(i ? 71 : 64);
      hint('再添一点，就到花边了。');
    }
  }
  function pour() {
    const {i, start} = hold;
    const result = pourTea(cups, i, performance.now() - start);
    if (result.cups[i] === 1) return commit(i, result);
    draw(result.cups);
    frame = requestAnimationFrame(pour);
  }
  buttons.forEach((button, i) => {
    button.onpointerdown = e => {
      if (hold || !e.isPrimary || e.button !== 0 || button.disabled) return;
      button.setPointerCapture(e.pointerId);
      hold = {i, pointer: e.pointerId, start: performance.now()};
      work.dataset.pour = i;
      pour();
    };
    button.onpointerup = e => {
      if (hold?.pointer === e.pointerId) commit(i, pourTea(cups, i, performance.now() - hold.start, true));
    };
    button.onlostpointercapture = button.onpointercancel = e => {
      if (hold?.pointer === e.pointerId) cancel();
    };
    button.onclick = e => {
      // The physical tap finished on pointerup. Only keyboard/assistive
      // activations need to supply their own half cup.
      if (e.detail === 0 && !hold) commit(i, pourTea(cups, i, 0, true));
    };
  });
  window.addEventListener('blur', cancel, {signal});
  document.addEventListener('visibilitychange', cancel, {signal});
  signal.addEventListener('abort', cancel);
  draw(cups);
  hint('按住茶盏添茶，或每盏轻点两下。');
}

function wood({work, hint, note, finish}) {
  work.innerHTML = `<div class="meet-table">${woodBench(woodSections)}
    <div class="meet-pin">${Array.from({length:woodSections}, (_,i) =>
      `<button type="button" aria-label="磨亮第 ${i+1} 段" aria-pressed="false"></button>`).join('')}</div>
    </div>`;
  const pin = work.querySelector('.meet-pin'), cloth = work.querySelector('.meet-rag');
  const buttons = [...pin.children], rough = work.querySelectorAll('.meet-rough');
  let mask = 0, drag;
  function stroke(from, to) {
    cloth.setAttribute('transform', `translate(${340 * (to + 0.5) / woodSections} 37) rotate(-14)`);
    const next = polish(mask, from, to);
    if (next.mask === mask) return;
    mask = next.mask;
    buttons.forEach((button, i) => {
      const bright = !!(mask & (1 << i));
      button.setAttribute('aria-pressed', bright);
      rough[i].style.opacity = bright ? 0 : 1;
    });
    note([57, 62, 66, 69, 74][to]);
    if (next.done) {
      cloth.style.opacity = 0;
      drag = undefined;
      finish();
    } else {
      const left = buttons.filter(b=>b.getAttribute('aria-pressed') === 'false').length;
      hint('还有 ' + left + ' 段浅色木纹，继续擦亮。');
    }
  }
  const at = x => {
    const rect = pin.getBoundingClientRect();
    const i = Math.floor((x - rect.left) / rect.width * woodSections);
    return Math.max(0, Math.min(woodSections - 1, i));
  };
  pin.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    pin.setPointerCapture(e.pointerId);
    const i = at(e.clientX);
    drag = {i, pointer: e.pointerId};
    stroke(i, i);
  };
  pin.onpointermove = pin.onpointerup = e => {
    if (drag?.pointer !== e.pointerId) return;
    const from = drag.i, to = at(e.clientX);
    drag.i = to;
    if (e.type === 'pointerup') drag = undefined;
    stroke(from, to);
  };
  pin.onlostpointercapture = pin.onpointercancel = () => { drag = undefined; };
  buttons.forEach((button,i) => {
    button.onclick = e => { if (e.detail === 0) stroke(i, i); };
  });
  cloth.setAttribute('transform', 'translate(34 37) rotate(-14)');
  hint('沿木杖从头擦到尾，也可以分段点。');
}

function balance({work, hint, note, finish}) {
  work.innerHTML = `<div class="meet-table">${scaleStand()}</div>
    <div class="meet-spuds">${weights.map((grams,i) =>
      `<button type="button" aria-pressed="false" aria-label="${grams} 克红薯">
        <svg viewBox="-34 -23 68 46" aria-hidden="true">${potato(i)}</svg>${grams} 克
      </button>`).join('')}</div>`;
  const beam = work.querySelector('.meet-beam'), pans = work.querySelectorAll('.meet-pan');
  const load = work.querySelector('.meet-load');
  const buttons = [...work.querySelectorAll('button')];
  let mask = 0;
  function place(grams) {
    const angle = Math.max(-10, Math.min(10, (grams - oneJin) / 25));
    beam.setAttribute('transform', `rotate(${angle} 170 34)`);
    const radians = angle * Math.PI / 180;
    pans.forEach(pan => {
      const dx = Number(pan.dataset.x) - 170;
      pan.setAttribute('transform', `translate(${170 + dx * Math.cos(radians)} ${34 + dx * Math.sin(radians)})`);
    });
    const selected = [];
    buttons.forEach((button, i) => {
      const on = !!(mask & (1 << i));
      if (on) selected.push(i);
      button.setAttribute('aria-pressed', on);
    });
    load.innerHTML = selected.map((i, j) => {
      const x = selected.length === 1 ? 0 : [-16, 14, -7, 9][j];
      return `<g transform="translate(${x} ${[52,49,36,26][j]}) scale(.76)">${potato(i)}</g>`;
    }).join('');
    const diff = oneJin - grams;
    if (!grams) hint('点红薯上秤，称够 ' + oneJin + ' 克。');
    else if (diff) hint(`${grams} 克，${diff > 0 ? '还差' : '多了'}${Math.abs(diff)} 克。再点可取下。`);
  }
  buttons.forEach((button,i) => {
    button.onclick = () => {
      const result = weigh(mask, i);
      mask = result.mask;
      place(result.grams);
      note(result.done ? 78 : mask & (1 << i) ? 66 : 59);
      if (result.done) finish();
    };
  });
  place(0);
}

async function picturePng(print, signal) {
  // Chromium may postpone a main-thread PNG while the page is still.
  // Give the encoder a transferable copy and leave the original on screen.
  if (window.Worker && window.createImageBitmap && window.OffscreenCanvas?.prototype.convertToBlob) {
    let worker, picture;
    try {
      picture = await createImageBitmap(print);
      if (signal.aborted) return null;
      worker = new Worker(asset('fair/encounter-png.mjs'), {type: 'module'});
      return await new Promise((resolve, reject) => {
        worker.onmessage = e => resolve(e.data);
        worker.onerror = reject;
        signal.addEventListener('abort', () => resolve(null), {once: true});
        worker.postMessage(picture, [picture]);
      });
    } catch (error) {
      console.warn('绘图线程不可用，正在用浏览器画布生成图片。', error);
    } finally {
      picture?.close();
      worker?.terminate();
    }
  }
  return new Promise(resolve => print.toBlob(resolve, 'image/png'));
}

function painting({work, hint, note, finish, signal}) {
  const print = paintLandscape();
  const {x, y, width, height} = landscapeCrop;
  const stride = width / landscapePages;
  const pages = document.createElement('div');
  pages.className = 'meet-pages';
  let mask = upsideDown;
  function reveal() {
    print.setAttribute('aria-label', '落日湾 · 九口子乡东寺渔村原创画作');
    const frame = document.createElement('figure');
    frame.className = 'meet-proof';
    frame.append(print);
    work.replaceChildren(frame);
    finish();
    async function encode() {
      hint('正在生成高清图片…');
      const blob = await picturePng(print, signal);
      if (signal.aborted) return;
      if (!blob) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = '重新生成图片';
        retry.onclick = () => {retry.remove();encode();};
        hint('图片暂时没有生成，画稿已保留。');
        work.append(retry);
        return;
      }
      const url = URL.createObjectURL(blob);
      signal.addEventListener('abort', () => URL.revokeObjectURL(url));
      const image = new Image();
      image.alt = print.getAttribute('aria-label');
      image.onload = () => print.replaceWith(image);
      image.src = url;
      const download = document.createElement('a');
      download.href = url;
      download.download = '行唐-九口子乡-落日湾.png';
      download.textContent = '下载小画';
      work.append(download);
      hint('也可长按或右键保存图片。');
    }
    if (!signal.aborted) encode();
  }
  for (let i = 0; i < landscapePages; i++) {
    const button = document.createElement('button');
    button.type = 'button';
    const piece = document.createElement('canvas');
    piece.width = stride;
    piece.height = height;
    piece.getContext('2d').drawImage(print, x + i * stride, y, stride, height, 0, 0, stride, height);
    function orient() {
      const upside = !!(mask & (1 << i));
      button.dataset.flipped = upside;
      button.setAttribute('aria-label', `翻转第 ${i + 1} 页，天空在${upside ? '下' : '上'}`);
    }
    button.onclick = () => {
      const next = turnPage(mask, i);
      mask = next.mask;
      orient();
      note(mask & (1 << i) ? 62 : 74);
      if (next.done) reveal();
      else hint('让晚霞在上，湖水在下。再点就能翻回来。');
    };
    orient();
    button.append(piece);
    pages.append(button);
  }
  work.append(pages);
  hint('点倒过来的画页，把山和水接起来。');
}

const stations = { village: tea, orchard: wood, market: balance, lake: painting };

export function mountEncounter({root, place, onClose, onComplete, sound}) {
  const story = encounters[place];
  const dialog = document.createElement('dialog');
  dialog.className = 'xk-meet';
  dialog.dataset.place = place;
  dialog.setAttribute('aria-labelledby', 'meet-title');
  dialog.setAttribute('aria-describedby', 'meet-speech meet-hint');
  dialog.innerHTML = `
    <header><b>${story.name}</b><h2 id="meet-title">${story.title}</h2>
      <button type="button" aria-label="离开${story.name}，继续走" class="meet-close">
        <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"><path d="M5 5L19 19 M19 5L5 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      </button>
    </header>
    <p id="meet-speech" aria-live="polite">${story.greeting}</p>
    <div class="meet-work"></div>
    <p id="meet-hint" role="status"></p>
    <footer hidden>
      <details><summary>${story.locale}</summary><p>${story.fact}</p>
        ${story.sources.map(s=>`<a href="${s.url}" rel="noreferrer" target="_blank">${s.label} ↗</a>`).join('')}
      </details>
      <button type="button" class="meet-go">继续走 →</button>
    </footer>`;
  const work = dialog.querySelector('.meet-work'), go = dialog.querySelector('.meet-go');
  const controller = new AbortController();
  const hint = text => {dialog.querySelector('#meet-hint').textContent = text;};
  let complete = false;
  function finish() {
    if (complete || controller.signal.aborted) return;
    complete = true;
    dialog.dataset.done = 'true';
    hint('');
    dialog.querySelector('#meet-speech').textContent = story.farewell;
    dialog.querySelector('footer').hidden = false;
    for (const button of work.querySelectorAll('button')) button.disabled = true;
    go.focus({ preventScroll: true });
    onComplete();
  }
  stations[place]({work, hint, note: n => sound?.(n), finish, signal: controller.signal});
  dialog.querySelector('.meet-close').onclick = go.onclick = () => onClose();
  dialog.addEventListener('cancel', e => {e.preventDefault();onClose();});
  dialog.addEventListener('click', e => e.stopPropagation());
  root.append(dialog);
  dialog.showModal();
  work.querySelector('button').focus({preventScroll: true});
  return () => {
    controller.abort();
    dialog.close();
    dialog.remove();
  };
}
