// North-up, in the same local metres as createWorld. Colours and hatch marks
// are illustrative. Only the supplied surveys determine where features go.
const west = -3900, north = -8400, cell = 10, side = 1200;
const paper = '#eee4c8';
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const fade = (mpp, near, far) => clamp((far - mpp) / (far - near), 0, 1);

function seed(x, y) {
  const a = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  const b = Math.imul(a ^ (a >>> 15), 2654435761);
  return (b ^ (b >>> 16)) >>> 0;
}

function layer(canvas, w, h) {
  const image = canvas.ownerDocument.createElement('canvas');
  image.width = w;
  image.height = h;
  return image.getContext('2d');
}

// The DEM starts on the north-west corner, unlike the centred cover samples.
// A broad north-west light catches the ridges, leaving the measured positions intact.
function hillshade(elevation) {
  // Neighbours are 300 decimetres apart. Exaggerate only the lighting.
  const contrast = 2.3 / 300;
  const light = new Float32Array(401 * 401);
  for (let row = 0, i = 0; row <= 400; row++) {
    const top = Math.max(0, row - 1) * 401, bottom = Math.min(400, row + 1) * 401;
    for (let col = 0; col <= 400; col++, i++) {
      const l = Math.max(0, col - 1), r = Math.min(400, col + 1);
      const x = (elevation[i - col + r] - elevation[i - col + l]) * contrast / (r - l);
      const z = (elevation[bottom + col] - elevation[top + col]) * contrast / ((bottom - top) / 401);
      const sun = (.72 * x + .65 * z + .56) / Math.sqrt(1 + x * x + z * z);
      light[i] = clamp((sun - .56) * 90, -64, 47);
    }
  }
  return light;
}

function sample(grid, col, row) {
  const dx = ((col % 3) + .5) / 3, dz = ((row % 3) + .5) / 3;
  const i = Math.floor(row / 3) * 401 + Math.floor(col / 3);
  const a = grid[i] * (1 - dx) + grid[i + 1] * dx;
  const b = grid[i + 401] * (1 - dx) + grid[i + 402] * dx;
  return a * (1 - dz) + b * dz;
}

