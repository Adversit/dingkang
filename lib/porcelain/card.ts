import { drawShareQr } from '../hub/share-qr';
import { canvas, type Brush } from './painting';
import { glazeNames, pitches, shapeNames, type Recipe } from './recipe';
import type { Stage } from './stage';

const golden = '#edcc8e';
const serif = '"Songti SC", STSong, SimSun, serif';
const sans = '"PingFang SC", "Microsoft YaHei", sans-serif';

function dial(c: Brush, glaze: Recipe['glaze']) {
  const middle = {midnight: '#325b74', snow: '#426d8c', jade: '#477369'}[glaze];
  const glow = c.createRadialGradient(540, 430, 30, 600, 568, 844);
  glow.addColorStop(0, middle);
  glow.addColorStop(.66, '#0c2134');
  glow.addColorStop(1, '#061322');
  c.fillStyle = glow;
  c.fillRect(0, 0, 1200, 1600);
  c.lineWidth = 2;
  c.strokeStyle = '#d5b47b77';
  c.strokeRect(32, 32, 1136, 1536);
  c.save();
  c.translate(600, 568);
  for (const r of [436, 459, 484]) {
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.stroke();
  }
  for (let i = 0; i < 96; i++) {
    c.rotate(Math.PI / 48);
    const accent = !(i % 12);
    c.fillStyle = accent ? golden : '#e4c0819e';
    c.fillRect(accent ? 436 : 451, -1, accent ? 23 : 8, 2);
    if (accent) {
      c.beginPath();
      c.arc(484, 0, 4, 0, 2 * Math.PI);
      c.fill();
    }
  }
  c.restore();
}

function melody(c: Brush, notes: readonly number[]) {
  const x = (i: number) => 109 + i * 82;
  const y = (pitch: number) => 1440 - pitch * 13;
  c.textAlign = 'center';
  c.strokeStyle = '#e7c184c0';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x(0), y(notes[0]));
  for (let i = 1; i < notes.length; i++) {
    const middle = x(i) - 41;
    c.bezierCurveTo(middle, y(notes[i-1]), middle, y(notes[i]), x(i), y(notes[i]));
  }
  c.stroke();
  c.fillStyle = golden;
  c.font = '32px ' + sans;
  notes.forEach((pitch, i) => {
    c.fillRect(x(i) - 1, y(pitch), 2, 1469 - y(pitch));
    c.beginPath();
    c.arc(x(i), y(pitch), 8, 0, 2 * Math.PI);
    c.fill();
    c.fillText(pitches[pitch], x(i), 1515);
  });
}

export function keepsake(stage: Stage, recipe: Recipe, href: string) {
  const c = canvas(1200, 1600);
  dial(c, recipe.glaze);
  // The square portrait already fits the turned vessel and its complete foot.
  c.imageSmoothingQuality = 'high';
  c.drawImage(stage.snapshot(), 52, 20, 1096, 1096);
  c.strokeStyle = '#d5b47b7a';
  c.beginPath();
  c.moveTo(80, 1094);
  c.lineTo(1120, 1094);
  c.stroke();

  c.fillStyle = '#ffe9bc';
  c.font = 'bold 64px ' + serif;
  c.fillText('音乐瓷 · ' + shapeNames[recipe.shape], 80, 1210);
  c.font = '34px ' + sans;
  c.fillStyle = '#ece7d4';
  const height = stage.dimensions().height;
  c.fillText(glazeNames[recipe.glaze] + '   ·   高 ' + height + ' 毫米   ·   ' + recipe.lens.tempo + ' 拍/分', 83, 1281);
  melody(c, recipe.lens.notes);

  // Draw last at native resolution to keep module edges and quiet zone intact.
  if (drawShareQr(c, href, 774, 1126, 352)) {
    c.fillStyle = '#ffe6ad';
    c.font = '31px ' + sans;
    c.fillText('扫码看瓷听曲', 950, 1526);
  }
  return new Promise<Blob>((resolve, reject) => c.canvas.toBlob(
    file => file ? resolve(file) : reject(new Error('卡片保存失败，请重试。')), 'image/png'));
}
