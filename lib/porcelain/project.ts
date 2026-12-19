import type { Texture } from 'three';
import type { Pottery } from './glaze';

export type View = {yaw: number; tilt: number; span: number; center: number};

const light = {x: -.43, y: .51, z: .74};

type Level = {width: number; height: number; data: Uint8ClampedArray};
const mipmaps = new WeakMap<Texture, {version: number; levels: Level[]}>();

// Average before reducing. Otherwise a single bright thread of gold can be
// mistaken for a whole pixel on a narrow neck. Updating a note changes the
// inscription on the original canvas and increments its texture version.
function textureLevels(texture: Texture) {
  const known = mipmaps.get(texture);
  if (known?.version === texture.version) return known.levels;
  const source = texture.image as HTMLCanvasElement;
  const levels: Level[] = [source.getContext('2d')!.getImageData(0, 0, source.width, source.height)];
  // Both glaze canvases have power-of-two dimensions. The finish is opaque.
  while (levels[levels.length - 1].height > 8) {
    const input = levels[levels.length - 1];
    const width = input.width / 2, height = input.height / 2;
    const data = new Uint8ClampedArray(4 * width * height);
    const stride = input.width * 4;
    const src = input.data;
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0, p = y * 2 * stride; x < width; x++, p += 8, i += 4) {
        for (let channel = 0; channel < 3; channel++) {
          const a = p + channel, b = a + stride;
          data[i + channel] = (src[a] + src[a + 4] + src[b] + src[b + 4] + 2) >> 2;
        }
      }
    }
    levels.push({width, height, data});
  }
  mipmaps.set(texture, {version: texture.version, levels});
  return levels;
}

// Linear filtering within a level, with a horizontal wrap and clamped ends.
// Interpolate consecutive levels to keep the same tone across the shoulders.
function sample(level: Level, u: number, v: number, blend: number, rgb: Float32Array) {
  const {width, height, data} = level;
  const x = u * width - .5;
  const y = Math.max(0, Math.min(height - 1, v * height - .5));
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const left = 4 * (iy * width + (ix & (width - 1)));
  const right = 4 * (iy * width + ((ix + 1) & (width - 1)));
  const next = iy + 1 < height ? 4 * width : 0;
  for (let c = 0; c < 3; c++) {
    const a = left + c, b = right + c;
    const upper = data[a] * (1 - fx) + data[b] * fx;
    const lower = data[a + next] * (1 - fx) + data[b + next] * fx;
    rgb[c] += (upper * (1 - fy) + lower * fy) * blend;
  }
}

// The keepsake includes the same dark plinth even if WebGL is unavailable.
function stand(ctx: CanvasRenderingContext2D, radius: number, scale: number, sx: number, cx: number) {
  const r = radius * scale, h = .0115 * scale * cx;
  const stone = ctx.createLinearGradient(-r, 0, r, 0);
  stone.addColorStop(0, '#526272');
  stone.addColorStop(.23, '#101c29');
  stone.addColorStop(.8, '#071019');
  stone.addColorStop(1, '#38485a');
  const brass = ctx.createLinearGradient(-r, 0, r, 0);
  brass.addColorStop(0, '#96724b');
  brass.addColorStop(.15, '#fff4cb');
  brass.addColorStop(.58, '#a47949');
  brass.addColorStop(.89, '#ecd7a4');
  brass.addColorStop(1, '#866944');
  // The wall joins two half ellipses even when the camera is almost level.
  function drum(top: number, bottom: number, size: number, surface: CanvasGradient) {
    ctx.beginPath();
    ctx.ellipse(0, bottom, size, size * sx, 0, 0, Math.PI);
    ctx.ellipse(0, top, size, size * sx, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = surface;
    ctx.fill();
  }
  drum(.42 * h, h, r * .94, stone);
  drum(.42 * h, .60 * h, r * .986, brass);
  drum(0, .49 * h, r, stone);
  const top = ctx.createLinearGradient(0, -r * sx, 0, r * sx);
  top.addColorStop(0, '#344457');
  top.addColorStop(1, '#121d28');
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * sx, 0, 0, Math.PI * 2);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = brass;
  ctx.lineWidth = Math.max(1, scale * .00045);
  for (const fraction of [.55, .84, .87, .99]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * fraction, r * fraction * sx, 0, 0, 2 * Math.PI);
    ctx.stroke();
  }
}

