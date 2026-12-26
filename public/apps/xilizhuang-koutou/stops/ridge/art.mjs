import { banks, gate, goal, order, stones, nearStone } from './trail.mjs';

const { sin, cos, round, floor } = Math;
const ink = '#192339',
  gold = '#ffcd59',
  light = '#fff7bc',
  fire = '#f44928';
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

function tools(c) {
  function box(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), round(w), round(h));
  }
  function line(color, x, y, X, Y, size = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))));
    for (let i = 0; i <= n; i++) box(color, x + ((X - x) * i) / n, y + ((Y - y) * i) / n, size, size);
  }
  function disk(color, x, y, rx, ry = rx) {
    for (let j = -ry; j <= ry; j++) {
      const span = round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      box(color, x - span, y + j, span * 2 + 1, 1);
    }
  }
  function ramp(y, end, ...colors) {
    const gradient = c.createLinearGradient(0, y, 0, end);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    return gradient;
  }
  return { box, line, disk, ramp };
}

// Paint once per viewport. Layers are sampled at different camera speeds.
function paintLayer(w, h, ground, speed, paint) {
  const page = document.createElement('canvas');
  page.width = w + Math.ceil(goal * speed);
  page.height = h;
  const c = page.getContext('2d');
  c.translate(0, ground);
  paint(tools(c), page.width, random(435 + floor(speed * 100)));
  return (ctx, scroll) => ctx.drawImage(page, -round(scroll * speed), -ground);
}

function sky({ box, disk, ramp }, w, rand, top) {
  box(ramp(top, -45, '#266282', '#53afa9', '#ffd791', '#ffa165'), 0, top, w, -top + 60);
  const y = round(top * 0.56);
  const x = round(w * 0.68);
  const r = Math.min(33, round(-top * 0.15));
  for (let i = 6; i > 0; i--) disk('#ffbf5116', x, y, r + i * 6);
  disk('#fff8bf', x, y, r);
  for (let i = 0; i < 65; i++) {
    const cx = rand() * w,
      cy = top * (0.95 - rand() * 0.55);
    const color = cy < top * 0.7 ? '#ffeac452' : '#ffdc9da6';
    box(color, cx, cy, rand() * 70, 1);
    if (i % 3) continue;
    for (let j = 0; j < 10; j++)
      box(color, cx + rand() * 36, cy - rand() * 5, rand() * 26 + 5, rand() * 3 + 1);
  }
}

function hills({ box, line, ramp }, w, rand, layer, top) {
  const [shade, sunny, mist] = [
    ['#a27778', '#efaa7a', '#ffc58f'],
    ['#65566d', '#c17c68', '#ffa576'],
    ['#32495b', '#72606a', '#f19d68'],
    ['#183b47', '#395560', '#558483'],
  ][layer];
  const height = -top * [0.56, 0.42, 0.33, 0.21][layer];
  const rough = [0.65, 0.8, 1, 1.3][layer];
  const face = ramp(-height, 25, shade, mist);
  let noise = 0;
  for (let x = 0; x < w; x++) {
    const a = x * rough + 60 * layer;
    noise = noise * 0.86 + (rand() - 0.5) * 4;
    const y = round(-height * (0.72 + 0.21 * cos(a / 36) + 0.14 * sin(a / 15) + 0.07 * cos(a / 8)) + noise);
    box(face, x, y, 1, Math.max(1, 90 - y));
    if (layer < 3) {
      const dir = -1;
      const length = floor((0.5 + 0.5 * cos(a / 11)) * (5 + rand() * 23));
      line(sunny, x, y, x + dir * length * 0.38, y + length);
    }
    if (layer >= 2 && rand() < 0.32) {
      const size = floor(rand() * (layer === 3 ? 15 : 7)) + 4;
      box(shade, x, y - size, 1, size + 2);
      for (let k = 1; k < size; k += 2) box(shade, x - k * 0.23, y - size + k, 0.48 * k + 1, 2);
    }
  }
}

