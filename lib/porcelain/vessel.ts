import { BufferAttribute, BufferGeometry } from 'three';

export type Shape = 'plum' | 'pear' | 'bowl';

// Dimensions in mm. Each cubic continues the preceding meridian at (radius, y).
type Arc = [steps: number, r1: number, y1: number, r2: number, y2: number, r3: number, y3: number];
type Profile = { height: number; foot: number; wall: number; ribs: number; petals?: boolean; body: Arc[] };

const profiles: Record<Shape, Profile> = {
  plum: {
    height: 180, foot: 30, wall: 3.6, ribs: 12,
    body: [
      [14, 30, 17, 30.2, 25, 33.7, 43],
      [34, 40.7, 79, 56, 104, 56, 128],
      [22, 56, 146, 40, 153.2, 24.2, 156.6],
      [12, 17.23, 158.1, 14.4, 160.8, 14.4, 165.6],
      [11, 14.4, 173, 17.4, 174.4, 17.4, 178.2],
    ],
  },
  pear: {
    height: 160, foot: 28, wall: 3.6, ribs: 10,
    body: [
      [13, 28, 15, 37.7, 16.8, 43.5, 25],
      [16, 50.1, 34.33, 53.4, 42, 53.4, 52],
      [23, 53.4, 73, 43, 86, 31, 101],
      [18, 20.6, 114, 15, 124, 15, 135],
      [14, 15, 150, 26.6, 152, 26.6, 158.2],
    ],
  },
  bowl: {
    height: 100, foot: 45, wall: 4.8, ribs: 16, petals: true,
    body: [
      [16, 45, 14.5, 55, 15, 65, 20],
      [32, 87, 31, 95, 46, 95, 66],
      [21, 95, 81, 88, 89, 88, 97.6],
    ],
  },
};

const sectors = 192;
const stride = sectors + 1;
const tau = Math.PI * 2;
const angle = (i: number) => (i / sectors - .5) * tau;
const sin = Float64Array.from({ length: sectors }, (_, i) => Math.sin(angle(i)));
const cos = Float64Array.from({ length: sectors }, (_, i) => Math.cos(angle(i)));
const bottom = 3.8;
const floor = 8.5;
const ankle = 10;
const lipSteps = 12;

type Point = { r: number; y: number; dr: number; dy: number };

function cubic(points: Point[], [steps, a, b, c, d, e, f]: Arc) {
  const { r, y } = points[points.length - 1];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const s = 1 - t;
    const x0 = s * s * r + 2 * s * t * a + t * t * c;
    const y0 = s * s * y + 2 * s * t * b + t * t * d;
    const x1 = s * s * a + 2 * s * t * c + t * t * e;
    const y1 = s * s * b + 2 * s * t * d + t * t * f;
    points.push({ r: s * x0 + t * x1, y: s * y0 + t * y1, dr: x1 - x0, dy: y1 - y0 });
  }
}

// Offset along the section normal, then apply the same musical displacement
// to each pair. Subtracting thickness horizontally would thin out the shoulders.
function section({ foot, wall, height, body }: Profile) {
  const points: Point[] = [{ r: foot - 12, y: bottom, dr: 1, dy: 0 }];
  cubic(points, [6, foot - 9, bottom, foot - 7.1, 3, foot - 7.1, 1.2]);
  cubic(points, [4, foot - 7.1, .54, foot - 6.56, 0, foot - 5.9, 0]);
  points.push({ r: foot + .2, y: 0, dr: 1, dy: 0 });
  const exterior = points.length - 1;
  cubic(points, [5, foot + 1.09, 0, foot + 1.8, .71, foot + 1.8, 1.6]);
  cubic(points, [7, foot + 1.8, 4.7, foot, 6, foot, ankle]);
  const start = points.length - 1;
  for (const arc of body) cubic(points, arc);
  const end = points.length - 1;
  const lip = points[end].r - wall / 2;
  for (let i = 1; i <= lipSteps; i++) {
    const a = i / lipSteps * Math.PI;
    points.push({
      r: lip + wall * .5 * Math.cos(a), y: height - wall * .5 * (1 - Math.sin(a)),
      dr: -Math.sin(a), dy: Math.cos(a),
    });
  }
  const crown = end + lipSteps / 2;
  for (let i = end - 1; i >= start; i--) {
    const { r, y, dr, dy } = points[i];
    const scale = wall / Math.hypot(dr, dy);
    points.push({ r: r - dy * scale, y: y + dr * scale, dr: -dr, dy: -dy });
  }
  const inner = foot - wall;
  cubic(points, [7, inner, 8.9, inner - 2, floor, inner - 7.5, floor]);
  return { points, exterior, start, end, crown };
}

