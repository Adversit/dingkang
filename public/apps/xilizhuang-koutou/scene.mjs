import { STOPS, KEEPSAKES, regionAt, forkLeg } from './world.mjs';
import { drawLandmark, drawWalker } from './art.mjs';

const Y = 0.72,
  CELL = 360;

const motifs = {
  kite: 'M0 -13 L11 -3 L0 7 L-11 -3 Z M0 7 Q-8 9 -4 12 Q-4 9 0 9 Q5 9 3 14 Q9 9 0 7',
  wheat: 'M-1 13 V-6 H1 V13 Z M0 -14 Q-6 -8 0 -5 Q6 -8 0 -14 M-9 -9 Q-9 -2 0 0 Q-1 -8 -9 -9 M9 -9 Q9 -2 0 0 Q1 -8 9 -9 M-9 0 Q-9 7 0 9 Q-1 1 -9 0 M9 0 Q9 7 0 9 Q1 1 9 0',
  bell: 'M-11 6 Q-8 4 -8 -2 Q-8 -9 -2 -10 V-13 H2 V-10 Q8 -9 8 -2 Q8 4 11 6 Z M-4 8 A4 4 0 0 0 4 8',
  leaf: 'M-1 13 L-1 5 Q-14 0 -13 -7 Q-6 -12 -2 -10 L0 -6 L3 -11 Q11 -12 13 -6 Q12 0 1 5 L1 13 Z',
  plum: 'M0 -3 C-15 -20 15 -20 0 -3 M3 -1 C15 -19 23 7 3 -1 M2 2 C21 10 0 23 2 2 M-2 2 C0 23 -21 10 -2 2 M-3 -1 C-23 7 -15 -19 -3 -1',
  wheel: 'M0 0 H-12 L0 -12 V0 -12 L12 0 H0 12 L-12 0 Z M1 1 L12 1 L1 12 Z',
};
const shapes = new Map();
export function drawKeepsake(ctx, item, x, y, scale = 1) {
  if (!shapes.has(item.id)) shapes.set(item.id, new Path2D(motifs[item.id]));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fffae3';
  ctx.strokeStyle = item.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = item.color;
  ctx.fill(shapes.get(item.id));
  ctx.restore();
}

function sunshine(ctx, width, height, time, region, reduced) {
  const light = ctx.createLinearGradient(0, 0, width * 0.7, height);
  light.addColorStop(0, 'rgba(255,244,173,.28)');
  light.addColorStop(0.46, 'rgba(255,219,161,.02)');
  light.addColorStop(1, region === 'town' ? 'rgba(177,85,45,.14)' : 'rgba(19,77,70,.13)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  if (reduced) return;
  const count = Math.ceil(width / 48);
  for (let i = 0; i < count; i++) {
    const phase = time * 0.85 + i * 2.3;
    const x = ((random(i, 4) * width + time * (11 + i % 7)) % (width + 32)) - 16;
    const y = ((random(i, 7) * height + time * (7 + i % 9)) % (height + 32)) + Math.sin(phase) * 8 - 16;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(245,158,88,.8)' : 'rgba(255,254,201,.88)';
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + i % 2, 1.2, phase, 0, Math.PI * 2);
    ctx.fill();
  }
}
function random(a, b) {
  let n = Math.imul(a ^ 4631, 1597334677) ^ Math.imul(b ^ 9871, 3812015801);
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
function canvasSize(canvas) {
  const width = Math.max(1, canvas.clientWidth),
    height = Math.max(1, canvas.clientHeight),
    dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height, dpr };
}
function stroke(ctx, path, color, width, dash = []) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke(path);
  ctx.setLineDash([]);
}
function fillPoly(ctx, points, color) {
  if (!points.length) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fill();
}
function nearby(seg, x, y) {
  const dx = seg.b.x - seg.a.x,
    dy = seg.b.y - seg.a.y,
    t = Math.max(0, Math.min(1, ((x - seg.a.x) * dx + (y - seg.a.y) * dy) / (seg.length * seg.length || 1)));
  return Math.hypot(x - seg.a.x - t * dx, y - seg.a.y - t * dy);
}
function put(index, x, y, value) {
  const key = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  if (!index.has(key)) index.set(key, []);
  index.get(key).push(value);
}
function cells(index, left, top, right, bottom) {
  const result = [];
  for (let y = Math.floor(top / CELL); y <= Math.floor(bottom / CELL); y++)
    for (let x = Math.floor(left / CELL); x <= Math.floor(right / CELL); x++) {
      const list = index.get(`${x},${y}`);
      if (list) result.push(...list);
    }
  return result;
}