function pavilion({ box, line }, x, y, n, roof, wood) {
  for (let i = 0; i < n; i++) {
    const w = (n - i) * 4 + 8;
    box(wood, x - w + 5, y - 14, 2 * w - 10, 14);
    for (let j = 7 - w; j < w - 5; j += 5) box('#ffbc62', x + j, y - 11, 2, 6);
    for (let j = 0; j < 8; j++) box(roof, x - w + j * 1.5, y - 12 - j, w * 2 + 1 - j * 3, 1);
    for (const d of [-1, 1]) {
      line(roof, x + d * (w - 6), y - 14, x + d * (w + 3), y - 17, 2);
      box(gold, x + d * w, y - 12, 1, 3);
    }
    y -= 18;
  }
  box(roof, x, y - 10, 1, 11);
  box(roof, x - 1, y - 6, 3, 3);
}

function maple({ box, disk, line }, x, y, rand, scale) {
  const xx = (a) => x + a * scale,
    yy = (b) => y + b * scale;
  for (let i = 0; i < 8; i++) {
    const col = i < 6 ? ink : '#874435';
    line(col, xx(i - 3), y, xx(i + 4), yy(-35), 3);
    line(col, xx(i + 4), yy(-35), xx(i - 8), yy(-54), 2);
    line(col, xx(i - 8), yy(-54), xx(i + 1), yy(-75), 1);
  }
  for (let i = 0; i < 12; i++) {
    const dx = (i % 2 ? 1 : -1) * (15 + rand() * 34),
      dy = -45 - i * 3 + rand() * 9;
    const cx = xx(dx),
      cy = yy(dy);
    line(ink, xx(5), yy(-32 - i * 2), xx(dx * 0.6), yy(dy + 10), 3);
    line(ink, xx(dx * 0.6), yy(dy + 10), cx, cy, 2);
    for (let k = 0; k < 22; k++) {
      const u = cx + (rand() - 0.5) * 37 * scale,
        v = cy + (rand() - 0.5) * 13 * scale;
      disk(
        ['#822f33', '#be3826', '#ee5622', '#ff8626'][floor(k / 6)],
        u,
        v - k * 0.54,
        round((4 + rand() * 8) * scale),
        round((3 + rand() * 4) * scale),
      );
      for (let l = 0; l < 8; l++)
        box(k > 13 ? gold : '#ff7625', u + rand() * 18 - 10, v - k * 0.54 - rand() * 10, rand() * 4 + 1, 2);
    }
  }
  for (let i = 0; i < 100; i++)
    box(rand() > 0.5 ? fire : gold, xx(rand() * 120 - 60), yy(-35 - rand() * 60), 2, 1);
}

function terrain(t, w, rand) {
  const { box, line, ramp } = t;
  for (const [a, b, y] of banks) {
    box(ramp(y, y + 92, '#612f3e', '#22253b', '#101c30'), a, y, b - a, 400);
    for (let j = 0; j < 5; j++) {
      for (let x = a; x < b; ) {
        const span = Math.min(b - x, round(8 + rand() * 32)),
          v = y + j * 14 + 4;
        const color =
          j < 2
            ? ['#834042', '#543344', '#673742'][floor(rand() * 3)]
            : ['#273046', '#20283d', '#303044'][floor(rand() * 3)];
        box(color, x, v, span - 1, 13);
        box(j < 2 ? '#ba6041' : '#404058', x + 1, v, span - 2, 1);
        line('#151e34', x + span - 1, v, x + span - 4, v + 10);
        for (let i = 0; i < 10; i++) box('#11172a40', x + rand() * (span - 4), v + rand() * 12, 3, 2);
        x += span;
      }
    }
    box('#af4926', a, y, b - a, 6);
    box('#ffab39', a, y, b - a, 3);
    for (let i = a; i < b; i += 2) {
      box(rand() > 0.4 ? gold : '#ff8226', i, y - rand() * 4, 2, rand() * 8 + 2);
      if (rand() < 0.35) box('#d94921', i, y + 4, 2, rand() * 10);
      if (rand() < 0.18) line('#e76323', i, y - 2, i + rand() * 8 - 4, y - rand() * 9);
      if (rand() < 0.08) {
        let v = y + 4;
        for (let j = 0; j < rand() * 18; j++, v += 3)
          box(j % 2 ? '#ae3121' : '#ee5c22', i + sin(v / 4) * 2, v, 3, 3);
      }
    }
    box(light, a, y, b - a, 1);
  }
  for (const [x, y, size] of [
    [13, 0, 1.36],
    [548, -20, 0.84],
    [667, 0, 1],
    [1024, 0, 1.25],
    [1360, 0, 1.16],
    [1750, 0, 1.42],
  ])
    maple(t, x, y, rand, size);
  for (const x of [145, 284, 1004, 1380]) {
    box(ink, x, -27, 3, 27);
    box(ink, x - 7, -29, 18, 7);
    box(light, x - 4, -26, 10, 1);
    line(light, x + 4, -28, x + 7, -26);
    line(light, x + 4, -24, x + 7, -26);
    box(fire, x - 3, -21, 4, 8);
  }
  pavilion(t, goal, 0, 2, ink, '#952f27');
  box(ink, goal - 5, -12, 11, 12);
  for (const d of [-1, 1]) {
    box('#8d362a', gate + d * 11, -60, 5, 60);
    box(gold, gate + d * 11, -56, 1, 56);
  }
  box(ink, gate - 20, -64, 45, 7);
  box(gold, gate - 20, -64, 45, 2);
  for (let j = 0; j < 5; j++) box(ink, gate - 20 + j * 3, -65 - j, 45 - 6 * j, 1);
  box(fire, gate - 17, -55, 39, 3);
}