// Mix colours only after classifying each source pixel. At close range the
// browser interpolates coloured ink, never the category values themselves.
function ground(canvas, cover, elevation) {
  const relief = elevation ? hillshade(elevation) : null;
  const c = layer(canvas, side, side);
  const image = c.createImageData(side, side);
  const pixels = image.data;
  const pigments = {10: 0x588465, 30: 0xaaba7c, 50: 0xe2c398, 60: 0xd6c397, 80: 0x33776d};
  const gold = [0xe8c77b, 0xd9b76f, 0xe5d498, 0xe1bf7f, 0xc4bc70, 0xd4c575, 0xe7cd8d, 0xd5b966];
  for (let r = 0, i = 0; r < side; r++) {
    for (let col = 0; col < side; col++, i++) {
      const k = cover?.[i], bits = seed(col, r);
      let tint = pigments[k] ?? 0xe5ddbf;
      let tone = (bits & 7) - 3;
      if (k === 40) {
        const u = col * 5 + r, v = r * 5 - col;
        const block = seed(u >> 6, v >> 5);
        tint = gold[(block >>> 7) & 7];
        if ((u & 63) < 4 || (v & 31) < 3) tone -= 8;
      } else if (k === 80) {
        tone = (bits & 3) - 1;
      } else {
        tone += ((seed(col >> 2, r >> 2) >>> 11) & 15) - 7;
      }
      if (cover && r && cover[i - side] !== k) tone += k === 80 ? 25 : 7;
      if (cover && r < side - 1 && cover[i + side] !== k) tone -= 7;
      let shade = 0;
      if (relief && k !== 80) {
        const light = sample(relief, col, r);
        const altitude = sample(elevation, col, r);
        // Subtle bands of ink mark the terrain's twenty-metre steps.
        const band = (altitude % 200) / 200;
        const wash = clamp((altitude - 2000) / 1800, 0, 1);
        shade = (light + (band < .075 ? -7 : band * 6) - 16 * wash) * (k === 50 ? .44 : k === 40 ? .72 : 1);
      }
      const p = i * 4;
      pixels[p] = (tint >> 16) + tone + shade * 1.23;
      pixels[p + 1] = ((tint >> 8) & 255) + tone + shade * .9;
      pixels[p + 2] = (tint & 255) + tone + shade * .39;
      pixels[p + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  return c.canvas;
}

// An individual tree may occupy up to 190 device pixels on a zoomed-in phone.
const sprite = 192;
function glyphs(canvas) {
  const c = layer(canvas, 4 * sprite, sprite);
  c.scale(sprite / 64, sprite / 64);
  for (let i = 0; i < 3; i++) {
    const x = 32 + i * 64;
    const crown = (dx, dy, w, h, color) => {
      c.beginPath();
      c.ellipse(x + dx, dy, w, h, -.21, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    };
    const dark = ['#375e43', '#405d3b', '#2a5546'][i];
    const leaf = ['#749b56', '#8da761', '#578967'][i];
    const tip = ['#b0c774', '#cccd86', '#9ebf77'][i];
    crown(5, 40, 24, 20, '#1d432b53');
    crown(9, 38, 16, 13, dark);
    crown(-5, 36, 20, 18, dark);
    crown(2, 25, 21, 19, dark);
    crown(-14, 24, 12, 13, leaf);
    crown(-1, 12 + i * 2, 13, 10, leaf);
    crown(10, 24, 12, 12, leaf);
    crown(-8, 25, 15, 14, leaf);
    crown(9, 33, 11, 10, ['#527846', '#6e8c50', '#42775c'][i]);
    crown(-14, 19, 10, 9, tip);
    crown(-4, 12 + i * 2, 9, 8, tip);
    c.strokeStyle = '#f6e6aa99';
    c.lineCap = 'round';
    c.lineWidth = 2;
    c.beginPath(); c.arc(x - 13, 22, 10, 3, 4.6); c.stroke();
    c.beginPath(); c.arc(x + 10, 26, 7, 4.4, 5.7); c.stroke();
    c.beginPath(); c.arc(x - 6, 32, 7, 1.6, 2.8); c.stroke();
  }
  c.strokeStyle = '#698253aa';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.stroke(new Path2D('M221 46l-13 -15 M226 39l3 -22 M233 45l10 -11'));
  c.strokeStyle = '#fcf3be';
  c.stroke(new Path2D('M217 40l-10 -13 M226 36l1 -17'));
  return c.canvas;
}

// A faint fibrous print on the paper, aligned to metres like the crop lines.
function paperPattern(canvas) {
  const c = layer(canvas, 192, 192);
  const image = c.createImageData(192, 192);
  const flecks = [[102, 62, 36, 255], [255, 245, 185, 255]];
  for (let i = 0; i < 4500; i++) {
    const n = seed(i, 892);
    const x = n % 192, y = (n >>> 11) % 192;
    const color = flecks[i % 2];
    image.data.set(color, 4 * (y * 192 + x));
    if (i % 5 === 0 && x < 191) image.data.set(color, 4 * (y * 192 + x + 1));
  }
  c.putImageData(image, 0, 0);
  return c.canvas;
}

function fieldPattern(canvas) {
  const c = layer(canvas, 256, 256);
  c.lineWidth = 1.35;
  for (let i = -48; i < 256; i += 16) {
    c.strokeStyle = i % 64 ? '#94703252' : '#8a66236d';
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 48, 256); c.stroke();
    c.strokeStyle = i % 64 ? '#fff6bd8f' : '#fff6bda3';
    c.beginPath(); c.moveTo(i + 3, 0); c.lineTo(i + 51, 256); c.stroke();
  }
  for (let i = 0; i < 340; i++) {
    const bits = seed(i, 777);
    c.fillStyle = i % 3 ? '#93652f40' : '#fff7c775';
    c.fillRect(bits & 255, (bits >>> 8) & 255, 2, 4);
  }
  return c.canvas;
}

function wavePattern(canvas) {
  const c = layer(canvas, 384, 256);
  c.lineCap = 'round';
  for (let i = 0; i < 105; i++) {
    const bits = seed(i, 142);
    const x = 12 + bits % 320, y = 7 + ((bits >>> 13) % 237);
    const len = 7 + (bits >>> 26) * .68;
    c.strokeStyle = i % 3 ? '#b1d9be7d' : '#174e496e';
    c.lineWidth = i % 4 === 0 ? 2.8 : 1.4;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + len * .47, y + 3, x + len, y); c.stroke();
    if (i % 7 === 0) { c.beginPath(); c.moveTo(x + 3, y + 4); c.lineTo(x + len * .63, y + 4); c.stroke(); }
  }
  return c.canvas;
}

function ring(path, points) {
  path.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) path.lineTo(...points[i]);
  path.closePath();
}

const roofColors = ['#536267', '#64777a', '#7d7770', '#b9684b', '#a55239', '#afa99f', '#d1bfa0'];
const midpoint = ([a, b], [x, y]) => [(a + x) / 2, (b + y) / 2];
const distance = ([a, b], [x, y]) => Math.hypot(a - x, b - y);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Roof ridges follow the actual long sides of four-corner footprints. Preserve
// every corner on irregular and supplementary outlines without inventing walls.
function blocks(buildings) {
  const tiles = new Map();
  for (const f of buildings) {
    const p = f.points;
    const key = Math.floor(p[0][0] / 384) + ',' + Math.floor(p[0][1] / 384);
    if (!tiles.has(key)) tiles.set(key, {
      west: Infinity, north: Infinity, east: -Infinity, south: -Infinity,
      fill: roofColors.map(() => new Path2D()), outline: new Path2D(),
      shade: new Path2D(), ridge: new Path2D(), tiles: new Path2D(), rim: new Path2D(),
    });
    const tile = tiles.get(key);
    for (const [x, z] of p) {
      tile.west = Math.min(tile.west, x); tile.east = Math.max(tile.east, x);
      tile.north = Math.min(tile.north, z); tile.south = Math.max(tile.south, z);
    }
    const uncertain = f.waterOverlap || f.roadOverlap;
    const high = f.heightM ?? f.estimatedHeightM;
    // Use the same brick-vs-slate selection as the three-dimensional view.
    const mixed = Math.imul(f.id ^ (f.part ?? 1), 0x9e3779b1);
    const pick = (mixed ^ (mixed >>> 16)) >>> 0;
    const roof = pick % 5 < 2 ? 3 + (pick >>> 9) % 2 : (pick >>> 9) % 3;
    const tint = uncertain ? 6 : high > 0 ? roof : 5;
    ring(tile.fill[tint], p);
    if (uncertain) continue;
    ring(tile.outline, p);
    if (!(high > 0)) continue;
    if (p.length !== 4) {
      // Catch light on the north- and west-facing edges of irregular terraces.
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        if (b[0] - a[0] > b[1] - a[1]) {
          tile.rim.moveTo(...a);
          tile.rim.lineTo(...b);
        }
      }
      continue;
    }
    const wide = distance(p[0], p[1]) >= distance(p[1], p[2]);
    const [a, b, c, d] = wide ? p : [p[1], p[2], p[3], p[0]];
    const l = midpoint(a, d), r = midpoint(b, c);
    const light = a[0] + a[1] + b[0] + b[1] > c[0] + c[1] + d[0] + d[1];
    ring(tile.shade, light ? [l, r, b, a] : [l, r, c, d]);
    tile.ridge.moveTo(...l); tile.ridge.lineTo(...r);
    const n = clamp(Math.round(distance(l, r) / .92), 1, 65);
    for (let j = 1; j < n; j++) {
      tile.tiles.moveTo(...lerp(a, b, j / n)); tile.tiles.lineTo(...lerp(d, c, j / n));
    }
  }
  return [...tiles.values()];
}