function landscape(world) {
  const roads = new Map(),
    objects = new Map();
  for (const edge of world.edges) {
    for (
      let y = Math.floor((Math.min(edge.a.y, edge.b.y) - 65) / CELL);
      y <= Math.floor((Math.max(edge.a.y, edge.b.y) + 65) / CELL);
      y++
    )
      for (
        let x = Math.floor((Math.min(edge.a.x, edge.b.x) - 65) / CELL);
        x <= Math.floor((Math.max(edge.a.x, edge.b.x) + 65) / CELL);
        x++
      )
        put(roads, x * CELL, y * CELL, edge);
  }
  function place(kind, x, y, scale, variant, region) {
    const clearance = kind === 'house' ? 24 : 7;
    if (
      (roads.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) || []).some(
        (edge) => nearby(edge, x, y) < edge.radius + clearance,
      )
    )
      return;
    if (
      cells(objects, x - 85, y - 85, x + 85, y + 85).some(
        (o) => Math.hypot(o.x - x, o.y - y) < (kind === 'house' || o.kind === 'house' ? 99 : 45),
      )
    )
      return;
    put(objects, x, y, { kind, x, y, scale, variant, region });
  }
  for (const edge of world.edges) {
    const dx = edge.b.x - edge.a.x,
      dy = edge.b.y - edge.a.y;
    if (!edge.length) continue;
    for (let i = 0; i < Math.max(1, Math.round(edge.length / 58)); i++)
      for (const side of [-1, 1]) {
        const r = random(edge.index, i * 19 + side),
          t = Math.min(0.96, (i + 0.25 + r * 0.45) / Math.max(1, Math.round(edge.length / 58)));
        const p = { x: edge.a.x + dx * t, y: edge.a.y + dy * t },
          region = regionAt(world, p);
        const kind =
          region === 'road'
            ? r > 0.45
              ? 'tree'
              : 'field'
            : r < 0.51
              ? 'house'
              : r < 0.87
                ? 'tree'
                : region === 'town'
                  ? 'stall'
                  : 'basket';
        const offset = side * (edge.radius + (kind === 'house' ? 49 : 21) + random(i + 31, edge.index) * 35);
        place(
          kind,
          p.x - (dy / edge.length) * offset,
          p.y + (dx / edge.length) * offset,
          0.78 + r * 0.45,
          random(edge.index + 73, i * 17 + side),
          region,
        );
      }
  }
  return { roads, objects };
}