function traveler(t, h, time) {
  const { box, line, disk } = t;
  const running = Math.abs(h.vx) > 4;
  const stride = h.floor < 0 ? 4 : running ? round(sin(time * 21) * 5) : 1;
  const y = h.floor < 0 ? -2 : running ? round(-Math.abs(stride) * 0.42) : round(sin(time * 3));
  // Split scarf trails the body. Boots pivot from the hip.
  for (let i = 0; i < 22; i++) {
    const v = y - 17 + sin(i / 4 - time * 8) * 1.8 + (running ? 0 : i * 0.3);
    box('#b11d20', -4 - i, v, 1, 5 - i * 0.13);
    box('#ff4822', -4 - i, v, 1, 2);
  }
  for (const d of [-1, 1]) {
    const x = d * (stride + 1),
      bottom = h.floor < 0 && d === -1 ? -5 : -1;
    line(ink, -2, y - 9, x - 2, bottom - 3, 4);
    box(ink, x - 2, bottom - 2, 6, 3);
    box('#f89b43', x - 1, bottom - 2, 4, 1);
  }
  box(ink, -7, y - 16, 14, 10);
  box('#137781', -6, y - 15, 11, 7);
  box('#58d9b3', 2, y - 15, 3, 7);
  box('#fcd261', -6, y - 9, 12, 2);
  box(ink, -6, y - 25, 14, 10);
  box('#f6ae68', 0, y - 22, 7, 5);
  box(light, 2, y - 22, 5, 3);
  box(ink, 4, y - 22, 2, 3);
  box(fire, -7, y - 18, 15, 4);
  box('#ffac32', -6, y - 18, 11, 1);
  for (let i = 0; i < 9; i++) {
    const radius = round(1 + i * 1.58);
    box(ink, -radius, y - 31 + i, radius * 2 + 1, 2);
    box(i > 5 ? '#d67625' : gold, 1 - radius, y - 31 + i, radius * 2 - 1, 1);
    box(light, radius * 0.28, y - 31 + i, radius * 0.65, 1);
  }
  box(ink, -14, y - 23, 30, 2);
  box(gold, -13, y - 23, 28, 1);
  box(fire, -2, y - 33, 6, 3);
  const swing = h.swing > 0.1;
  const angle = swing ? (0.31 - h.swing) * 11 - 1.34 : -1.12;
  const x = swing ? 10 : 5;
  const tipX = x + cos(angle) * (swing ? 30 : 16),
    tipY = y - 12 + sin(angle) * (swing ? 30 : 16);
  line(ink, x - 3, y - 9, tipX, tipY, 3);
  line(gold, x - 2, y - 9, tipX, tipY, 1);
  disk(light, tipX, tipY, 2);
  box(ink, x - 3, y - 13, 6, 5);
  box('#ffc66a', x - 2, y - 12, 4, 3);
  if (swing)
    for (let j = 0; j < 36; j++) {
      const a = angle - j * 0.039;
      disk(j < 16 ? light : gold, x + cos(a) * 32, y - 12 + sin(a) * 32, j < 12 ? 2 : 1);
    }
}