// Orthographic triangle rasterization for browsers without WebGL. Keep the same geometry,
// UVs and inner wall. The scene stays still until the user turns the object or changes a note.
export function project(output: HTMLCanvasElement, mesh: Pottery, view: View, plinth = 0) {
  const {width, height} = output;
  // Four coverage samples on small previews; bound the temporary colour and
  // depth buffers to about 8 MB each at card resolution.
  const samples = Math.min(2, Math.sqrt(2073600 / (width * height)));
  const w = Math.ceil(width * samples), h = Math.ceil(height * samples);
  const ctx = output.getContext('2d')!;
  const picture = ctx.createImageData(w, h);
  const pixels = picture.data;
  const zBuffer = new Float32Array(w * h).fill(-Infinity);
  const {position, normal, uv} = mesh.geometry.attributes;
  const points = new Float32Array(position.count * 5);
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cx = Math.cos(view.tilt), sx = Math.sin(view.tilt);
  const scale = h / view.span;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), y = position.getY(i) - view.center;
    const depth = cy * z - sy * x;
    const j = i * 5;
    points[j] = (cy * x + sy * z) * scale + (w - 1) / 2;
    points[j + 1] = (-cx * y + sx * depth) * scale + (h - 1) / 2;
    points[j + 2] = cx * depth + sx * y;
    const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
    const side = cy * nx + sy * nz, front = cy * nz - sy * nx;
    const l = Math.max(0, side * light.x + ny * light.y + front * light.z);
    const shine = Math.max(0, -.58 * side + .13 * ny + .804 * front);
    const rim = Math.max(0, .88 * side + .21 * ny + .425 * front);
    points[j + 3] = .54 + l * .52 + ny * .12;
    points[j + 4] = Math.pow(shine, 60) * 75 + Math.pow(rim, 24) * 65;
  }
  const rgb = new Float32Array(3);
  const indices = mesh.geometry.index!.array;
  for (const group of mesh.geometry.groups) {
    const levels = textureLevels(mesh.material[group.materialIndex!].map!);
    const {width: tw, height: th} = levels[0];
    for (let i = group.start, end = i + group.count; i < end; i += 3) {
      const a = indices[i], b = indices[i + 1], d = indices[i + 2];
      const pa = 5 * a, pb = 5 * b, pd = 5 * d;
      const x0 = points[pa], y0 = points[pa + 1];
      const x1 = points[pb], y1 = points[pb + 1], x2 = points[pd], y2 = points[pd + 1];
      const u = x1 - x0, v = x2 - x0, m = y1 - y0, n = y2 - y0;
      const det = u * n - v * m;
      if (det >= -1e-8) continue;
      const startX = Math.max(0, Math.ceil(Math.min(x0, x1, x2)));
      const endX = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2)));
      const startY = Math.max(0, Math.ceil(Math.min(y0, y1, y2)));
      const endY = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2)));
      if (startX > endX || startY > endY) continue;
      // The affine UV derivatives are constant across each orthographic face.
      // Limit blur along grazing surfaces so thin gilded bands remain visible.
      const u0 = uv.getX(a), v0 = 1 - uv.getY(a);
      const ub = uv.getX(b) - u0, ud = uv.getX(d) - u0;
      const vb = uv.getY(a) - uv.getY(b), vd = uv.getY(a) - uv.getY(d);
      const footprint = Math.max(Math.abs(ub * n - ud * m) * tw, Math.abs(ud * u - ub * v) * tw,
        Math.abs(vb * n - vd * m) * th, Math.abs(vd * u - vb * v) * th) / -det;
      const area = Math.abs(ub * vd - ud * vb) * tw * th / -det;
      const metric = Math.max(1, Math.min(footprint, 2 * Math.sqrt(area)));
      const lod = Math.min(levels.length - 1, Math.log2(metric));
      const mip = Math.floor(lod), blend = lod - mip;
      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          const l = ((x - x0) * n - (y - y0) * v) / det;
          const t = ((y - y0) * u - (x - x0) * m) / det;
          const r = 1 - l - t;
          if (l < -.00001 || t < -.00001 || r < -.00001) continue;
          const z = points[pa + 2] * r + points[pb + 2] * l + points[pd + 2] * t;
          const index = y * w + x;
          if (z <= zBuffer[index]) continue;
          zBuffer[index] = z;
          const tx = u0 + ub * l + ud * t, ty = v0 + vb * l + vd * t;
          rgb[0] = rgb[1] = rgb[2] = 0;
          sample(levels[mip], tx, ty, 1 - blend, rgb);
          if (blend) sample(levels[mip + 1], tx, ty, blend, rgb);
          const factor = points[pa + 3] * r + points[pb + 3] * l + points[pd + 3] * t;
          const spec = points[pa + 4] * r + points[pb + 4] * l + points[pd + 4] * t;
          for (let c = 0; c < 3; c++) pixels[index * 4 + c] = rgb[c] * factor + spec;
          pixels[index * 4 + 3] = 255;
        }
      }
    }
  }
  ctx.clearRect(0, 0, width, height);
  const contact = height * (.5 + cx * view.center / view.span);
  ctx.save();
  ctx.translate(width / 2, contact);
  if (plinth) stand(ctx, plinth, height / view.span, sx, cx);
  ctx.scale(1, .11 + .36 * sx);
  const radius = .087 * height / view.span;
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  shadow.addColorStop(0, '#050610df');
  shadow.addColorStop(1, '#05061000');
  ctx.fillStyle = shadow;
  ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  ctx.restore();
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  layer.getContext('2d')!.putImageData(picture, 0, 0);
  if (plinth) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(layer, 0, 0, width, height);
}