function flowers(ctx, x, y, zoom, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(zoom, zoom);
  ctx.fillStyle = '#64885130';
  ctx.beginPath();
  ctx.ellipse(0, 1, 21, 6, -0.1, 0, Math.PI * 2);
  ctx.fill();
  const color = ['#fbeeb0', '#f9b141', '#d57242'][seed % 3];
  for (let i = 0; i < 11; i++) {
    const u = i * 3 - 15, v = random(i, seed) * 7 - 6;
    fillPoly(ctx, [[u, v + 3], [u - 4, v - 3], [u, v - 2], [u + 2, v - 8], [u + 3, v - 1]],
      i % 2 ? '#7f924c' : '#90a45d');
    if (i % 3 === 1) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(u + 1, v - 6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
function terrain(ctx, project, left, top, right, bottom, zoom, world) {
  ctx.fillStyle = '#bfc493';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let row = Math.floor(top / 150) - 1; row <= Math.ceil(bottom / 150); row++)
    for (let col = Math.floor(left / 160) - 1; col <= Math.ceil(right / 160); col++) {
      const r = random(row, col),
        x = col * 160 + r * 19,
        y = row * 150 + random(col, row) * 16;
      const farmland = regionAt(world, { x, y }) === 'road';
      const colors = farmland
        ? ['#a4b771', '#ddba63', '#91ac74', '#b3bf83', '#d8a979']
        : ['#9ab077', '#dfcaa9', '#9eb779', '#cfb882', '#dfc9a2'];
      const [a, b, c, d] = [
        [x + 5, y + 4],
        [x + 141, y + 13],
        [x + 156, y + 129],
        [x + 21, y + 139],
      ].map(([px, py]) => project(px, py));
      if (farmland && r > 0.2) {
        fillPoly(ctx, [a, b, c, d], colors[Math.floor(r * colors.length)]);
        ctx.strokeStyle = '#b4ab7f';
        ctx.lineWidth = Math.max(0.7, zoom * 0.9);
        ctx.beginPath();
        for (let i = 1; i < 9; i++) {
          const f = i / 9;
          ctx.moveTo(a[0] + (d[0] - a[0]) * f, a[1] + (d[1] - a[1]) * f);
          ctx.lineTo(b[0] + (c[0] - b[0]) * f, b[1] + (c[1] - b[1]) * f);
        }
        ctx.stroke();
      } else {
        const [cx, cy] = project(x + 58, y + 70),
          radius = (49 + r * 37) * zoom;
        const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        wash.addColorStop(0, colors[Math.floor(r * colors.length)]);
        wash.addColorStop(1, 'rgba(205,195,159,0)');
        ctx.fillStyle = wash;
        ctx.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius);
      }
      ctx.strokeStyle = farmland ? '#a0a473' : '#a3aa81';
      ctx.lineWidth = zoom;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const [gx, gy] = project(x + random(col + i * 7, row) * 140, y + random(row + i * 11, col) * 126);
        ctx.moveTo(gx - 2 * zoom, gy - 2 * zoom);
        ctx.lineTo(gx, gy);
        ctx.lineTo(gx + zoom, gy - 3 * zoom);
      }
      ctx.stroke();
      if (r > 0.3) {
        const seed = Math.floor(r * 100);
        flowers(ctx, ...project(x + 30 + r * 65, y + 34), zoom, seed);
        if (!farmland) flowers(ctx, ...project(x + 22, y + 112), zoom * 0.85, seed + 2);
      }
    }
}

function companion(ctx, x, y, zoom, facing, time, gait) {
  const right = !facing.includes('W');
  ctx.save();
  ctx.translate(x + (right ? -27 : 27) * zoom, y + zoom * 4);
  ctx.scale(right ? zoom : -zoom, zoom);
  function ellipse(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const coat = '#b95d28', cream = '#fff2cc', ear = '#723921';
  ellipse(0, 1, 15, 3.5, '#543d4044');
  ctx.translate(0, -Math.abs(gait) * 2);
  ctx.beginPath();
  ctx.moveTo(-6, -9);
  ctx.quadraticCurveTo(-17, -11, -15 + 2 * Math.sin(time * 8), -18);
  ctx.strokeStyle = coat;
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ellipse(side * 7 + gait * 2, -5, 2.4, 5, ear);
    ellipse(side * 6 - gait * 2, -5, 2.6, 5, coat);
    ellipse(side * 6 - gait * 2 + 1, -1, 2.5, 1.6, cream);
  }
  ellipse(0, -10, 11, 6, coat);
  ellipse(7, -10, 4, 6, cream);
  fillPoly(ctx, [[3, -13], [13, -14], [6, -7]], '#306e70');
  ctx.translate(0, Math.sin(time * 3) * 0.6);
  fillPoly(ctx, [[2, -16], [2, -26], [9, -21], [14, -26], [16, -17]], ear);
  ellipse(9, -17, 7, 6, coat);
  ellipse(13, -15, 6, 3.8, cream);
  ellipse(17, -16, 1.8, 1.4, '#372627');
  ellipse(11, -19, 1.25, 1.5, '#372627');
  ctx.restore();
}

