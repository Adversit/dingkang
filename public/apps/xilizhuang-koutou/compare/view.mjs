import * as T from 'three';
import {asset} from '../files.mjs';
import { earthUrl, mapsUrl } from '../fair/geo-reference.mjs';
import { locate } from './pick.mjs';
import { GLTFLoader } from '/apps/yourwar-battle-forge/assets/vendor/GLTFLoader.js';
const by = (id) => document.getElementById(id),
  stage = by('stage'),
  panels = [...stage.querySelectorAll('section')],
  status = by('status');
let mode = 'both',
  plan = false,
  route = true,
  zoom = 1,
  yaw = -0.45,
  tilt = 0.8,
  panX = 0,
  panZ = 0,
  frame = 0,
  span = 1600;
let rendering = false,
  renderer;
const items = ['village', 'town'].map((key, i) => {
  const label = document.createElement('article');
  const name = ['西李庄村', '口头镇'][i];
  label.innerHTML =
    '<div class="topline"><div class="name"><h2>' +
    name +
    '</h2><div class="description">边长 1.2 公里</div></div><button class="save" disabled>保存模型 ↓</button></div><div class="scale"><span></span><b></b></div>';
  by('labels').append(label);
  const save = label.querySelector('button');
  save.setAttribute('aria-label', '保存' + name + '模型 GLB');
  return { name, key, label, panel: panels[i], save, scale: label.querySelector('.scale') };
});
const ctl = [...document.querySelectorAll('[data-mode]')];
function on(id, fn) {
  by(id).addEventListener('click', fn);
}
on('papers', () => {
  flight = null;
  for (const item of items) {
    const link = document.querySelector('[data-satellite="' + item.key + '"]');
    link.hidden = !item.survey;
    if (item.survey) {
      const { origin, center } = item.survey;
      link.href = mapsUrl(origin, { x: center[0] + panX, z: center[1] + panZ }, 'satellite', 16 + Math.log2(zoom));
    }
  }
  by('credits').showModal();
  by('credits').scrollTop = 0;
});
on('close', () => by('credits').close());
function request() {
  if (!rendering || frame || document.hidden) return;
  frame = requestAnimationFrame(now => {
    frame = 0;
    if (!rendering || document.hidden) return;
    if (flight) fly(now);
    draw();
    if (flight) request();
  });
}
function pressed(id, value) {
  by(id).setAttribute('aria-pressed', String(value));
}
function instructions() {
  if (zoom > 1) {
    if (innerWidth < 850) return '拖动平移 · 双指缩放';
    return plan ? '正北朝上 · 拖动平移' : '拖动平移，按住空格拖动可旋转。';
  }
  if (plan) return '点选查卫星图 · 正北朝上';
  if (innerWidth < 850) return '点选查卫星图 · 拖动旋转';
  return '点选街巷查卫星图，拖动旋转，放大后可平移。';
}
function update() {
  for (const b of ctl) b.setAttribute('aria-pressed', String(mode === b.dataset.mode));
  for (const item of items) item.panel.hidden = item.label.hidden = mode !== 'both' && item.key !== mode;
  cancelSpot();
  syncZoom();
  by('guide').textContent = instructions();
  pressed('tilt', !plan);
  pressed('north', plan);
  pressed('route', route);
  request();
}
function setZoom(value) {
  zoom = T.MathUtils.clamp(value, 1, 12);
  if (zoom === 1) panX = panZ = 0;
  update();
}
function home() {
  plan = false;
  tilt = 0.8;
  yaw = -0.45;
  route = true;
  setZoom(1);
}
on('tilt', () => {
  plan = false;
  tilt = 0.8;
  yaw = -0.45;
  update();
});
on('north', () => {
  plan = true;
  yaw = 0;
  tilt = Math.PI / 2;
  update();
});
on('route', () => {
  route = !route;
  update();
});
on('minus', () => setZoom(zoom / 1.5));
on('plus', () => setZoom(zoom * 1.5));
on('reset', home);
for (const b of ctl)
  b.onclick = () => {
    mode = b.dataset.mode;
    update();
  };
