type Ink = string | CanvasGradient;
type Point = [number, number];

function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

// A fixed sheet of fine grain, tooth and long fibres, shared by all frames.
let stock: HTMLCanvasElement | undefined;
function paperStock() {
  if (stock) return stock;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 384;
  const c = tile.getContext('2d')!;
  const random = noise(341);
  const pixels = c.createImageData(384, 384);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const light = random() > 0.48;
    pixels.data[i] = light ? 255 : 31;
    pixels.data[i + 1] = light ? 237 : 15;
    pixels.data[i + 2] = light ? 193 : 4;
    pixels.data[i + 3] = random() * 37;
  }
  c.putImageData(pixels, 0, 0);
  for (let i = 0; i < 3400; i++) {
    const x = random() * 384,
      y = random() * 384,
      a = random() * Math.PI,
      length = 2 + random() ** 4 * 18;
    c.strokeStyle = i % 2 ? '#fff3c939' : '#4021172a';
    c.lineWidth = 0.25 + random() * 0.65;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + Math.cos(a) * length * 0.55,
      y + Math.sin(a) * length * 0.55 + 1,
      x + Math.cos(a) * length,
      y + Math.sin(a) * length,
    );
    c.stroke();
  }
  stock = tile;
  return tile;
}

// Each immutable die cut is rasterised once at the largest projected scale.
// Only the hinges, light, camera and lettering are evaluated during a seek.
const cuts = new Map<string, HTMLCanvasElement>();