function paperTexture(ctx) {
  const swatch = document.createElement('canvas');
  swatch.width = swatch.height = 128;
  const c = swatch.getContext('2d'),
    pixels = c.createImageData(128, 128);
  for (let k = 0; k < pixels.data.length; k += 4) {
    const r = random(k, 45);
    pixels.data[k] = r > 0.62 ? 255 : 88;
    pixels.data[k + 1] = r > 0.62 ? 244 : 72;
    pixels.data[k + 2] = r > 0.62 ? 209 : 50;
    pixels.data[k + 3] = Math.floor(r * 22);
  }
  c.putImageData(pixels, 0, 0);
  return ctx.createPattern(swatch, 'repeat');
}

export function createScene(canvas, world) {
  const { roads, objects } = landscape(world),
    stamps = new Map(),
    ground = new Map();
  let terrainZoom = 0;
  const stops = STOPS.map((stop) => ({ ...world.nodes.get(stop.node), stop }));
  const paper = paperTexture(canvas.getContext('2d'));
  function prop(ctx, obj, x, y, scale, time, reducedMotion) {
    // Static architecture is painted once per variation at 2x. Leaf and awning
    // movement has four cached poses, shared by all visible objects.
    const animated = (obj.kind === 'tree' || obj.kind === 'stall') && !reducedMotion;
    const phase = animated ? Math.floor(time * 2 + obj.variant * 4) % 4 : 0;
    const variant = Math.min(3, Math.floor(obj.variant * 4)),
      key = [obj.kind, obj.region, variant, phase, reducedMotion].join('/');
    let image = stamps.get(key);
    if (!image) {
      image = document.createElement('canvas');
      image.width = 320;
      image.height = 300;
      const c = image.getContext('2d');
      c.scale(2, 2);
      drawLandmark(c, {
        kind: obj.kind,
        x: 80,
        y: 112,
        scale: 1,
        time: phase * 0.65,
        region: obj.region,
        reducedMotion,
        variant: variant / 4,
      });
      stamps.set(key, image);
    }
    ctx.drawImage(image, x - 80 * scale, y - 112 * scale, 160 * scale, 150 * scale);
  }
  return function paint(state, time, phase, action, reducedMotion, guide) {
    const { ctx, width, height } = canvasSize(canvas),
      zoom = width < 600 ? 1.12 : 1.38,
      p = state.position;
    const cx = width * 0.5,
      cy = height * 0.55,
      project = (x, y) => [cx + (x - p.x) * zoom, cy + (y - p.y) * zoom * Y];
    const left = p.x - cx / zoom - 110,
      right = p.x + (width - cx) / zoom + 110,
      top = p.y - cy / (zoom * Y) - 145,
      bottom = p.y + (height - cy) / (zoom * Y) + 145;
    const region = regionAt(world, p);
    if (terrainZoom !== zoom) {
      ground.clear();
      terrainZoom = zoom;
    }
    for (let cy = Math.floor(top / CELL); cy <= Math.floor(bottom / CELL); cy++)
      for (let cx = Math.floor(left / CELL); cx <= Math.floor(right / CELL); cx++) {
        const key = `${cx}/${cy}`,
          gx = cx * CELL,
          gy = cy * CELL;
        let tile = ground.get(key);
        if (!tile) {
          tile = document.createElement('canvas');
          tile.width = Math.ceil(CELL * zoom);
          tile.height = Math.ceil(CELL * zoom * Y);
          terrain(
            tile.getContext('2d'),
            (x, y) => [(x - gx) * zoom, (y - gy) * zoom * Y],
            gx,
            gy,
            gx + CELL,
            gy + CELL,
            zoom,
            world,
          );
          if (ground.size >= 64) ground.delete(ground.keys().next().value);
          ground.set(key, tile);
        }
        const [tx, ty] = project(gx, gy);
        ctx.drawImage(tile, tx, ty, CELL * zoom + 0.5, CELL * zoom * Y + 0.5);
      }
    const visible = [...new Set(cells(roads, left, top, right, bottom))];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const groups = new Map();
    for (const e of visible) {
      const path = groups.get(e.radius) || new Path2D();
      path.moveTo(...project(e.a.x, e.a.y));
      path.lineTo(...project(e.b.x, e.b.y));
      groups.set(e.radius, path);
    }
    for (const [r, path] of groups) stroke(ctx, path, '#aa9c81', r * 2 * zoom * Y + 4);
    for (const [r, path] of groups) stroke(ctx, path, r > 20 ? '#d9c5a3' : '#e8d8b8', r * 2 * zoom * Y);
    const trail = new Path2D();
    for (const e of visible)
      if (world.routeEdges.has(e.index)) {
        trail.moveTo(...project(e.a.x, e.a.y));
        trail.lineTo(...project(e.b.x, e.b.y));
      }
    stroke(ctx, trail, '#b99c76', 1.35 * zoom, [4, 12]);
    if (guide.length) {
      const path = new Path2D();
      path.moveTo(cx, cy);
      for (const n of guide) path.lineTo(...project(n.x, n.y));
      stroke(ctx, path, '#558181', 2, [4, 7]);
    }
    for (const [, polygon] of world.data.buildings) {
      if (!polygon.some(([x, y]) => x > left && x < right && y > top && y < bottom)) continue;
      const pts = polygon.map(([x, y]) => project(x, y));
      fillPoly(ctx, pts, '#ae947e');
      fillPoly(
        ctx,
        pts.map(([x, y]) => [x - 2 * zoom, y - 7 * zoom]),
        '#a18e81',
      );
    }
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
    const items = cells(objects, left, top, right, bottom);
    for (const marker of stops)
      if (marker.x >= left && marker.x <= right && marker.y >= top && marker.y <= bottom) {
        const [x, y] = project(marker.x, marker.y);
        ctx.save();
        ctx.strokeStyle = '#805137';
        ctx.fillStyle = '#fcf4ce';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, 15 * zoom, 7 * zoom, 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        items.push({
          kind: marker.stop.id === 'market' ? 'stall' : 'sign',
          x: marker.x + 17,
          y: marker.y - 7,
          region: marker.stop.region,
          scale: 1.04,
          variant: 0,
        });
      }
    items.push({ kind: 'player', x: p.x, y: p.y });
    items.sort((a, b) => a.y - b.y);
    for (const obj of items) {
      const [x, y] = project(obj.x, obj.y);
      if (obj.kind === 'player') {
        companion(ctx, x, y, zoom, state.facing, reducedMotion ? 0 : time,
          action === 'walk' && !reducedMotion ? Math.sin(phase * 2) : 0);
        drawWalker(ctx, {
          x,
          y,
          scale: zoom * 1.03,
          facing: state.facing,
          phase,
          moving: action === 'walk',
          action,
          reducedMotion,
          time,
          region,
        });
      } else {
        const inFront = y >= cy && y - cy < 99 * zoom * obj.scale && Math.abs(x - cx) < 56 * zoom;
        if (inFront) ctx.globalAlpha = 0.23;
        prop(ctx, obj, x, y, zoom * obj.scale, time, reducedMotion);
        if (inFront) ctx.globalAlpha = 1;
      }
    }
    sunshine(ctx, width, height, time, region, reducedMotion);
    for (const item of KEEPSAKES) {
      if (state.keepsakes.includes(item.id)) continue;
      const node = world.nodes.get(item.node);
      const [x, y] = project(node.x, node.y);
      if (x < -28 || x > width + 28 || y < -20 || y > height + 100) continue;
      const lift = reducedMotion ? 0 : Math.sin(time * 3) * 4;
      drawKeepsake(ctx, item, x, y - 90 + lift, 1.13);
      fillPoly(ctx, [[x - 6, y - 64 + lift], [x + 6, y - 64 + lift], [x, y - 55 + lift]], item.color);
    }
    const next = stops[state.pages.length];
    if (!next) return null;
    const [x, y] = project(next.x, next.y);
    if (x <= 24 || x >= width - 24 || y <= 36 || y >= height - 10) return null;
    // Keep the tip above the walker's head when approaching the sign from the north.
    const aboveWalker = Math.abs(cx - x) < 94 && y >= cy && y - cy < 80 * zoom;
    return { x, y: (aboveWalker ? cy : y) - 56 * zoom };
  };
}

