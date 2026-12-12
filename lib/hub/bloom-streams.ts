// Each fan describes a cubic spine, followed by the spread of its two control points.
const fans = [
  [232, 148, 384, 371, 554, 250, 694, 73,   54, -86, -44, 128],
  [211, 159, 348, 373, 528, 206, 652, 344,  66, -38, -78, 107],
  [192, 174, 310, 328, 482, 271, 525, 497,  64, -56, -88, 90],
  [196, 166, 194, 333, 372, 316, 309, 519,  74, -38, -62, 64],
  [154, 170, 205, 302, 61, 343, 113, 466,   92, -48, -52, 77],
];

const cyan = '#69eaff', violet = '#a079ff', gold = '#ffc573';

function spark(c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  if (size > 1) {
    const r = size * 7;
    const haze = c.createRadialGradient(x, y, 0, x, y, r);
    haze.addColorStop(0, color + 'b0');
    haze.addColorStop(0.28, color + '36');
    haze.addColorStop(1, color + '00');
    c.fillStyle = haze;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    if (size > 1.6) {
      const ray = size * 4.5;
      c.beginPath();
      c.moveTo(x, y - ray);
      c.quadraticCurveTo(x, y, x + ray * 0.65, y);
      c.quadraticCurveTo(x, y, x, y + ray);
      c.quadraticCurveTo(x, y, x - ray * 0.65, y);
      c.quadraticCurveTo(x, y, x, y - ray);
      c.fillStyle = color === gold ? '#ffd48c' : '#edfaff';
      c.fill();
    }
  }
  c.fillStyle = size > 1 ? '#fffcec' : color;
  c.beginPath();
  c.arc(x, y, size, 0, Math.PI * 2);
  c.fill();
}

export function paintStreams(c: CanvasRenderingContext2D): void {
  let seed = 70231;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const scatter = () => random() - random();
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [x, y, ax, ay, bx, by, ex, ey, dx, dy, ux, uy] of fans) {
    // The outer strands cross at the waist and gently separate towards the tips.
    for (let i = 0; i < 84; i++) {
      const spread = i / 42 - 1;
      const wave = Math.sin(spread * 6) * 0.28;
      const x1 = ax + dx * spread + scatter() * 9;
      const y1 = ay + dy * spread + scatter() * 8;
      const x2 = bx + ux * (spread + wave) + scatter() * 12;
      const y2 = by + uy * (spread + wave) + scatter() * 12;
      const endX = ex + scatter() * 24 - spread * 22;
      const endY = ey + scatter() * 18 + spread * 29;
      const color = i % 8 === 0 ? gold : spread + wave > 0 ? cyan : violet;
      const thread = c.createLinearGradient(x, y, endX, endY);
      thread.addColorStop(0, violet + '00');
      thread.addColorStop(0.08, color + '00');
      thread.addColorStop(0.27, color + 'aa');
      thread.addColorStop(0.62, color);
      thread.addColorStop(0.86, color + '24');
      thread.addColorStop(0.97, color + '00');
      c.strokeStyle = thread;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x1, y1, x2, y2, endX, endY);
      const veil = i % 3 === 0;
      c.globalAlpha = veil ? 0.012 : 0.07 + random() ** 3 * 0.48 + (color === gold ? 0.17 : 0);
      c.lineWidth = veil ? 13 + random() * 24 : 0.38 + random() * 0.65;
      c.stroke();

      // Subpixel dust follows the same curves. Occasional bright stars sit just off the silk.
      for (let j = 0; j < 6; j++) {
        const t = 0.13 + random() * 0.85, s = 1 - t;
        const dust = j < 3 ? 4 : 16 + random() * 57;
        const px = s ** 3 * x + 3 * s * t * (s * x1 + t * x2) + t ** 3 * endX + scatter() * dust;
        const py = s ** 3 * y + 3 * s * t * (s * y1 + t * y2) + t ** 3 * endY + scatter() * dust;
        if (px < 20 || px > 720 || py > 530) continue;
        const size = 0.22 + random() ** 2 * 0.66 + random() ** 65 * 1.66;
        c.globalAlpha = (0.3 + random() * 0.7) * Math.min(1, (1 - t) * 5);
        spark(c, px, py, size, random() < 0.22 ? gold : color);
      }
    }
  }
  c.restore();
}