function roads(world) {
  const all = [new Path2D(), new Path2D(), new Path2D()];
  const kinds = new Map(world.data.ways);
  for (const {a, b, way} of world.edges) {
    const kind = kinds.get(way);
    const path = all[kind === 'primary' ? 2 : kind === 'tertiary' ? 1 : 0];
    path.moveTo(a.x, a.y);
    path.lineTo(b.x, b.y);
  }
  const route = new Path2D();
  for (const [i, p] of world.route.entries()) {
    if (i === 0) route.moveTo(p.x, p.y);
    else route.lineTo(p.x, p.y);
  }
  return {all, route};
}

function stroke(c, path, width, color) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(path);
}

function fill(c, path, color) {
  c.fillStyle = color;
  c.fill(path);
}

// Place pre-painted tiles on the metre grid. This also avoids the first-zoom
// stall observed on Chrome when a repeating CanvasPattern is minified.
function repeat(c, tile, rect, size, alpha) {
  if (!alpha) return;
  const w = tile.width * size, h = tile.height * size;
  const left = Math.floor(rect.x / w), top = Math.floor(rect.z / h);
  const right = Math.ceil((rect.x + rect.w) / w), bottom = Math.ceil((rect.z + rect.h) / h);
  c.globalAlpha = alpha;
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) c.drawImage(tile, col * w, row * h, w, h);
  }
  c.globalAlpha = 1;
}