// Easting and southing are in metres. A place point is not the road's last vertex.
export function forkView(world, width, height) {
  const { nodes, place } = forkLeg(world);
  const extent = [place, ...nodes];
  const xs = extent.map(p => p.x), ys = extent.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  const scale = Math.min((width - 58) / (right - left), (height - 57) / (bottom - top));
  const project = point => [
    width / 2 + (point.x - (left + right) / 2) * scale,
    (height - 11) / 2 + (point.y - (top + bottom) / 2) * scale,
  ];
  return { project, start: project(nodes[0]), town: project(place), nodes };
}

function forkMap(ctx, width, height, world) {
  const { project, start, town, nodes } = forkView(world, width, height);
  ctx.fillStyle = '#f5ebd1';
  ctx.fillRect(0, 0, width, height);
  const grid = new Path2D();
  for (let x = 0; x < width; x += 20) grid.rect(x, 0, 0, height);
  for (let y = 0; y < height; y += 20) grid.rect(0, y, width, 0);
  stroke(ctx, grid, '#eadfbe', 0.5);
  const streets = new Path2D();
  for (const edge of world.edges) {
    streets.moveTo(...project(edge.a));
    streets.lineTo(...project(edge.b));
  }
  stroke(ctx, streets, '#c6b898', 1.5);
  const route = new Path2D();
  for (const node of nodes) route.lineTo(...project(node));
  ctx.lineJoin = 'round';
  stroke(ctx, route, '#fffbed', 7);
  stroke(ctx, route, '#197870', 3.5);
  const bearing = new Path2D();
  bearing.moveTo(...start);
  bearing.lineTo(...town);
  stroke(ctx, bearing, '#94432b', 1.5, [4, 4]);
  ctx.font = 'bold 16px sans-serif';
  ctx.textBaseline = 'middle';
  for (const [[x, y], label, ink, offset] of [
    [start, '岔路', '#164e60', 14],
    [town, '口头镇', '#ad3825', -14],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, 2 * Math.PI);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff7e5';
    ctx.stroke();
    ctx.textAlign = offset < 0 ? 'right' : 'left';
    ctx.lineWidth = 6;
    const ty = offset > 0 ? y + 14 : y - 4;
    ctx.strokeText(label, x + offset, ty);
    ctx.fillText(label, x + offset, ty);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#213e47';
  ctx.strokeText('北', 20, 17);
  ctx.fillText('北', 20, 17);
  fillPoly(ctx, [[20, 28], [29, 49], [20, 43]], '#a43124');
  fillPoly(ctx, [[20, 28], [11, 49], [20, 43]], '#213e47');
  ctx.fillStyle = '#fff8eaed';
  ctx.fillRect(0, height - 22, width, 22);
  ctx.fillStyle = '#4e5549';
  ctx.font = '14px sans-serif';
  ctx.fillText(world.data.credit, width / 2, height - 10);
}

// A painted opening shot, built from the same gate, trees and villagers as the walk.
function morning(ctx, width, height, place) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#91c2c1');
  sky.addColorStop(.32, '#ffe3af');
  sky.addColorStop(.7, '#f9b75e');
  sky.addColorStop(1, '#e99e4c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#fff9cf';
  ctx.beginPath();
  ctx.arc(width * .39, height * .23, height * .125, 0, Math.PI * 2);
  ctx.fill();
  for (const [layer, color] of ['#96b2a8','#738c80','#557467'].entries()) {
    const ridge = [[0, height]];
    for (let k = 0; k <= 20; k++) {
      const y = .3 + .09 * layer + .12 * Math.sin(k * .43 + layer * .48 - 2) + .09 * random(k, layer);
      ridge.push([width * k / 20, height * y]);
    }
    fillPoly(ctx, [...ridge, [width, height]], color);
  }
  ctx.fillStyle = '#e4bb63';
  ctx.fillRect(0, .58 * height, width, .42 * height);
  fillPoly(ctx, [[.33*width,.58*height],[.41*width,.58*height],[width,height],[0,height]], '#f2d7a2');
  const unit = Math.min(height / 114, width / 184);
  const prop = (kind, x, y, size, variant = 0) =>
    drawLandmark(ctx, { kind, x: x * width, y: y * height, scale: unit * size, variant, reducedMotion: true });
  for (let k = 0; k < 14; k++) {
    prop(k % 3 === 0 ? 'tree' : 'house', k / 13, .6, .39 + .21 * random(k, 7), random(k, 8));
  }
  prop('tree', .1, .76, 1.53);
  prop('tree', .95, .73, 1.12, .4);
  prop(place === 'market' ? 'stall' : 'house', .7, .76, 1.23);
  if (place === 'road') prop('sign', .32, .79, 1.1);
  drawWalker(ctx, { x: width * .45, y: height * .9, scale: unit * 1.12, facing: 'NE', reducedMotion: true });
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = i % 3 ? '#9a3d25ac' : '#fff3a5';
    ctx.beginPath();
    ctx.ellipse(random(i, 3) * width, (.7 + .3 * random(i, 9)) * height,
      2 * unit, .8 * unit, random(i, 1), 0, 2 * Math.PI);
    ctx.fill();
  }
  sunshine(ctx, width, height, 0, 'village', true);
}

