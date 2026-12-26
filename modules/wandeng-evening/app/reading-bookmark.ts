import {paintWindow} from './moon-window';
import {wrapExcerpt, type Duration} from './reading-clock';

const serif = '"Songti SC","Noto Serif SC",SimSun,serif';

function ornament(c: CanvasRenderingContext2D, y: number) {
  c.save();
  c.translate(450, y);
  c.strokeStyle = '#ae703b';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-120,0); c.lineTo(-46,0);
  c.moveTo(46,0); c.lineTo(120,0);
  c.stroke();
  c.fillStyle = '#ab5c36';
  c.fill(new Path2D('M0 -27 Q4 -4 24 0 Q4 4 0 27 Q-4 4 -24 0 Q-4 -4 0 -27'));
  c.restore();
}

// The scene and its paper are drawn once. Only the printed excerpt changes on typing.
export function bookmarkPaper(day: string, minutes: Duration) {
  const sheet = document.createElement('canvas');
  sheet.width = 900;
  sheet.height = 1500;
  const c = sheet.getContext('2d');
  if (!c) throw Error('画布不可用');
  c.fillStyle = '#1e3d42';
  c.fillRect(0, 0, 900, 1500);
  const stock = c.createLinearGradient(0, 0, 450, 1500);
  stock.addColorStop(0, '#faebca');
  stock.addColorStop(.46, '#fff8e7');
  stock.addColorStop(1, '#efdbb7');
  c.fillStyle = stock;
  c.fillRect(18, 18, 864, 1464);
  c.strokeStyle = '#b8814a';
  c.lineWidth = 3;
  c.strokeRect(40, 40, 820, 1420);
  c.lineWidth = 1.5;
  c.strokeRect(48, 48, 804, 1404);
  for (let y=51; y<1450; y+=7) {
    c.fillStyle = y % 3 ? '#ad75210a' : '#66462c12';
    c.fillRect(51, y, 798, 1);
  }
  const field = document.createElement('canvas');
  field.width = 758;
  field.height = 666;
  const scene = field.getContext('2d', {willReadFrequently:true});
  if (!scene) throw Error('画布不可用');
  paintWindow(scene, day, '', true);
  c.save();
  c.beginPath();
  c.roundRect(71, 80, 758, 666, [330,330,35,35]);
  c.clip();
  c.drawImage(field, 71, 80);
  c.restore();
  c.fillStyle = '#afa063';
  c.strokeStyle = '#b67e43';
  c.lineWidth = 3;
  c.stroke();
  ornament(c, 808);
  c.textAlign = 'center';
  c.fillStyle = '#25474a';
  c.font = 'bold 55px ' + serif;
  c.fillText('晚灯伴读', 450, 1280);
  c.font = '38px ' + serif;
  c.fillStyle = '#7a492a';
  c.fillText(day.replaceAll('-', ' . ') + '   ·   ' + minutes + ' 分钟', 450, 1374);
  return sheet;
}

export function printBookmark(canvas: HTMLCanvasElement, sheet: HTMLCanvasElement, text: string) {
  const c = canvas.getContext('2d');
  if (!c) throw Error('画布不可用');
  c.drawImage(sheet, 0, 0);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#392b22';
  c.font = '46px ' + serif;
  const lines = text.length <= 240 && wrapExcerpt(text, 706, line => c.measureText(line).width);
  if (!lines) return false;
  if (lines.length) {
    lines.forEach((line,i) => c.fillText(line, 450, 1015+(i-(lines.length-1)/2)*76));
  } else {
    c.strokeStyle = '#b7916280';
    c.lineWidth = 2;
    for (const y of [934,1022,1110]) {
      c.beginPath();
      c.moveTo(110, y);
      c.lineTo(790, y);
      c.stroke();
    }
  }
  return true;
}