function beast({ box, disk, line }, f, time) {
  const bouncing = f.rest ? 2 : round(Math.abs(sin(time * 8)) * 2);
  const y = bouncing - 12;
  const dark = f.flash ? light : '#291932',
    fur = f.flash ? gold : f.boss ? '#794257' : '#594379';
  for (let i = -1; i <= 1; i += 2) {
    box(dark, i * 6 - 2, -5, 5, 5);
    box('#f79152', i * 6, -2, 3, 1);
  }
  disk(dark, 0, y, 13, 10);
  disk(fur, -1, y - 2, 11, 7);
  for (let i = 0; i < 4; i++) {
    const v = -11 + 5 * i;
    line(dark, v, y - 5, v - 4, y - 11 + (i % 2) * 2, 4);
    line('#b55c69', v, y - 6, v - 3, y - 10, 2);
  }
  disk(dark, 6, y, 8, 7);
  box('#f6622a', 5, y - 3, 6, 3);
  box(light, 8, y - 3, 2, 3);
  box('#ba5260', 11, y + 2, 4, 3);
  line('#ffcd82', 9, y + 4, 14, y + 1, 2);
  line(light, 14, y + 1, 15, y - 3);
  if (f.boss) {
    line(gold, 5, y - 6, 10, y - 14, 3);
    line(light, 9, y - 10, 14, y - 16, 2);
    box(fire, -9, y - 6, 4, 12);
    box(gold, -11, y - 2, 8, 4);
  }
}