function sculpt(profile: Profile, notes: readonly number[], path: ReturnType<typeof section>) {
  const { points, start, end, crown } = path;
  const { ribs } = profile;
  const radii = new Float64Array((points.length + 2) * sectors);
  const pitches = notes.map(pitch => pitch / 3.5 - 1);
  const mean = pitches.reduce((sum, pitch) => sum + pitch, 0) / pitches.length;
  const sweep = (pitches[7] - pitches[0]) * .5;
  const motion = pitches.slice(1).reduce((sum, pitch, i) => sum + Math.abs(pitch - pitches[i]), 0) / 14;
  const flutes = Float64Array.from(cos, (_, i) => Math.cos(angle(i) * ribs));
  const waves = Float64Array.from(cos, (_, i) => Math.sin(angle(i) * ribs));
  for (let i = 0; i < points.length; i++) {
    const offset = (i + 1) * sectors;
    radii.fill(points[i].r, offset, offset + sectors);
  }

  for (let i = start + 1; i < end; i++) {
    const { r, y } = points[i];
    const t = (y - ankle) / (points[end].y - ankle);
    let weighted = 0;
    let weight = 0;
    for (let k = 0; k < 8; k++) {
      const influence = Math.exp(-.68 * (t * 8 - k - .5) ** 2);
      weighted += influence * pitches[k];
      weight += influence;
    }
    const local = weighted / weight;
    const fade = Math.sin(t * Math.PI) ** 2;
    const contour = fade * r * (.039 * local + .028 * mean - .009 * Math.sin(tau * t));
    const twist = tau * ((.56 + .22 * sweep) * t + .05 * local);
    const c = Math.cos(twist);
    const s = Math.sin(twist);
    const depth = fade * Math.min(1.4, r * .025) * (.8 + .28 * motion + .14 * local);
    const outer = (i + 1) * sectors;
    const inner = (2 * crown - i + 1) * sectors;
    for (let j = 0; j < sectors; j++) {
      const wave = flutes[j] * c + waves[j] * s;
      const change = contour + depth * (wave + .16 * (2 * wave * wave - 1));
      radii[outer + j] += change;
      radii[inner + j] += change;
    }
  }
  if (profile.petals) {
    // The front crest is beat one. Blend pitch offsets between crests without
    // introducing a kink at U=0 or changing the height of the circular lip section.
    const petals = Float64Array.from(cos, (_, j) => {
      const beat = (j / sectors + .5) * 8;
      const index = Math.floor(beat);
      const part = beat - index;
      const mix = part * part * (3 - 2 * part);
      const pitch = (1 - mix) * pitches[index % 8] + mix * pitches[(index + 1) % 8];
      const petal = Math.cos(tau * beat);
      return 2.35 * (petal + .16 * (1 - petal * petal)) + .45 * pitch;
    });
    const onset = profile.height * .60;
    for (let i = start; i <= 2 * crown - start; i++) {
      const y = points[Math.min(i, end, 2 * crown - i)].y;
      if (y <= onset) continue;
      const t = (y - onset) / (points[end].y - onset);
      const blend = t * t * (3 - 2 * t);
      const offset = (i + 1) * sectors;
      for (let j = 0; j < sectors; j++) radii[offset + j] += blend * petals[j];
    }
  }
  return radii;
}

