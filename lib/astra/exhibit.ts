import type {FilmTexture} from './optics';

export type Photo = {texture: FilmTexture; notes: number[]};

const badImage = '请选择完整的静态 JPG、PNG 或 WebP 图片。';

function jpegDimensions(bytes: DataView) {
  let pos = 2;
  while (pos + 4 <= bytes.byteLength && bytes.getUint8(pos) === 255) {
    const marker = bytes.getUint8(pos + 1);
    if (marker === 255) { pos++; continue; }
    const length = bytes.getUint16(pos + 2);
    if (length < 2 || pos + length + 2 > bytes.byteLength || marker === 0xda) break;
    if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
      return [bytes.getUint16(pos + 7), bytes.getUint16(pos + 5)];
    }
    pos += length + 2;
  }
  throw new Error(badImage);
}

function webpDimensions(bytes: DataView) {
  const header = bytes.getUint32(12);
  if (header === 0x56503858) { // VP8X
    if (bytes.getUint8(20) & 2) throw new Error('暂不支持动图，请选择静态图片。');
    const side = (i: number) => 1 + bytes.getUint16(i, true) + (bytes.getUint8(i + 2) << 16);
    return [side(24), side(27)];
  }
  if (header === 0x5650384c && bytes.getUint8(20) === 0x2f) { // VP8L
    const size = bytes.getUint32(21, true);
    return [1 + (size & 16383), 1 + ((size >> 14) & 16383)];
  }
  if (header === 0x56503820 && bytes.getUint16(23) === 0x9d01 && bytes.getUint8(25) === 0x2a) {
    return [bytes.getUint16(26, true) & 16383, bytes.getUint16(28, true) & 16383];
  }
  throw new Error(badImage);
}

// Read image dimensions before asking the browser to allocate decoded pixels.
export function checkPicture(buffer: ArrayBuffer, mime: string) {
  const bytes = new DataView(buffer);
  if (bytes.byteLength < 30) throw new Error(badImage);
  let size: number[];
  if (mime === 'image/jpeg' && bytes.getUint16(0) === 0xffd8) {
    size = jpegDimensions(bytes);
  } else if (mime === 'image/png' && bytes.getUint32(0) === 0x89504e47 &&
    bytes.getUint32(4) === 0x0d0a1a0a && bytes.getUint32(8) === 13 && bytes.getUint32(12) === 0x49484452) {
    for (let i = 33; i + 8 <= bytes.byteLength; i += bytes.getUint32(i) + 12) {
      const chunk = bytes.getUint32(i + 4);
      if (chunk === 0x6163544c) throw new Error('暂不支持动图，请选择静态图片。');
      if (chunk === 0x49444154) break;
    }
    size = [bytes.getUint32(16), bytes.getUint32(20)];
  } else if (mime === 'image/webp' && bytes.getUint32(0) === 0x52494646 && bytes.getUint32(8) === 0x57454250) {
    size = webpDimensions(bytes);
  } else throw new Error(badImage);
  const [width, height] = size;
  if (Math.min(width, height) < 128) throw new Error('图片太小，请选择宽和高都至少为 128 像素的图片。');
  if (Math.max(width, height) > 8192 || width * height > 20_000_000) {
    throw new Error('图片尺寸过大，请缩小至 2000 万像素以内，长边不超过 8192 像素。');
  }
  return {width, height};
}

// Each vertical strip drives one beat. Low-contrast photos still get a
// usable range, while a flat field holds the same note for all eight beats.
export function photoScore(pixels: Uint8ClampedArray, side: number) {
  const levels = new Array<number>(8).fill(0);
  for (let y = 0; y < side; y += 8) {
    for (let x = 0; x < side; x += 8) {
      const i = (y * side + x) * 4;
      levels[Math.floor(x * 8 / side)] += pixels[i] * .3 + pixels[i + 1] * .59 + pixels[i + 2] * .11;
    }
  }
  const low = Math.min(...levels), high = Math.max(...levels);
  return levels.map(level => high === low ? 3 : Math.round((level - low) * 7 / (high - low)));
}

export async function openExhibit(file: File, signal: AbortSignal): Promise<Photo> {
  if (file.size > 12 * 1024 * 1024) throw new Error('图片超过 12 MB，请先缩小。');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error(badImage);
  if (typeof createImageBitmap !== 'function') throw new Error('浏览器无法读取本地展品，可以继续用馆藏镜片。');
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const {width, height} = checkPicture(data, file.type);
  const bitmap = await createImageBitmap(file);
  try {
    signal.throwIfAborted();
    // Portrait EXIF metadata can rotate the browser's decoded pixels.
    if (!(bitmap.width === width && bitmap.height === height) &&
      !(bitmap.height === width && bitmap.width === height)) throw new Error(badImage);
    const image = document.createElement('canvas');
    const side = image.width = image.height = 1024;
    const c = image.getContext('2d')!;
    c.fillStyle = '#071a1c';
    c.fillRect(0, 0, side, side);
    const crop = Math.min(bitmap.width, bitmap.height);
    c.drawImage(bitmap, (bitmap.width - crop) / 2, (bitmap.height - crop) / 2, crop, crop, 0, 0, side, side);
    const notes = photoScore(c.getImageData(0, 0, side, side).data, side);
    return {texture: {image, x: 0, y: 0, w: side, h: side, custom: true}, notes};
  } finally {
    bitmap.close();
  }
}

export function releasePhoto(photo?: Photo) {
  if (photo) photo.texture.image.width = photo.texture.image.height = 0;
}