// The moon and the village stay behind the cave wall. Only the view through
// the arches is mirrored, so the character and obstacle silhouettes stay crisp.
function river(canvas, rapid) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width,
    h = canvas.height,
    ground = round(h * 0.64);
  const t = tools(ctx);
  const { box, line, disk } = t;
  const moonX = round(w * 0.67),
    moonY = -round(ground * 0.59);
  const mint = '#89ffe0',
    violet = '#bea5ff';
  const accent = rapid ? violet : mint;
  const skyLayer = paintLayer(w, h, ground, 0, ({ box, disk, ramp }, width, r) => {
    box(
      ramp(-ground, 0, '#090f37', rapid ? '#613c87' : '#1d477c', rapid ? '#ed83a7' : '#3bb3bb'),
      0,
      -ground,
      width,
      h,
    );
    for (let i = 0; i < width * 0.43; i++) {
      const x = r() * w,
        y = -ground * r();
      box('#dffbff', x, y, 1, 1);
      if (i % 13 === 0) {
        box('#dffbff99', x - 1, y, 3, 1);
        box('#dffbff99', x, y - 2, 1, 5);
      }
    }
    const radius = Math.min(34, round(ground * 0.155));
    for (let i = 7; i > 0; i--) disk('#a1ecff0c', moonX, moonY, radius + i * 6);
    disk('#f8ffe1', moonX, moonY, radius);
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28,
        dist = r() * radius * 0.78;
      disk('#8dbbc539', moonX + cos(a) * dist, moonY + sin(a) * dist, 1 + floor(r() * 4));
    }
    for (let i = 0; i < 58; i++)
      box('#d0f0ff2e', r() * w, -ground * (0.18 + r() * 0.44), r() * 68, 1 + r() * 2);
  });
  const hillsLayer = paintLayer(w, h, ground, 0.16, ({ box, ramp }, width, r) => {
    for (let k = 0; k < 3; k++) {
      const tint = ramp(
        -ground * 0.5,
        0,
        ['#294479', '#292853', '#101f40'][k],
        ['#627bbb', '#3c6e9a', '#182e55'][k],
      );
      let jitter = 0;
      for (let x = 0; x < width; x++) {
        jitter = jitter * 0.85 + (r() - 0.5) * 4;
        const a = x * (1 + k * 0.3) + k * 142;
        const y = round(
          -ground * (0.34 - k * 0.09) * (0.9 + 0.27 * sin(a / 31) + 0.18 * cos(a / 13) + 0.08 * sin(a / 7)) +
            jitter,
        );
        box(tint, x, y, 1, 6 - y);
        if (k === 2 && r() < 0.28)
          for (let j = 0; j < 6; j++) box('#132546', x - j / 2, y + j * 2 - 10, j + 1, 2);
      }
    }
  });
  const village = paintLayer(w, h, ground, 0.35, (p, width, r) => {
    for (let x = 45; x < width; x += 246) {
      for (let j = 0; j < 7; j++) pavilion(p, x + j * 18, -round(r() * 9), 1, '#10182f', '#61384e');
      pavilion(p, x + 64, -10, 3, '#151831', '#933e49');
      p.box('#0c1b35', x - 15, -6, 144, 14);
      for (let j = 0; j < 28; j++) p.box(j % 3 ? gold : fire, x + r() * 115, -r() * 6, 2, 2);
    }
  });
  const cavern = paintLayer(w, h, ground, 0.65, (p, width, r) => {
    for (let x = 0; x < width; x++) {
      const y = round(-ground * (0.89 - 0.078 * cos(x / 37) - 0.026 * sin(x / 5)) + r() * 4);
      p.box('#0a122b', x, -ground, 1, y + ground);
      p.box('#214361', x, y, 1, 2);
      if (r() < 0.065) {
        const l = r() * 24;
        p.line('#336981', x, y, x - 2, y + l);
        p.box(accent, x - 2, y + l, 2, 2);
      }
    }
    for (let x = 0; x < width; x += 326) {
      for (let y = -ground; y < 8; y++) {
        const a = round(9 + 52 * Math.pow(-y / ground, 5) + 7 * cos(y / 23) + r() * 2);
        p.box('#0d1b38', x - a, y, a * 2, 1);
        p.box('#22476a', x + a, y, 4, 1);
        p.box('#193756', x - a, y, 4, 1);
      }
      for (let j = 0; j < 35; j++) {
        const y = -r() * ground;
        p.box('#317580', x + (r() - 0.5) * 24, y, 2, r() * 6);
      }
    }
  });
  return (s, scroll, particles, reduced) => {
    const time = reduced ? 0 : s.time;
    ctx.save();
    ctx.translate(0, ground);
    skyLayer(ctx, 0);
    for (const layer of [hillsLayer, village, cavern]) layer(ctx, reduced ? 0 : scroll);
    const depth = h - ground;
    box('#0d2949', 0, 4, w, depth);
    ctx.globalAlpha = 0.48;
    for (let j = 0; j < depth - 4; j += 3) {
      const drift = round(3 * sin(j * 0.35 + time * 3) + 1.5 * sin(j + time));
      ctx.drawImage(canvas, 0, ground - j - 3, w, 3, drift, 4 + j, w, 3);
    }
    ctx.globalAlpha = 1;
    box(t.ramp(3, depth, '#1685b54d', '#111938dd', '#071329'), 0, 3, w, depth);
    for (let j = 0; j < depth; j += 3) {
      box('#c2fffd83', moonX + sin(j * 77 + time) * 21, 6 + j, 6 + sin(j) * 5, 1);
      box('#69c8ea70', (w + ((j * 37 - time * 35) % w)) % w, 6 + j, 12 + (j % 21), 1);
    }
    for (let i = 0; i < 34; i++) {
      const x = (w + ((i * 97 - time * 12) % w)) % w,
        y = (-ground * ((i * 17) % 37)) / 44 + sin(time * 2 + i) * 3;
      disk('#5affd526', x, y, 3);
      box(mint, x, y, 1, 1);
    }
    ctx.translate(-round(scroll), 0);
    pavilion(t, goal + 14, 0, 2, '#11142a', '#a6404c');
    box('#41233a', goal - 12, 0, 72, 6);
    box(gold, goal - 12, 0, 72, 1);
    for (const b of s.buoys) {
      const x = b.x;
      if (x < scroll - 44 || x > scroll + w + 44) continue;
      if (b.high) {
        for (let j = 0; j < 24; j++) {
          const a = round(j * 0.7);
          box('#182238', x - a, j - 19, a * 2 + 1, 1);
          box('#ea5642', x - a, j - 19, 3, 1);
          box('#ffac62', x - a, j - 19, 1, 1);
        }
        for (let i = 0; i < 5; i++) box(mint, x - 17 + i * 7, 4 + sin(time * 7 + i) * 2, 6, 1);
      } else {
        for (let j = 0; j < ground - 21; j++) {
          const a = round(2 + Math.sqrt(j) * 1.2 + j * 0.062);
          box('#11162f', x - a, -j - 22, a * 2, 1);
          box('#395174', x + a - 4, -j - 22, 4, 1);
          box(j < 17 ? '#ff845a' : '#6d72af', x - a, -j - 22, 2, 1);
        }
        for (let i = 0; i < 3; i++) box('#ffba70', x - 5 - i, -32 - i * 6, 10 + i * 2, 2);
      }
      if (b.result) continue;
      const y = b.high ? -59 : -8;
      const dir = b.high ? -1 : 1;
      disk('#ffc13c21', x, y, 15);
      disk('#ff7327', x, y, 8, 7);
      disk(gold, x, y, 6, 7);
      box(light, x - 3, y - 6, 7, 12);
      box('#ae3237', x - 5, y - 8, 11, 2);
      box('#ae3237', x - 5, y + 7, 11, 2);
      for (const side of [-1, 1]) line(ink, x, y + dir * 3, x + side * 3, y - dir, 2);
    }
    const hero = s.hero,
      x = round(hero.x);
    const bob = round(sin(time * 6));
    for (let i = 0; i < 4; i++) {
      box(i % 2 ? '#9b5434' : '#e99d43', x - 22 + i * 2, i + bob, 47 - 4 * i, 2);
      box('#4c2941', x - 12, i + bob, 3, 2);
      box('#4c2941', x + 12, i + bob, 3, 2);
    }
    for (let j = 0; j < 13; j++)
      box('#9aeaff', x - 19 - ((time * 60 + j * 7) % 39), 4 + sin(time * 6 + j) * 3, 4 + (j % 6), 1);
    ctx.save();
    ctx.translate(x, round(hero.y) + bob);
    if (hero.hurt && (reduced || floor(hero.hurt * 10) % 2)) ctx.globalAlpha = 0.6;
    if (hero.duck) {
      box(ink, -11, -10, 20, 10);
      box('#28aca2', -9, -9, 13, 6);
      box(fire, -22, -11, 29, 3);
      box('#ffcf87', 6, -8, 7, 5);
      box(ink, 10, -7, 2, 3);
      for (let i = 0; i < 7; i++) box(i === 6 ? ink : gold, 5 - 2 * i, -16 + i, 4 * i + 1, 1);
      box(fire, 3, -18, 5, 3);
    } else traveler(t, hero, time);
    ctx.restore();
    for (const p of particles) box(p.color, p.x, p.y, p.life > 0.15 ? 3 : 1, 2);
    ctx.restore();
  };
}