async function restore(item) {
  const source = await fetch(asset('compare/' + item.key + '.bin'));
  if (!source.ok) throw Error('Model ' + source.status);
  const glb = await new Response(source.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const scene = (await new GLTFLoader().parseAsync(glb, '')).scene;
  const stats = scene.children[0].userData;
  item.survey = stats;
  item.label.querySelector('.description').textContent = stats.footprints + ' 个建筑轮廓';
  item.save.disabled = false;
  item.save.onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
    a.download = item.name + '-行唐-1200米.glb';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  };
  const camera = new T.OrthographicCamera(-800, 800, 800, -800, 10, 7000);
  const light = new T.DirectionalLight(0xffefd9, 2.63);
  light.position.set(-730, 880, -430);
  light.castShadow = true;
  const shadow = light.shadow;
  Object.assign(shadow.camera, { top: 950, bottom: -950, left: -950, right: 950, near: 50, far: 2600 });
  shadow.mapSize.setScalar(innerWidth < 620 ? 1024 : 2048);
  shadow.bias = -0.00015;
  shadow.normalBias = 0.42;
  shadow.autoUpdate = false;
  shadow.needsUpdate = true;
  scene.add(light, light.target, new T.HemisphereLight(0xf6faff, 0xffe5bf, 1.72));
  scene.traverse((n) => {
    if (!n.isMesh) return;
    if (n.name.startsWith('地形')) item.ground = n;
    if (n.name.startsWith('候选')) item.path = n;
    n.castShadow = n.name.startsWith('Walls') || n.name.startsWith('Roofs') || n.name.includes('秋林');
    n.receiveShadow = true;
  });
  if (!item.path || !item.ground) throw Error('missing road or terrain layer');
  item.scene = scene;
  item.cam = camera;
  item.center = item.key === 'village' ? 34 : 45;
}
function draw() {
  const { width, height, x: start, y: top } = stage.getBoundingClientRect();
  const ratio = Math.min(2, devicePixelRatio, Math.sqrt(2600000 / (width * height)));
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  if (
    renderer.domElement.width !== Math.floor(width * ratio) ||
    renderer.domElement.height !== Math.floor(height * ratio)
  )
    renderer.setSize(width, height, false);
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  const fits = items.filter((i) => !i.panel.hidden).map((item) => [item, item.panel.getBoundingClientRect()]);
  const w = Math.min(...fits.map((v) => v[1].width)),
    h = Math.min(...fits.map((v) => v[1].height));
  const small = h < 410,
    raise = small ? 12 : 22;

  // The orthographic cameras have identical metres per CSS pixel, even when two panel heights differ by a pixel.
  span =
    Math.max((plan ? 1270 : 1690) / (0.95 * w), (plan ? 1280 : 1320) / Math.max(150, h - (small ? 40 : 100))) / zoom;

  for (const [item, box] of fits) {
    const { scene, cam, path, center, scale } = item;
    const [x, y, iw, ih] = [box.x - start, height + top - box.bottom, box.width, box.height];
    renderer.setViewport(x, y, iw, ih);
    renderer.setScissor(x, y, iw, ih);
    path.visible = route;
    const r = 3000,
      ct = Math.cos(tilt),
      st = Math.sin(tilt),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw);
    cam.up.set(-sy * st, ct, -cy * st);
    cam.position.set(panX + sy * ct * r, center + st * r, panZ + cy * ct * r);
    cam.lookAt(panX, center, panZ);
    cam.left = -iw * 0.5 * span;
    cam.right = -cam.left;
    cam.top = (ih * 0.5 + raise) * span;
    cam.bottom = (-ih * 0.5 + raise) * span;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    positionPin(item, iw, ih);
    const n = [500, 200, 100, 50, 25, 10, 5, 2, 1].find((m) => m / span < Math.min(92, w * 0.25)) || 1;
    scale.firstChild.textContent = n + ' m';
    scale.lastChild.style.width = n / span + 'px';
  }
  stage.dataset.view = [
    mode,
    plan ? 'north' : 'tilt',
    zoom.toFixed(2),
    yaw.toFixed(2),
    tilt.toFixed(2),
    Math.round(panX),
    Math.round(panZ),
    +route,
  ].join(' ');
}
let held = false;
const pointers = new Map();
const limit = (a) => Math.max(-570, Math.min(570, a));
const pin = by('pin'), links = by('spot-links');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let selected, flight;