export function paintPlate(canvas, world, image) {
  const { ctx, width, height } = canvasSize(canvas);
  const place = canvas.dataset.place;
  ctx.save();
  if (place === 'map') {
    forkMap(ctx, width, height, world);
  } else if (image.complete && image.naturalWidth) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = scale * image.naturalWidth, h = scale * image.naturalHeight;
    ctx.drawImage(image, (width - w) / 2, (height - h) * .42, w, h);
  } else {
    morning(ctx, width, height, place);
  }
  ctx.restore();
}

export function paintMap(canvas, world, state) {
  const { ctx, width, height } = canvasSize(canvas),
    b = world.bounds,
    pad = 20;
  const scale = Math.max(
    0.001,
    Math.min((width - 2 * pad) / (b.right - b.left), (height - 2 * pad) / (b.bottom - b.top)),
  );
  const ox = (width - (b.right - b.left) * scale) / 2,
    oy = (height - (b.bottom - b.top) * scale) / 2;
  const project = (p) => [ox + (p.x - b.left) * scale, oy + (p.y - b.top) * scale];
  ctx.fillStyle = '#eee2c6';
  ctx.fillRect(0, 0, width, height);
  let shore = null;
  for (const ring of world.data.reservoir.rings) {
    const points = ring.map(([x, y]) => {
      if (!shore || y > shore.y) shore = { x, y };
      return project({ x, y });
    });
    fillPoly(ctx, points, '#a2bdaf');
  }
  if (shore) {
    const [sx, sy] = project(shore);
    ctx.fillStyle = '#355d61';
    ctx.font = '14px sans-serif';
    ctx.fillText('口头水库', Math.min(width - 64, Math.max(5, sx - 34)), Math.max(18, sy - 11));
  }
  const ways = new Path2D();
  for (const e of world.edges) {
    ways.moveTo(...project(e.a));
    ways.lineTo(...project(e.b));
  }
  stroke(ctx, ways, '#a99d82', 1.5);
  const route = new Path2D();
  route.moveTo(...project(world.route[0]));
  for (const n of world.route.slice(1)) route.lineTo(...project(n));
  stroke(ctx, route, '#387174', 3);
  ctx.font = 'bold 14px sans-serif';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f9edd2';
  for (const s of STOPS) {
    const [x, y] = project(world.nodes.get(s.node));
    ctx.fillStyle = '#a35235';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeText(REGION_LABEL[s.id], x + 6, y - 6);
    ctx.fillText(REGION_LABEL[s.id], x + 6, y - 6);
  }
  const [x, y] = project(state.position);
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#203f55';
  ctx.fill();
  ctx.stroke();
  return (px, py) => {
    let best = null,
      gap = 20;
    for (const n of world.nodes.values()) {
      const [nx, ny] = project(n),
        d = Math.hypot(nx - px, ny - py);
      if (d < gap) {
        gap = d;
        best = n;
      }
    }
    return best;
  };
}
const REGION_LABEL = { village: '西李庄', road: '岔路', market: '口头镇' };

export function paintExchange(canvas, action, time, reducedMotion) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ecdfc3';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawLandmark(ctx, { kind: 'stall', x: 156, y: 93, scale: 1.55, time, reducedMotion });
  drawWalker(ctx, {
    x: 96,
    y: 97,
    scale: 1.65,
    facing: 'NE',
    phase: 0,
    moving: false,
    action,
    reducedMotion,
  });
  canvas.dataset.pose = action;
}