export function vessel(shape: Shape, notes: readonly number[]): BufferGeometry {
  if (!Object.hasOwn(profiles, shape)) throw new RangeError('请选择梅瓶、玉壶春或钵。');
  if (notes.length !== 8) throw new RangeError('请提供八拍音级。');
  for (const pitch of notes) {
    if (!Number.isInteger(pitch) || pitch < 0 || pitch > 7) throw new RangeError('音级须为 0 到 7 的整数。');
  }

  const profile = profiles[shape];
  const path = section(profile);
  const { points, exterior, crown } = path;
  const radii = sculpt(profile, notes, path);
  const count = points.length * stride + 2;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const indices = new Uint16Array(points.length * sectors * 6);

  // A single vertex at each pole prevents collapsed triangles in the two fans.
  positions[1] = bottom / 1000;
  positions[(count - 1) * 3 + 1] = floor / 1000;
  normals[1] = -1;
  normals[(count - 1) * 3 + 1] = 1;
  uv[0] = uv[(count - 1) * 2] = .5;
  uv[1] = bottom / profile.height;
  uv[(count - 1) * 2 + 1] = floor / profile.height;

  // Differentiate both the angular relief and the unevenly spaced meridian.
  // The closing column repeats the first position and normal with U=1.
  const angularStep = 2 * Math.sin(tau / sectors);
  for (let i = 0; i < points.length; i++) {
    const y = points[i].y;
    const prevDy = y - (points[i - 1]?.y ?? bottom);
    const nextDy = (points[i + 1]?.y ?? floor) - y;
    const offset = (i + 1) * sectors;
    for (let k = 0; k <= sectors; k++) {
      const j = k % sectors;
      const r = radii[offset + j];
      const prevDr = r - radii[offset + j - sectors];
      const nextDr = radii[offset + j + sectors] - r;
      const prevScale = 1 / Math.sqrt(prevDr * prevDr + prevDy * prevDy);
      const nextScale = 1 / Math.sqrt(nextDr * nextDr + nextDy * nextDy);
      const dr = prevDr * prevScale + nextDr * nextScale;
      const dy = prevDy * prevScale + nextDy * nextScale;
      const da = (radii[offset + (j + 1) % sectors] - radii[offset + (j + sectors - 1) % sectors]) / angularStep;
      const nx = dy * (r * sin[j] - da * cos[j]);
      const ny = -dr * r;
      const nz = dy * (r * cos[j] + da * sin[j]);
      const norm = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const v = 1 + i * stride + k;
      positions[v * 3] = r * sin[j] / 1000;
      positions[v * 3 + 1] = y / 1000;
      positions[v * 3 + 2] = r * cos[j] / 1000;
      normals[v * 3] = nx * norm;
      normals[v * 3 + 1] = ny * norm;
      normals[v * 3 + 2] = nz * norm;
      uv[v * 2] = k / sectors;
      uv[v * 2 + 1] = y / profile.height;
    }
  }

  let cursor = 0;
  function strip(first: number, last: number) {
    for (let i = first; i < last; i++) {
      const base = 1 + i * stride;
      for (let j = 0; j < sectors; j++) {
        const a = base + j;
        indices[cursor++] = a;
        indices[cursor++] = a + 1;
        indices[cursor++] = a + stride;
        indices[cursor++] = a + 1;
        indices[cursor++] = a + stride + 1;
        indices[cursor++] = a + stride;
      }
    }
  }
  strip(exterior, crown);
  const boundary = cursor;
  strip(crown, points.length - 1);
  strip(0, exterior);
  for (let j = 0; j < sectors; j++) {
    indices[cursor++] = 0;
    indices[cursor++] = 2 + j;
    indices[cursor++] = 1 + j;
    indices[cursor++] = 1 + (points.length - 1) * stride + j;
    indices[cursor++] = 2 + (points.length - 1) * stride + j;
    indices[cursor++] = count - 1;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.addGroup(0, boundary, 0);
  geometry.addGroup(boundary, cursor - boundary, 1);
  geometry.computeBoundingBox();
  return geometry;
}