function cancelSpot() {
  if (!selected) return;
  selected = flight = null;
  links.hidden = pin.hidden = true;
  by('satellite').removeAttribute('href');
  by('earth').removeAttribute('href');
  by('guide').textContent = instructions();
}

function positionPin(item, width, height) {
  if (selected?.item !== item) return;
  const projected = selected.point.clone().project(item.cam);
  const x = (projected.x + 1) * width / 2, y = (1 - projected.y) * height / 2;
  pin.hidden = x < 12 || x > width - 12 || y < 26 || y > height;
  pin.style.left = x + 'px';
  pin.style.top = y + 'px';
}

function fly(now) {
  const t = reduce.matches ? 1 : T.MathUtils.smootherstep(now, flight.start, flight.start + 580);
  const target = selected.point;
  panX = T.MathUtils.lerp(flight.x, limit(target.x), t);
  panZ = T.MathUtils.lerp(flight.z, limit(target.z), t);
  zoom = T.MathUtils.lerp(flight.zoom, Math.max(flight.zoom, 3.6), t);
  if (t === 1) flight = null;
  syncZoom();
}

function selectAt(item, x, y) {
  if (!rendering) return;
  const spot = locate(item, x, y);
  if (!spot) return cancelSpot();
  selected = { item, ...spot };
  const { origin } = item.survey;
  by('satellite').href = mapsUrl(origin, spot, 'satellite', 19);
  by('earth').href = earthUrl(origin, spot);
  item.label.append(pin, links);
  links.hidden = false;
  by('guide').textContent = item.name + ' · 模型地表约 ' + Math.round(spot.elevation) + ' 米';
  flight = { start: performance.now(), x: panX, z: panZ, zoom };
  request();
}

function selectPanel(clientX, clientY) {
  for (const item of items) {
    if (item.panel.hidden) continue;
    const box = item.panel.getBoundingClientRect();
    if (clientX < box.left || clientX >= box.right || clientY < box.top || clientY >= box.bottom) continue;
    selectAt(item, (clientX - box.left) * 2 / box.width - 1, 1 - (clientY - box.top) * 2 / box.height);
    return;
  }
}

function syncZoom() {
  by('meter').textContent = Number(zoom.toFixed(1)) + '×';
  by('minus').disabled = zoom <= 1;
  by('plus').disabled = zoom >= 12;
}
on('dismiss', () => {
  cancelSpot();
  stage.focus({preventScroll:true});
});
stage.addEventListener('keydown', e => {
  if (e.key === 'Escape' && selected) {
    cancelSpot();
    stage.focus({preventScroll:true});
  }
});