function land(c, {base, textures}, rect, mpp) {
  // Crop to visible cells plus one for edge filtering. At 0.14 m/px and
  // DPR 2, drawing the entire raster would request a 171,429 px-wide image.
  const left = clamp(Math.floor((rect.x - west) / cell) - 1, 0, side);
  const top = clamp(Math.floor((rect.z - north) / cell) - 1, 0, side);
  const right = clamp(Math.ceil((rect.x + rect.w - west) / cell) + 1, 0, side);
  const bottom = clamp(Math.ceil((rect.z + rect.h - north) / cell) + 1, 0, side);
  const w = right - left, h = bottom - top;
  if (!w || !h) return;
  c.drawImage(base, left, top, w, h, west + left * cell, north + top * cell, w * cell, h * cell);
  const alpha = fade(mpp, 1.1, 2.65);
  if (!textures || !alpha) return;
  const {cover, faces, rows} = textures;
  // Reveal additional crowns gradually. Most stay hidden when the viewport
  // spans several kilometres and a single tree is only a handful of pixels.
  const detail = fade(mpp, .58, 1.4);
  const crowns = [alpha, fade(mpp, .82, 1.7), detail, fade(mpp, .52, 1.03)];
  const mid = fade(mpp, .16, .55);
  const plots = new Path2D();
  for (let r = top; r < bottom; r++) {
    const z = north + r * cell;
    for (let col = left; col < right; col++) {
      const k = cover[r * side + col];
      const x = west + col * cell;
      if (k === 40) {
        const start = col;
        while (col + 1 < right && cover[r * side + col + 1] === 40) col++;
        plots.rect(x, z, (col + 1 - start) * cell, cell);
        continue;
      }
      if (k !== 10 && k !== 30) continue;
      const bits = seed(col, r);
      const grass = k === 30;
      const strength = grass ? detail * .7 : crowns[bits & 3];
      if (!strength || (grass ? bits % 3 !== 0 : !(bits & 15))) continue;
      const diameter = grass ? 5 : 8 + ((bits >>> 21) & 7) * .76;
      c.globalAlpha = strength;
      c.drawImage(faces, (grass ? 3 : (bits >>> 6) % 3) * sprite, 0, sprite, sprite,
        x + 1 + ((bits >>> 9) & 7) - diameter * .5, z + 1 + ((bits >>> 17) & 7) - diameter * .5, diameter, diameter);
    }
  }
  c.globalAlpha = 1;
  c.save(); c.clip(plots);
  repeat(c, rows, rect, .55, .54 * alpha * (1 - mid));
  repeat(c, rows, rect, .165, .78 * mid);
  c.restore();
}

function reservoir(rings) {
  const path = new Path2D();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of rings) {
    ring(path, p);
    for (const [x, z] of p) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  }
  return {path, minX, maxX, minZ, maxZ};
}

function shoreline(c, {path: lake, minX, maxX, minZ, maxZ}, wave, rect, mpp) {
  const shore = Math.max(16, 3.8 * mpp);
  if (minX > rect.x + rect.w + shore || maxX < rect.x - shore || minZ > rect.z + rect.h + shore || maxZ < rect.z - shore) return;
  const water = c.createLinearGradient(0, minZ, 0, maxZ);
  water.addColorStop(0, '#528f79');
  water.addColorStop(.53, '#286c64');
  water.addColorStop(1, '#175157');
  stroke(c, lake, shore, '#ead6a2');
  c.fillStyle = water; c.fill(lake, 'evenodd');
  c.save();
  c.clip(lake, 'evenodd');
  stroke(c, lake, 120, '#96c39b36');
  stroke(c, lake, 62, '#9dceaa40');
  stroke(c, lake, 25, '#c3deac55');
  const close = fade(mpp, 1, 5);
  const x = Math.max(minX, rect.x), z = Math.max(minZ, rect.z);
  const area = {x, z, w: Math.min(maxX, rect.x + rect.w) - x, h: Math.min(maxZ, rect.z + rect.h) - z};
  repeat(c, wave, area, 3.1, (1 - close) * .83);
  repeat(c, wave, area, .52, close);
  c.restore();
  stroke(c, lake, clamp(.85 * mpp, 1.5, 15), '#215948cc');
}