export function paper(
  ctx: CanvasRenderingContext2D,
  seconds: number,
  data: { title: string; signature: string; accent: string; seed: number },
): void {
  function cut(name: string, x: number, y: number, w: number, h: number, draw: () => void) {
    let tile = cuts.get(name);
    if (!tile) {
      tile = document.createElement('canvas');
      tile.width = Math.ceil(w * 1.6);
      tile.height = Math.ceil(h * 1.6);
      const frame = ctx;
      ctx = tile.getContext('2d', { willReadFrequently: true })!;
      ctx.scale(tile.width / w, tile.height / h);
      ctx.translate(-x, -y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      draw();
      ctx = frame;
      cuts.set(name, tile);
    }
    ctx.drawImage(tile, x, y, w, h);
  }
  const { width, height } = ctx.canvas;
  if (!width || !height) return;
  const portrait = height > width;
  const W = portrait ? 1150 : 1280;
  const H = (W * height) / width;
  const t = Math.min(seconds, 7.85);
  const pi = Math.PI;
  const random = noise(data.seed);
  function ease(start: number, end: number) {
    const a = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return a * a * (3 - 2 * a);
  }
  function gradient(x: number, y: number, u: number, v: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(x, y, u, v);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function path(points: Point[], color: Ink, stroke?: Ink, lineWidth = 1, close = true) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) {
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }
  const line = (points: Point[], color: Ink, w = 1) => path(points, '', color, w, false);
  function rect(x: number, y: number, w: number, h: number, color: Ink) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function disc(x: number, y: number, r: number, color: Ink, ry = r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, 2 * pi);
    ctx.fill();
  }
  function glow(x: number, y: number, r: number, color: string) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
    halo.addColorStop(0, color);
    halo.addColorStop(1, color.slice(0, 7) + '00');
    disc(x, y, r, halo);
  }
  const gold = '#ffd887',
    ivory = '#fff1c4',
    ink = '#112337';
  const settle = ease(0, 6.9);
  const zoom =
    1 + (1 - settle) * (portrait ? -0.053 : 0.056) + (portrait ? 0.025 : 0.062) * Math.sin(ease(2, 6.6) * pi);
  const yaw = -0.165 + 0.255 * settle;
  const pitch = (portrait ? 0.58 : 0.32) + 0.185 * (1 - settle);
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const depth = portrait ? 1.53 : 1;
  const rise = portrait ? 1.94 : 1;
  const center = H * (portrait ? 0.678 : 0.711) - (1 - settle) * H * 0.058;
  ctx.save();
  ctx.setTransform(width / W, 0, 0, width / W, width / 2, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.clearRect(-W / 2, 0, W, H);
  rect(-W / 2, 0, W, H, gradient(0, 0, 0, H, '#060e20', '#18334b', '#2d4351', '#0a192c', '#050b18'));
  glow(136, center - H * 0.24, W * 0.53, '#ffac4666');
  glow(-415, H * 0.42, 432, '#2e828655');
  const flecks = [new Path2D(), new Path2D()];
  for (let i = 0; i < 175; i++) {
    const x = random() * W - W / 2,
      y = (random() * H + t * (3 + random() * 7)) % H;
    const r = random() ** 4 * 2.2 + 0.48;
    const fleck = flecks[i % 6 ? 0 : 1];
    fleck.moveTo(x + r, y);
    fleck.arc(x, y, r, 0, 2 * pi);
  }
  ctx.fillStyle = '#ffe6a14d';
  ctx.fill(flecks[0]);
  ctx.fillStyle = '#ffdb8eb0';
  ctx.fill(flecks[1]);
  ctx.save();
  ctx.translate(Math.sin(settle * pi) * 12, center);
  ctx.scale(zoom, zoom);
  // World coordinates: x across the spine, z toward the reader, y up.
  function point(x: number, z: number, y = 0): Point {
    return [x * cy - z * depth * sy, (x * sy + z * depth * cy) * sp - y * cp];
  }
  function floor(y: number) {
    ctx.save();
    ctx.transform(cy, sy * sp, -sy * depth, cy * sp * depth, 0, -y * cp);
  }
  function card(x: number, z: number, start: number, duration: number, stretch = 1, initial = 0) {
    const a = initial + (pi / 2 - initial) * ease(start, start + duration);
    const [u, v] = point(x, z);
    // The nested folds stack toward the hinge as the backdrop closes.
    const stacked = z < -60 ? 0.35 : 0.68;
    const extent = stretch * (stacked + (1 - stacked) * Math.sin(a));
    const fold = Math.cos(a) * extent;
    ctx.save();
    ctx.transform(cy, sy * sp, -sy * fold, sp * cy * fold + cp * Math.sin(a) * extent, u, v);
  }
  floor(-65);
  cut('shadow', -608, -335, 1168, 744, () => {
    for (let i = 0; i < 18; i++) disc(-24, 35, 575 - i * 4, '#03061220', 366 - i * 4);
  });
  ctx.restore();
  // Layered deckled page blocks and indigo cloth binding.
  function spread(y: number, edge: number, shade: Ink, rim: Ink) {
    floor(y);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      const w = 494 + edge,
        d = 236 + edge;
      path(
        [
          [0, -d + 20],
          [91, -d - 4],
          [169, -d - 8],
          [w - 6, -d],
          [w, d - 4],
          [155, d - 8],
          [65, d],
          [0, d + 18],
        ],
        shade,
        rim,
        2,
      );
      ctx.restore();
    }
    ctx.restore();
  }
  spread(-53, 16, '#0a1325', '#040b13');
  spread(-45, 16, '#263953', '#d4924c');
  for (let i = 11; i >= 1; i--) {
    spread(-i * 3.6, (i % 3) * 1.25, i % 2 ? '#e6ab62' : '#ffe2a4', '#8a5734');
  }
  spread(0, 0, '#f5d798', '#fff1bf');
  floor(0);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    path(
      [
        [0, -216],
        [91, -240],
        [169, -244],
        [488, -236],
        [494, 232],
        [155, 228],
        [65, 236],
        [0, 254],
      ],
      gradient(0, 0, 494, 0, '#8b512f', '#fff1bd', '#fae3a9', '#f0c482', '#fff3c7'),
    );
    ctx.strokeStyle = '#b17541';
    ctx.lineWidth = 2;
    ctx.strokeRect(60, -201, 404, 402);
    ctx.strokeRect(66, -195, 392, 390);
    for (let i = 0; i < 17; i++) {
      const x = 83 + i * 22;
      line(
        [
          [x, -185],
          [x, 184],
        ],
        '#af743753',
        1.3,
      );
    }
    ctx.restore();
  }
  path(
    [
      [-35, 176],
      [-6, 176],
      [-13, 290],
      [-31, 275],
      [-43, 289],
    ],
    data.accent,
  );
  cut('page-shadow', -490, -160, 945, 339, () => {
    for (let i = 0; i < 12; i++) disc(-18, 8, 469 - i * 7, '#643d2910', 166 - i * 4);
  });
  ctx.restore();
  // The amber disc runs up a vertical slot in the back leaf.
  const dawn = ease(0.2, 3.9);
  const [sunX, sunY] = point(147, -189, (102 + (portrait ? 139 : 96) * dawn) * rise);
  const sunR = portrait ? 148 : 103;
  ctx.save();
  path([point(-800, -186), point(800, -186), [800, -1500], [-800, -1500]], '#0000');
  ctx.clip();
  glow(sunX, sunY, sunR * 2.38, '#ffae31b5');
  disc(sunX - 3, sunY + 4, sunR + 1, '#be531e');
  disc(sunX, sunY, sunR, gradient(0, sunY - sunR, 0, sunY + sunR, '#fffad3', '#ffcd61', '#f07829'));
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR + 10 + i * 6, 0, 2 * pi);
    ctx.strokeStyle = i === 1 ? '#ffd584aa' : '#ffdc813b';
    ctx.lineWidth = i === 1 ? 1.8 : 1;
    ctx.stroke();
  }
  ctx.restore();
  function cloud(x: number, y: number, k: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    const p = new Path2D(
      'M-134 0 H-46 C-81 -22 -45 -53 -21 -32 C-2 -79 52 -53 47 -26 C86 -45 106 -4 69 -2 H143 Q155 0 143 3 H-134Z',
    );
    ctx.fillStyle = gradient(0, -48, 0, 4, '#ffe9a9', '#db873e');
    ctx.fill(p);
    ctx.strokeStyle = ivory;
    ctx.lineWidth = 1.5;
    ctx.stroke(p);
    ctx.strokeStyle = '#a86531';
    ctx.lineWidth = 2.5;
    ctx.stroke(
      new Path2D(
        'M-42 -8 C-70 -23 -34 -39 -31 -20 C-56 -30 -33 4 -14 -22 C5 -56 47 -34 24 -17 C8 -8 5 -32 20 -26 M37 -8 H78',
      ),
    );
    line(
      [
        [-87, 10],
        [7, 10],
      ],
      gold,
      3,
    );
    line(
      [
        [21, 10],
        [51, 10],
      ],
      gold,
      2,
    );
    ctx.restore();
  }
  cloud(-376 + 34 * settle, -(212 + 61 * dawn) * rise, 0.82);
  cloud(355 - 34 * settle, -(168 + 48 * dawn) * rise, 0.64);

  function pine(x: number, y: number, size: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    line(
      [
        [0, 0],
        [-1, -18],
        [3, -35],
      ],
      '#422d24',
      3,
    );
    line(
      [
        [-1, -12],
        [-12, -18],
        [0, -24],
        [11, -27],
      ],
      ink,
      2,
    );
    for (const [u, v, r] of [
      [-10, -20, 11],
      [9, -28, 12],
      [2, -36, 9],
    ]) {
      disc(u, v, r, '#0a2832', r * 0.46);
      disc(u, v - 3, r * 0.86, '#26605b', r * 0.35);
      line(
        [
          [u - r * 0.7, v - 4],
          [u + 2, v - 6],
        ],
        gold,
        1,
      );
    }
    ctx.restore();
  }
  function ridge(profile: Point[], z: number, start: number, tones: string[], trees: Point[], angle = 0) {
    floor(0);
    const x0 = profile[0][0],
      x1 = profile[profile.length - 1][0];
    const shadow = 20 + 27 * ease(start, start + 1.85);
    rect(x0, z, x1 - x0, shadow, gradient(0, z, 0, z + shadow, '#371a24b0', '#47241900'));
    ctx.restore();
    card(0, z, start, 1.85, rise, angle);
    cut('cliff' + z, -473, -356, 932, 366, () => {
      const random = noise(381 + z);
      const outline: Point[] = [...profile, [profile[profile.length - 1][0], 0], [profile[0][0], 0]];
      ctx.save();
      ctx.translate(-4, 5);
      path(outline, '#3b2430', '#0a1123a8', 5);
      ctx.restore();
      path(outline, gradient(0, -310, 0, 0, ...tones));
      ctx.save();
      ctx.clip();
      profile.slice(1).forEach(([x, y], i) => {
        const [px, py] = profile[i];
        const light = y > py;
        const offset = (x < 0 ? -1 : 1) * 14;
        path(
          [
            [px, py],
            [x, y],
            [x + offset, 0],
            [px + offset, 0],
          ],
          light ? '#ffdc875a' : '#081a3c53',
        );
        for (let n = 2; n < x - px; n += 4) {
          const top = py + ((y - py) * n) / (x - px);
          const length = 11 + random() * 77;
          line(
            [
              [px + n, top],
              [px + n + offset * 0.13, top + length],
            ],
            n % 3 ? '#f5dc913d' : '#0b263857',
            1.1,
          );
        }
        if (Math.abs(y - py) < 12) {
          for (let n = 1; n < 5; n++)
            line(
              [
                [px - 4, py + 4 * n],
                [x + 1, y + 4 * n],
              ],
              '#ffe5a753',
              1.2,
            );
        }
      });
      // Irregular ledges and cross-grain rock strata inside the cut contour.
      for (let i = 0; i < 48; i++) {
        const x = random() * 874 - 437,
          y = -random() * 297;
        const w = 12 + random() * 49;
        for (let j = 0; j < 4; j++) {
          line(
            [
              [x + j * 2, y + 3 * j],
              [x + w * 0.6, y + 3 * j - 2],
              [x + w - j * 3, y + 3 * j - 2],
            ],
            j === 0 ? '#ffe49145' : '#091b3640',
            1.4,
          );
        }
      }
      rect(-470, -320, 940, 322, gradient(0, -300, 0, 0, '#ffc56224', '#0f395910', '#06122a99'));
      ctx.restore();
      line(profile, '#663c29', 5);
      line(profile, gold, 2.7);
      if (z === -73) {
        // Fold a waterfall over the successive shelves, down to the printed stream.
        const water: Point[] = [
          [-121, -97],
          [-103, -88],
          [-102, -54],
          [-83, -53],
          [-82, -27],
          [-47, -28],
          [-42, -13],
          [7, -12],
          [13, 1],
          [-1, 1],
          [-5, -6],
          [-55, -6],
          [-60, -21],
          [-98, -19],
          [-101, -47],
          [-123, -50],
        ];
        path(water, gradient(0, -85, 0, 0, '#b9f1d7', '#498e9a', '#76b9af'), ivory, 1.8);
        line(
          [
            [-117, -80],
            [-116, -55],
            [-93, -51],
            [-90, -26],
          ],
          '#fff8c9',
          1.8,
        );
        line(
          [
            [-111, -75],
            [-110, -57],
          ],
          '#336f80',
          2,
        );
        for (const [x, y] of [
          [-114, -52],
          [-92, -23],
          [-48, -8],
        ]) {
          disc(x, y, 12, ivory, 1.7);
          disc(x - 3, y - 2, 5, ivory, 2.5);
        }
      }
      for (const [x, y] of trees) pine(x, y, 0.44 + random() * 0.28);
    });
    ctx.restore();
  }
  ridge(
    [
      [-441, -24],
      [-390, -111],
      [-331, -119],
      [-289, -169],
      [-264, -163],
      [-200, -211],
      [-148, -205],
      [-80, -255],
      [-29, -250],
      [1, -201],
      [24, -204],
      [59, -138],
      [87, -148],
      [117, -110],
      [170, -128],
      [206, -96],
      [255, -160],
      [282, -149],
      [338, -188],
      [382, -119],
      [422, -67],
    ],
    -179,
    0,
    ['#ffe7a1', '#d48e53', '#71485a'],
    [],
    0.66,
  );
  ridge(
    [
      [-432, -13],
      [-413, -98],
      [-377, -101],
      [-366, -161],
      [-332, -168],
      [-324, -204],
      [-273, -198],
      [-251, -283],
      [-233, -286],
      [-228, -311],
      [-165, -317],
      [-148, -259],
      [-117, -257],
      [-108, -219],
      [-91, -213],
      [-74, -146],
      [-45, -141],
      [-37, -84],
      [-5, -75],
      [12, -27],
      [66, -15],
    ],
    -128,
    0.64,
    ['#356573', '#234660', '#0b1c37'],
    [
      [-191, -315],
      [-173, -314],
      [-300, -202],
      [-120, -257],
      [-60, -143],
    ],
  );
  ridge(
    [
      [-43, -9],
      [16, -66],
      [42, -64],
      [54, -88],
      [99, -92],
      [126, -124],
      [158, -111],
      [169, -155],
      [202, -164],
      [213, -203],
      [256, -210],
      [273, -253],
      [306, -247],
      [318, -216],
      [346, -212],
      [372, -153],
      [394, -155],
      [430, -18],
    ],
    -102,
    1.05,
    ['#489088', '#276263', '#152d47'],
    [
      [274, -253],
      [297, -250],
      [255, -211],
      [186, -161],
      [338, -213],
    ],
  );
  ridge(
    [
      [-464, -8],
      [-410, -88],
      [-356, -77],
      [-324, -102],
      [-296, -97],
      [-257, -161],
      [-218, -159],
      [-188, -135],
      [-149, -145],
      [-130, -102],
      [-91, -81],
      [-73, -48],
      [-38, -37],
      [22, -18],
    ],
    -73,
    1.53,
    ['#509368', '#2b6658', '#103240'],
    [
      [-244, -161],
      [-232, -160],
      [-297, -98],
      [-386, -84],
      [-339, -91],
      [-146, -141],
    ],
  );
  cloud(-282 + 35 * settle, -(101 + 90 * dawn) * rise, 0.48);
  cloud(255 + 35 * settle, -(92 + 75 * dawn) * rise, 0.55);
  // Fields are cut in alternating strips. The stream and its banks share the book plane.
  floor(0.8);
  const stream = new Path2D(
    'M0 -75 C-37 -54 150 -53 35 -7 S-140 44 -53 95 S112 129 -41 221 L39 220 C201 99 -164 58 77 0 C209 -45 -4 -64 15 -75Z',
  );
  cut('fields', -422, -129, 844, 365, () => {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      for (let i = 0; i < 7; i++) {
        const z = -65 + i * 34;
        const a = 378 - i * 7;
        path(
          [
            [12, z],
            [a, z - 10],
            [a + 25, z + 15],
            [7, z + 42],
          ],
          i % 3 === 0 ? '#8e9347' : i % 3 === 1 ? '#c98b33' : '#edb94f',
          '#815835',
          2,
        );
        for (let j = 0; j < 5; j++)
          line(
            [
              [24, z + 5 + j * 6],
              [a, z - 7 + j * 5],
            ],
            '#ffe4a572',
            2,
          );
      }
      ctx.restore();
    }
    ctx.strokeStyle = '#9d642c';
    ctx.lineWidth = 15;
    ctx.stroke(stream);
    ctx.strokeStyle = ivory;
    ctx.lineWidth = 9;
    ctx.stroke(stream);
    ctx.fillStyle = gradient(0, -75, 0, 221, '#76b9af', '#2b667a', '#388e8f', '#80bbb2');
    ctx.fill(stream);
  });
  ctx.save();
  ctx.clip(stream);
  for (let i = 0; i < 92; i++) {
    const x = random() * 265 - 103 + Math.sin(t * 1.5 + i) * 5,
      y = random() * 274 - 65;
    line(
      [
        [x, y],
        [x + random() * 29 + 9, y],
      ],
      i % 4 ? ivory : gold,
      1.7,
    );
  }
  ctx.restore();
  ctx.restore();
  // Grazing light sweeps across the valley as the second ridge opens.
  const light = ease(1, 3.6);
  ctx.save();
  ctx.globalAlpha = light;
  const beam = gradient(sunX, sunY + 70, sunX - 214, sunY + 326 * rise, '#ffdc8700', '#ffcf6732', '#ffdd8700');
  for (const [left, right] of [
    [-538, -444],
    [-418, -395],
    [-361, -315],
    [-283, -81],
  ]) {
    const shift = 64 * ease(2.5, 6.6);
    path(
      [
        [sunX - 31, sunY + 34],
        [sunX + 11, sunY + 56],
        [right + shift, 45],
        [left + shift, 45],
      ],
      beam,
    );
  }
  ctx.restore();
  function cottage(x: number, z: number, k: number, start: number) {
    floor(1);
    const shadow = 32 * k * ease(start, start + 0.95);
    path(
      [
        [x - 51 * k, z],
        [x + 48 * k, z],
        [x + 43 * k - shadow, z + shadow],
        [x - 54 * k - shadow, z + shadow],
      ],
      gradient(x, z, x, z + 35, '#411f22a1', '#45292510'),
    );
    disc(x - 8, z, 65 * k, '#4e271c55', 15 * k);
    ctx.restore();
    card(x, z, start, 0.95, 1, 0);
    ctx.scale(k, k);
    cut('house' + x, -71, -82, 139, 88, () => {
      path(
        [
          [-52, 0],
          [-52, -41],
          [19, -46],
          [50, -41],
          [50, 0],
        ],
        '#784228',
        '#56351f',
        3,
      );
      rect(-51, -41, 68, 40, gradient(0, -41, 0, 0, '#ba7442', '#fff2be', '#d99d5d'));
      path(
        [
          [17, -1],
          [17, -40],
          [34, -68],
          [50, -39],
          [50, -1],
        ],
        '#bd7541',
      );
      for (const u of [-42, -10]) {
        rect(u, -30, 18, 18, '#532e21');
        rect(u + 2, -28, 14, 14, '#ffcf6a');
        line(
          [
            [u + 9, -29],
            [u + 9, -14],
          ],
          ink,
          2,
        );
        line(
          [
            [u, -21],
            [u + 18, -21],
          ],
          ink,
          2,
        );
      }
      rect(-22, -27, 12, 27, '#5b3022');
      line(
        [
          [33, -38],
          [33, -30],
        ],
        ink,
        6,
      );
      for (let i = 0; i < 4; i++)
        line(
          [
            [21, -6 - i * 6],
            [31, -6 - i * 6],
          ],
          '#e7a45b',
          1.5,
        );
      path(
        [
          [-65, -40],
          [-43, -71],
          [34, -71],
          [61, -38],
          [52, -36],
          [34, -61],
          [22, -37],
          [-61, -36],
        ],
        '#111c2e',
        gold,
        2,
      );
      path(
        [
          [-65, -40],
          [-43, -71],
          [34, -71],
          [17, -40],
        ],
        gradient(0, -70, 0, -40, '#516676', '#172539'),
      );
      for (let i = 0; i < 15; i++)
        line(
          [
            [-42 + i * 5, -69],
            [-62 + i * 5, -41],
          ],
          '#b8c5b688',
          1.5,
        );
      line(
        [
          [-49, -76],
          [-43, -72],
          [34, -72],
          [39, -76],
        ],
        ink,
        5,
      );
      line(
        [
          [-49, -78],
          [-43, -74],
          [34, -74],
          [39, -78],
        ],
        gold,
        1.6,
      );
      line(
        [
          [-48, -36],
          [-48, -18],
        ],
        '#782118',
        1.5,
      );
      disc(-48, -25, 5.6, '#cd3220', 7);
    });
    ctx.restore();
  }
  cottage(-107, -32, 0.72, 2.47);
  cottage(132, -24, 0.78, 2.7);
  cottage(-191, 4, 1.23, 2.91);
  cottage(214, 8, 1, 3.02);
  cottage(89, 30, 1.03, 3.25);
  cottage(-254, 55, 0.82, 3.41);
  function bridge() {
    card(-49, 78, 3.57, 0.96);
    const arch = new Path2D('M-94 0 L-91 -17 Q-5 -79 91 -17 L94 0 H49 C42 -52 -42 -52 -49 0 Z');
    ctx.fillStyle = '#653f33';
    ctx.fill(arch);
    ctx.translate(0, -3);
    ctx.fillStyle = gradient(0, -48, 0, 0, '#fff0bc', '#cb8542');
    ctx.fill(arch);
    ctx.strokeStyle = '#663826';
    ctx.lineWidth = 2;
    ctx.stroke(arch);
    for (let i = -5; i <= 5; i++) {
      const u = i * 15,
        v = -47 + i * i * 0.85;
      line(
        [
          [u, v],
          [u, v - 12],
        ],
        ink,
        3,
      );
      disc(u, v - 13, 2.7, gold);
      if (i < 5)
        line(
          [
            [u, v - 8],
            [u + 15, -55 + (i + 1) ** 2 * 0.85],
          ],
          ink,
          2.8,
        );
      line(
        [
          [u, v + 3],
          [u * 0.8, v + 11],
        ],
        '#885638',
        1.5,
      );
    }
    ctx.restore();
  }
  bridge();

  function jujube(x: number, z: number, size: number, start: number) {
    floor(1.5);
    const shadow = 65 * size * ease(start, start + 1.42);
    line(
      [
        [x, z],
        [x - shadow, z + shadow * 0.8],
      ],
      '#6b381456',
      9 * size,
    );
    ctx.save();
    ctx.translate(x - shadow, z + shadow * 0.8);
    ctx.scale(size, size);
    cut('leaf-shadow' + x, -80, -31, 160, 62, () => {
      for (let i = 0; i < 6; i++) disc(Math.sin(i) * 43, Math.cos(i) * 15, 36, '#53291429', 14);
    });
    ctx.restore();
    disc(x - 14, z, 37 * size, '#4a231657', 10 * size);
    ctx.restore();
    card(x, z, start, 1.42);
    ctx.scale(size, size);
    cut('jujube' + x, -125, -224, 250, 236, () => {
      const random = noise(2026 + x);
      const branches: Point[][] = [
        [
          [-21, 0],
          [0, -23],
          [7, -67],
          [-12, -95],
          [-5, -151],
        ],
        [
          [4, -64],
          [51, -88],
          [77, -119],
        ],
        [
          [-7, -93],
          [-57, -116],
          [-68, -142],
        ],
        [
          [-6, -113],
          [31, -132],
          [48, -170],
        ],
        [
          [0, -37],
          [-52, -68],
          [-87, -65],
        ],
      ];
      branches.forEach((branch, i) => {
        line(branch, '#411f21', i ? 7 : 14);
        line(
          branch.map(([a, b]) => [a + 2, b - 2]),
          '#a2592b',
          i ? 2 : 4,
        );
      });
      for (const [cx, cy, r] of [
        [-54, -139, 39],
        [2, -163, 43],
        [48, -151, 35],
        [74, -111, 35],
        [-73, -83, 32],
        [-14, -113, 33],
      ]) {
        disc(cx, cy + 3, r, '#213f33', r * 0.69);
        for (let j = 0; j < 33; j++) {
          const a = random() * pi * 2,
            len = Math.sqrt(random()) * r;
          const u = cx + Math.cos(a) * len,
            v = cy + Math.sin(a) * len * 0.72;
          ctx.save();
          ctx.translate(u, v);
          ctx.rotate(a);
          path(
            [
              [-12, 0],
              [-2, -6],
              [12, 0],
              [0, 5],
            ],
            ['#688539', '#a8a439', '#e2b22c', '#295939'][j % 4],
          );
          line(
            [
              [-8, 0],
              [5, 0],
            ],
            '#ffe37c98',
            1.1,
          );
          ctx.restore();
        }
        for (let j = 0; j < 7; j++) {
          const u = cx + (random() - 0.5) * r * 1.9,
            v = cy + (random() - 0.32) * r;
          line(
            [
              [u, v - 9],
              [u, v],
            ],
            '#3c2e21',
            1.6,
          );
          disc(u - 1, v + 1, 5, '#74251c', 6.6);
          disc(u, v, 4.6, '#dc3b18', 6);
          disc(u + 1, v - 2, 1.6, ivory, 2.5);
        }
      }
    });
    ctx.restore();
  }
  jujube(-359, 91, 0.69, 3.32);
  jujube(338, 103, portrait ? 1.21 : 1.06, 3.73);
  for (let i = 0; i < 18; i++) {
    const x = (i % 2 ? 1 : -1) * (120 + random() * 245),
      z = 114 + random() * 55;
    card(x, z, 4.1 + i * 0.034, 0.82);
    cut('grain' + i, -26, -61, 52, 66, () => {
      const random = noise(79032 + i * 200);
      for (let j = -2; j <= 2; j++) {
        const h = 16 + random() * 26;
        line(
          [
            [0, 0],
            [j * 6, -h],
          ],
          '#6a521e',
          2,
        );
        path(
          [
            [j * 6 - 4, -h],
            [j * 7, -h - 13],
            [j * 6 + 4, -h],
            [j * 6, -h + 7],
          ],
          j % 2 ? gold : '#d78425',
          '#915121',
          0.8,
        );
      }
    });
    ctx.restore();
  }
  // Tiny folded birds with independent hinged wings.
  for (let i = 0; i < 5; i++) {
    const u = ease(2.35, 7.7);
    const x = 243 - 351 * u + i * 30,
      y = -(169 + 94 * u - Math.abs(i - 2) * 15) * rise;
    ctx.save();
    ctx.globalAlpha = ease(2.65, 3.3);
    ctx.translate(x, y);
    const flap = Math.sin(t * 5.6 + i * 2) * 9;
    path(
      [
        [-17, 1],
        [-5, -2],
        [9, -11 + flap],
        [4, 0],
        [13, 4],
        [1, 3],
      ],
      ivory,
      '#754d31',
      0.6,
    );
    path(
      [
        [-6, 1],
        [8, 1],
        [-12, -12 + flap],
      ],
      gold,
    );
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.55;
  const tile = paperStock();
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    const s = W / width;
    ctx.scale(s, s);
    ctx.fillStyle = pattern;
    ctx.fillRect(-width / 2, 0, width, height);
  }
  ctx.restore();
  const lettering = ease(5.72, 6.98);
  if (lettering > 0) {
    ctx.save();
    ctx.globalAlpha = lettering;
    ctx.translate(0, H * (portrait ? 0.183 : 0.088) + 9 * (1 - lettering));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const title = data.title.trim() || '纸上太行';
    const signature = data.signature.trim() || '行唐';
    const maxWidth = portrait ? 925 : 842;
    const size = portrait ? 136 : 68;
    const family = '"STXingkai","STKaiti","KaiTi","Songti SC",serif';
    ctx.font = size + 'px ' + family;
    const length = Math.min(maxWidth, ctx.measureText(title).width);
    ctx.fillStyle = gradient(0, -size * 0.45, 0, size * 0.5, '#fff9dc', '#ffda8a', '#edaf56');
    ctx.fillText(title, 0, 0, maxWidth);
    const seal = portrait ? 45 : 26;
    ctx.translate(length / 2 + seal * 0.85, 0);
    rect(-seal / 2, -seal * 0.68, seal, seal * 1.36, '#9f301f');
    ctx.save();
    ctx.globalAlpha *= 0.68;
    rect(-seal / 2, -seal * 0.68, seal, seal * 1.36, data.accent);
    ctx.restore();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-seal / 2, -seal * 0.68, seal, seal * 1.36);
    line(
      [
        [-seal * 0.3, seal * 0.34],
        [-seal * 0.3, -seal * 0.18],
        [0, seal * 0.12],
        [0, -seal * 0.43],
        [0, seal * 0.12],
        [seal * 0.3, -seal * 0.18],
        [seal * 0.3, seal * 0.34],
        [-seal * 0.3, seal * 0.34],
      ],
      ivory,
      seal * 0.09,
    );
    ctx.translate(-length / 2 - seal * 0.85, size * 0.8);
    ctx.font = (portrait ? 48 : 27) + 'px "STKaiti","KaiTi",serif';
    ctx.fillStyle = ivory;
    ctx.fillText(signature, 0, 0, maxWidth * 0.57);
    const mark = Math.min(maxWidth * 0.285, ctx.measureText(signature).width * 0.5) + 14;
    for (const sign of [-1, 1])
      line(
        [
          [sign * mark, 0],
          [sign * (mark + size * 0.72), 0],
        ],
        gold,
        1.4,
      );
    ctx.restore();
  }
  ctx.restore();
}