const distance = () => {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
function turn(x, y) {
  cancelSpot();
  yaw -= x * 0.009;
  tilt = T.MathUtils.clamp(tilt + y * 0.006, 0.24, 1.48);
  request();
}
function pan(x, y) {
  cancelSpot();
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    f = y / Math.sin(tilt);
  panX = limit(panX - span * (c * x + s * f));
  panZ = limit(panZ - span * (c * f - s * x));
  request();
}
let tap = null, initialZoom;
const overControl = e => e.target.closest('button, a, #spot-links');
// Keep a drag inside the model from starting a native fling and swallowing the next button tap.
stage.addEventListener(
  'touchmove',
  (e) => {
    if (!overControl(e) && e.cancelable) e.preventDefault();
  },
  { passive: false }
);
stage.onpointerdown = (e) => {
  if (overControl(e) || e.button !== 0 || pointers.size >= 2 || !rendering) return;
  tap = !pointers.size && e.isPrimary ? e : null;
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
};
stage.onpointermove = (e) => {
  const a = pointers.get(e.pointerId);
  if (!a) return;
  if (tap) {
    if (Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 6) return;
    tap = null;
  }
  const last = pointers.size === 2 ? distance() : 0;
  const dx = e.clientX - a.x,
    dy = e.clientY - a.y;
  a.x = e.clientX;
  a.y = e.clientY;
  if (pointers.size === 2) {
    if (last > 4) setZoom((zoom * distance()) / last);
    return;
  }
  if (plan || (zoom > 1 && !held)) {
    if (zoom > 1) pan(dx, dy);
  } else turn(dx, dy);
};
stage.onlostpointercapture = stage.onpointercancel = e => {
  if (pointers.delete(e.pointerId)) tap = null;
};
stage.onpointerup = e => {
  if (!pointers.delete(e.pointerId) || !tap) return;
  if (Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) >= 6) tap = null;
};
stage.onclick = e => {
  if (overControl(e) || !tap || e.detail > 1) return;
  const {clientX,clientY} = tap;
  tap = null;
  initialZoom = zoom;
  selectPanel(clientX,clientY);
};
stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    setZoom(zoom * Math.exp(-e.deltaY * 0.0018));
  },
  { passive: false }
);
stage.ondblclick = (e) => {
  if (overControl(e)) return;
  tap = null;
  setZoom(initialZoom > 1 ? 1 : 2.5);
};
stage.onkeydown = (e) => {
  if (e.target !== stage || !rendering) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    const item = items[mode === 'town' || (mode === 'both' && e.shiftKey) ? 1 : 0];
    const { cam } = item;
    selectAt(item, 0, -(cam.top + cam.bottom) / (cam.top - cam.bottom));
    if (selected) by('satellite').focus({preventScroll:true});
    return;
  }
  if (e.code === 'Space') {
    held = true;
    e.preventDefault();
    return;
  }
  const step = { ArrowUp: [0, 18], ArrowDown: [0, -18], ArrowLeft: [16, 0], ArrowRight: [-16, 0] }[e.key];
  if (step) {
    e.preventDefault();
    if (zoom > 1) pan(...step);
    else if (!plan) turn(...step);
  }
  if (e.key === '0') home();
  if (e.key === '=' || e.key === '+') setZoom(zoom * 1.5);
  if (e.key === '-') setZoom(zoom / 1.5);
};
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') held = false;
});
window.addEventListener('blur', () => {
  held = false;
  pointers.clear();
  tap = null;
});
window.addEventListener('resize', update);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
    pointers.clear();
    tap = null;
  } else request();
});
new ResizeObserver(request).observe(stage);
function error(msg) {
  cancelSpot();
  status.hidden = false;
  status.firstChild.textContent = msg + ' ';
  document.querySelector('.bar').inert = true;
  rendering = false;
  stage.dataset.error = msg;
}
async function start() {
  update();
  try {
    await Promise.all(items.map(restore));
  } catch (e) {
    console.error(e);
    error('模型未能打开，请检查网络并使用新版浏览器。');
    return;
  }
  try {
    const canvas = document.createElement('canvas');
    if (!canvas.getContext('webgl2', { antialias: true, alpha: true })) throw Error('no WebGL2');
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.autoClear = false;
    canvas.addEventListener('webglcontextlost', () => error('图形连接已中断。可直接保存模型或刷新页面。'));
    canvas.addEventListener('webglcontextrestored', () => {
      for (const item of items)
        item.scene.traverse((o) => {
          if (o.shadow) o.shadow.needsUpdate = true;
        });
      document.querySelector('.bar').inert = false;
      rendering = true;
      status.hidden = true;
      delete stage.dataset.error;
      request();
    });
    stage.insertBefore(canvas, by('labels'));
    rendering = true;
    draw();
    status.hidden = true;
  } catch (e) {
    error('当前设备无法显示三维。可点「保存模型」下载原件。');
    if (e.message !== 'no WebGL2') console.error(e);
  }
}
start();