function settle(c, parts, rect, mpp) {
  const detail = fade(mpp, 1.4, 4.1);
  const near = fade(mpp, .55, 1.55);
  const tileLines = fade(mpp, .18, .5);
  for (const t of parts) {
    if (t.west > rect.x + rect.w + 3 || t.east < rect.x - 3 || t.north > rect.z + rect.h + 3 || t.south < rect.z - 3) continue;
    if (detail) {
      c.save();
      c.translate(.78, 1.18);
      c.globalAlpha = detail;
      fill(c, t.outline, '#55382b5c');
      c.restore();
    }
    for (let i = 0; i < roofColors.length; i++) fill(c, t.fill[i], roofColors[i]);
    if (detail) {
      c.globalAlpha = detail;
      fill(c, t.shade, '#372b274f');
      stroke(c, t.outline, Math.max(.18, mpp * .55), '#493832a3');
    }
    if (tileLines) {
      c.globalAlpha = tileLines;
      stroke(c, t.tiles, .105, '#ffeda773');
    }
    if (near) {
      c.globalAlpha = near;
      stroke(c, t.rim, Math.max(.21, mpp * .72), '#fff2c7b0');
      stroke(c, t.ridge, Math.max(.22, mpp * .7), '#ffe1acdb');
    }
    c.globalAlpha = 1;
  }
}

function lanes(c, {all, route}, mpp, clean) {
  const widths = [clamp(4, 1.43 * mpp, 21 * mpp), clamp(5.6, 2.25 * mpp, 28 * mpp), clamp(7, 2.9 * mpp, 34 * mpp)];
  for (const [i, path] of all.entries()) stroke(c, path, widths[i] + 1.8 * mpp, '#725537bd');
  for (const [i, path] of all.entries()) stroke(c, path, widths[i], i === 2 ? '#ffe4a3' : '#fff7d8');
  if (mpp < 1.5) {
    c.save();
    c.globalAlpha = fade(mpp, .65, 1.5);
    c.setLineDash([4, 4]);
    stroke(c, all[2], .22, '#ad7b50');
    c.restore();
  }
  if (clean) return;
  const size = 4 + 3 * fade(mpp, .38, 7);
  stroke(c, route, (size + 5) * mpp, '#fff5cdde');
  stroke(c, route, (size + 3) * mpp, '#19394b');
  stroke(c, route, size * mpp, '#f2643e');
}

export function createPlan(canvas, world, buildings, cover, elevation = null) {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('无法打开二维路线画布');
  const lake = reservoir(world.data.reservoir.rings);
  const base = cover || elevation ? ground(canvas, cover, elevation) : null;
  const textures = cover ? {
    cover, faces: glyphs(canvas),
    rows: fieldPattern(canvas),
  } : null;
  let atlas = {lake, base, textures, ways: roads(world), parts: blocks(buildings),
    grain: paperPattern(canvas),
    wave: wavePattern(canvas)};
  return {
    draw({x, z, mpp, width, height}, clean = false) {
      if (!atlas || !(mpp > 0) || !(width > 0) || !(height > 0)) return;
      const dpr = clamp(globalThis.devicePixelRatio || 1, 1, 2);
      const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const rect = {x: x - width * mpp / 2, z: z - height * mpp / 2, w: width * mpp, h: height * mpp};
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.setLineDash([]);
      c.imageSmoothingEnabled = true;
      c.fillStyle = paper; c.fillRect(0, 0, w, h);
      c.setTransform(w / rect.w, 0, 0, h / rect.h, -rect.x * w / rect.w, -rect.z * h / rect.h);
      c.lineCap = c.lineJoin = 'round';
      if (atlas.base) land(c, atlas, rect, mpp);
      shoreline(c, atlas.lake, atlas.wave, rect, mpp);
      settle(c, atlas.parts, rect, mpp);
      const near = fade(mpp, .3, 1);
      repeat(c, atlas.grain, rect, 1.2, .115 * fade(mpp, 1, 2.3) * (1 - near));
      repeat(c, atlas.grain, rect, .22, .112 * near);
      lanes(c, atlas.ways, mpp, clean);
      c.restore();
    },
    dispose() {
      atlas = null;
    },
  };
}