export function scenery(canvas, mode) {
  if (mode !== 'ridge') return river(canvas, mode === 'rapid');
  const ctx = canvas.getContext('2d');
  const w = canvas.width,
    h = canvas.height;
  const ground = round(h * 0.67);
  const { box, line, disk, ramp } = tools(ctx);
  const t = { box, line, disk };
  const backdrop = paintLayer(w, h, ground, 0, (p, width, r) => sky(p, width, r, -ground));
  const ranges = [0.055, 0.115, 0.21, 0.4].map((speed, i) =>
    paintLayer(w, h, ground, speed, (p, width, r) => {
      hills(p, width, r, i, -ground);
      if (i === 2) {
        for (let x = 100; x < width; x += 270) {
          const y = -round(ground * 0.24);
          for (let j = 0; j < 9; j++) pavilion(p, x + j * 13, y + round(r() * 11), 1, '#424057', '#875558');
          pavilion(p, x + 48, y, 3, '#3d4050', '#804e51');
          p.box(p.ramp(y, y + 26, '#604657', '#ed965500'), x - 5, y, 123, 28);
        }
      }
    }),
  );
  const cliffs = paintLayer(w, h, ground, 1, terrain);

  return (s, scroll, particles, reduced) => {
    const hero = s.hero,
      time = reduced ? 0 : s.time;
    ctx.save();
    ctx.translate(0, ground);
    backdrop(ctx, 0);
    for (let i = 0; i < 6; i++) {
      const x = round((w * 0.3 + i * 11 + time * 8) % (w + 20)) - 10,
        y = round(-ground * 0.64 + sin(i) * 6 + i * 1.5);
      const wing = round(2 * sin(time * 5 + i));
      for (const d of [-1, 1]) line('#65465a', x, y, x + 3 * d, y - 1 + wing);
    }
    for (const layer of ranges) layer(ctx, reduced ? 0 : scroll);
    box(ramp(22, ground, '#76d8c7', '#15566a', '#15283d', '#0e1c32'), 0, 22, w, h);
    for (let i = 0; i < 100; i++)
      box('#adfff990', (i * 67 + time * 18) % w, 23 + ((i * 71) % 48), 3 + (i % 17), 1);
    cliffs(ctx, scroll);
    ctx.translate(-round(scroll), 0);
    if (s.solved < 3) {
      box('#ad36319c', gate - 9, -52, 22, 52);
      for (let j = 0; j < 3; j++) disk(j < s.solved ? light : fire, gate + 2, -42 + 13 * j, 4);
    }
    for (const [i, x] of stones.entries()) {
      const active = order.slice(0, s.solved).includes(i + 1);
      const color = active ? '#79ffdd' : gold;
      box(ink, x - 12, -4, 25, 4);
      box(ink, x - 8, -30, 17, 30);
      box('#435671', x - 6, -28, 13, 23);
      box(color, x - 10, -30, 21, 3);
      for (let j = 0; j <= i; j++) box(color, x - 4, -21 + j * 4 + i * -2, 9, 2);
      if (nearStone(s) === i + 1 && s.solved < 3) {
        const y = -48 + sin(time * 6) * 2;
        disk(ink, x, y - 14, 9);
        for (let j = 0; j <= i; j++) box(color, x - 4, y - 15 + j * 4 - i * 2, 9, 2);
        for (const d of [-1, 1]) line(light, x, y, x + 4 * d, y - 4, 2);
      }
    }
    for (const f of s.foes) {
      if (!f.hp || f.x < scroll - 60 || f.x > scroll + w + 60) continue;
      const x = round(f.x);
      if (f.charge > 0.52) {
        box('#ff623b87', x, f.y - 3, f.face * 120, 3);
        for (let i = 0; i < 3; i++) box(light, x + f.face * (i * 31 + 22), f.y - 4, 5, 2);
        box(light, x - 1, -77, 3, 7);
        box(fire, x - 1, -68, 3, 3);
      }
      const size = f.boss ? 2 : 1,
        max = f.boss ? 7 : 2;
      ctx.save();
      ctx.translate(x, f.y);
      ctx.scale(size * f.face, size);
      beast(t, f, time);
      ctx.restore();
      box(ink, x - max * 3 - 1, f.y - 31 * size, max * 6 + 1, 4);
      for (let j = 0; j < f.hp; j++) box('#ff6945', x - max * 3 + j * 6, f.y - 31 * size + 1, 5, 2);
    }
    if (hero.floor >= 0) disk('#392437ac', hero.x, hero.y + 1, 11, 2);
    ctx.save();
    ctx.translate(round(hero.x), round(hero.y));
    ctx.scale(hero.face, 1);
    if (hero.hurt && (reduced || floor(hero.hurt * 10) % 2)) ctx.globalAlpha = 0.58;
    traveler(t, hero, time);
    ctx.restore();
    for (const p of particles) box(p.color, p.x, p.y, p.life > 0.15 ? 3 : 1, 2);
    ctx.restore();
    if (!reduced)
      for (let i = 0; i < 28; i++) {
        const x = ((i * 163 + time * 16 + sin(i + time * 2) * 8 + 10) % (w + 24)) - 12;
        const y = (i * 37 + time * (11 + (i % 15))) % h;
        box(i % 2 ? gold : '#fc5424', x, y, 3, 1);
        box(i % 2 ? '#f47726' : '#f69a28', x + cos(time * 4 + i) * 2, y - 1, 2, 1);
      }
  };
}
