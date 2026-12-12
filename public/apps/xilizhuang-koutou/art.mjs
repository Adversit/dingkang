// 西李庄到口头集 · 太行暖阳水彩微缩手账风格渲染模块
// 纯同源 Canvas 2D 绘制，零外部依赖，严格遵循减弱动态与低开销帧时约束。

const PALETTE = {
  shadow: 'rgba(84, 72, 108, 0.28)',
  shadowSoft: 'rgba(84, 72, 108, 0.16)',
  chalk: 'rgba(255, 250, 238, 0.72)',
  paper: '#f5ebd6',
  paperWarm: '#ead7b7',
  plaster: '#e7ddd0',
  plasterShade: '#cfc3b3',
  stone: '#9c968d',
  stoneDark: '#7a746c',
  brick: '#c65d3b',
  brickDeep: '#9e4429',
  brickLight: '#d97b59',
  tile: '#5d6673',
  tileLight: '#808a98',
  tileDark: '#414954',
  wood: '#8b6240',
  woodLight: '#b3845a',
  woodDark: '#5e4028',
  indigo: '#3e5285',
  indigoLight: '#5a6fa6',
  indigoDark: '#293860',
  awningCloth: '#485d96',
  awningStripe: '#6177b0',
  awningWarm: '#c86b47',
  vermilion: '#c94a32',
  persimmon: '#e86f28',
  persimmonLight: '#f69c57',
  corn: '#e6b63c',
  foliageGold: '#d8ad3e',
  foliageWarm: '#c28f27',
  foliageSage: '#6d8a55',
  foliageDeep: '#4e693b',
  lake: '#588ca6',
  lakeLight: '#86b7cd',
  satchel: '#e0d0b0',
  satchelShade: '#bfa984',
  trousers: '#524b46',
  shoe: '#2d2623',
  hair: '#26201d',
  skin: '#ebb990',
  skinShade: '#d59d72',
  parcel: '#d5ae80',
  parcelShade: '#b48a5c',
  twine: '#6e4f32',
  tomato: '#d94d38',
  cabbage: '#8db467',
};

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawGroundShadow(ctx, rx, ry, ox = 4, oy = 3) {
  ctx.save();
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawChalkHalo(ctx, rx, ry, time, reducedMotion) {
  const pulse = reducedMotion ? 0 : Math.sin(time * 2.2) * 1.4;
  ctx.save();
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.ellipse(0, 2, rx + pulse, ry + pulse * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTileRoof(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.tile;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();

  // 屋脊亮边与瓦垄排线
  ctx.fillStyle = PALETTE.tileLight;
  ctx.fillRect(x + 2, y + 1, w - 4, 2.5);

  ctx.strokeStyle = PALETTE.tileDark;
  ctx.lineWidth = 1;
  const cols = Math.max(4, Math.floor(w / 5.5));
  const step = w / cols;
  ctx.beginPath();
  for (let i = 1; i < cols; i += 1) {
    const rx = x + i * step;
    ctx.moveTo(rx, y + 3);
    ctx.lineTo(rx, y + h);
  }
  ctx.stroke();
}

function drawCourtyardGate(ctx, time, reducedMotion) {
  const sway = reducedMotion ? 0 : Math.sin(time * 1.6) * 1.6;
  drawGroundShadow(ctx, 34, 14, 8, 5);

  // 左侧白灰砖院墙与石砌底座
  ctx.fillStyle = PALETTE.plaster;
  ctx.fillRect(-34, -22, 18, 22);
  ctx.fillStyle = PALETTE.stone;
  ctx.fillRect(-34, -7, 18, 7);
  drawTileRoof(ctx, -36, -27, 21, 6);

  // 右侧红砖院墙
  ctx.fillStyle = PALETTE.brick;
  ctx.fillRect(15, -22, 19, 22);
  ctx.fillStyle = PALETTE.stoneDark;
  ctx.fillRect(15, -6, 19, 6);
  drawTileRoof(ctx, 14, -27, 22, 6);

  // 中央红砖门楼
  ctx.fillStyle = PALETTE.brickDeep;
  ctx.fillRect(-17, -33, 34, 33);
  ctx.fillStyle = PALETTE.brick;
  ctx.fillRect(-16, -32, 31, 31);

  // 细腻红砖横缝
  ctx.strokeStyle = 'rgba(246, 232, 212, 0.34)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let by = -26; by <= -6; by += 5) {
    ctx.moveTo(-15, by);
    ctx.lineTo(14, by);
  }
  ctx.stroke();

  // 半掩木院门与石阶
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(-8, -22, 16, 22);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(-7, -21, 10, 20);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(-5, -19, 2, 16);
  ctx.fillStyle = PALETTE.plaster;
  ctx.fillRect(-11, -1, 22, 4);

  // 门楼灰瓦顶
  drawTileRoof(ctx, -20, -40, 40, 9);

  // 屋檐下悬挂的金黄玉米穗
  ctx.fillStyle = PALETTE.corn;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(-28 + i * 3.8, -16, 1.5, 4.2, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // 墙头探出的秋日柿子树枝
  ctx.save();
  ctx.translate(-26, -24);
  ctx.rotate(sway * 0.02);
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.quadraticCurveTo(-5, -8, -11, -16);
  ctx.moveTo(-4, -5);
  ctx.quadraticCurveTo(2, -13, 6, -18);
  ctx.stroke();

  // 金黄秋叶团
  ctx.fillStyle = PALETTE.foliageGold;
  ctx.beginPath();
  ctx.arc(-10, -15, 7, 0, Math.PI * 2);
  ctx.arc(-2, -18, 6.5, 0, Math.PI * 2);
  ctx.arc(5, -15, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // 明亮橘红柿子
  const fruits = [
    [-12, -12],
    [-4, -15],
    [4, -12],
    [-8, -20],
  ];
  for (const [fx, fy] of fruits) {
    ctx.fillStyle = PALETTE.persimmon;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.persimmonLight;
    ctx.beginPath();
    ctx.arc(fx - 0.8, fy - 0.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAutumnTree(ctx, time, reducedMotion, withPersimmons = true) {
  const sway = reducedMotion ? 0 : Math.sin(time * 1.45) * 2.2;
  drawGroundShadow(ctx, 22, 9, 7, 4);

  // 树干与分枝
  ctx.fillStyle = PALETTE.woodDark;
  ctx.beginPath();
  ctx.moveTo(-4.5, 2);
  ctx.lineTo(-2.8, -24);
  ctx.lineTo(2.8, -24);
  ctx.lineTo(5, 2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(-9, -29);
  ctx.moveTo(0, -20);
  ctx.lineTo(10, -28);
  ctx.stroke();

  // 分层水彩秋叶冠
  ctx.save();
  ctx.translate(sway * 0.45, 0);
  ctx.fillStyle = PALETTE.foliageWarm;
  ctx.beginPath();
  ctx.arc(-10, -29, 11, 0, Math.PI * 2);
  ctx.arc(10, -28, 10.5, 0, Math.PI * 2);
  ctx.arc(0, -37, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.foliageGold;
  ctx.beginPath();
  ctx.arc(-6, -34, 9.5, 0, Math.PI * 2);
  ctx.arc(6, -33, 9, 0, Math.PI * 2);
  ctx.arc(0, -40, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 236, 174, 0.45)';
  ctx.beginPath();
  ctx.arc(-5, -39, 5.5, 0, Math.PI * 2);
  ctx.fill();

  if (withPersimmons) {
    const dots = [
      [-11, -27],
      [-2, -33],
      [9, -26],
      [3, -40],
    ];
    for (const [dx, dy] of dots) {
      ctx.fillStyle = PALETTE.persimmon;
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRoadSignpost(ctx, time, reducedMotion) {
  const leafSway = reducedMotion ? 0 : Math.sin(time * 2.1) * 1.4;
  drawGroundShadow(ctx, 20, 8, 6, 4);
  drawChalkHalo(ctx, 23, 10, time, reducedMotion);

  // 路边青石里程墩
  ctx.fillStyle = PALETTE.stone;
  roundRectPath(ctx, -18, -11, 12, 13, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.plaster;
  ctx.fillRect(-15, -8, 6, 4);

  // 木质指路牌立柱
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(-2.5, -38, 5, 40);
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(-1.5, -37, 1.8, 38);

  // 指向口头镇的木牌（向右）
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, -34);
  ctx.lineTo(18, -34);
  ctx.lineTo(24, -29);
  ctx.lineTo(18, -24);
  ctx.lineTo(-4, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 牌面水彩朱砂指向笔触
  ctx.fillStyle = PALETTE.vermilion;
  ctx.fillRect(0, -30, 14, 2.2);

  // 指向西李庄的木牌（向左）
  ctx.fillStyle = PALETTE.paperWarm;
  ctx.beginPath();
  ctx.moveTo(4, -21);
  ctx.lineTo(-16, -21);
  ctx.lineTo(-21, -17);
  ctx.lineTo(-16, -13);
  ctx.lineTo(4, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.indigo;
  ctx.fillRect(-13, -18, 12, 2);

  // 墩旁随风轻晃的草叶
  ctx.strokeStyle = PALETTE.foliageSage;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, 1);
  ctx.quadraticCurveTo(10 + leafSway, -6, 13 + leafSway, -10);
  ctx.moveTo(11, 2);
  ctx.quadraticCurveTo(14 + leafSway, -4, 17 + leafSway, -7);
  ctx.stroke();
}

function drawMarketStall(ctx, time, reducedMotion) {
  const breeze = reducedMotion ? 0 : Math.sin(time * 2.3) * 1.6;
  const steam = reducedMotion ? 0 : (time * 12) % 14;
  drawGroundShadow(ctx, 38, 15, 7, 5);

  // 木棚支架
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(-30, -36, 4, 38);
  ctx.fillRect(26, -36, 4, 38);

  // 微笑戴头巾的摊主剪影（对照 storyboard 右上）
  ctx.fillStyle = '#844b48';
  roundRectPath(ctx, -10, -28, 20, 16, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(0, -32, 6.2, 0, Math.PI * 2);
  ctx.fill();
  // 浅米色头巾
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.arc(0, -33.5, 6.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  // 木质摊桌与竹编菜筐
  ctx.fillStyle = PALETTE.wood;
  roundRectPath(ctx, -31, -14, 62, 14, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.woodLight;
  ctx.fillRect(-30, -14, 60, 4);

  // 左筐：红番茄
  ctx.fillStyle = PALETTE.parcelShade;
  ctx.beginPath();
  ctx.ellipse(-18, -12, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.tomato;
  for (const [tx, ty] of [
    [-21, -13],
    [-17, -14.5],
    [-14, -12.5],
  ]) {
    ctx.beginPath();
    ctx.arc(tx, ty, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 中间：牛皮纸绳扎包裹（交付视觉焦点）
  ctx.fillStyle = PALETTE.parcel;
  roundRectPath(ctx, -6, -19, 13, 8, 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.twine;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0.5, -19);
  ctx.lineTo(0.5, -11);
  ctx.moveTo(-6, -15);
  ctx.lineTo(7, -15);
  ctx.stroke();

  // 右筐：翠绿白菜与青葱
  ctx.fillStyle = PALETTE.parcelShade;
  ctx.beginPath();
  ctx.ellipse(17, -12, 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cabbage;
  ctx.beginPath();
  ctx.ellipse(15, -14, 5.5, 4, -0.2, 0, Math.PI * 2);
  ctx.ellipse(21, -13, 4.5, 3.2, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // 柔和上升暖气（减弱动态下隐藏）
  if (!reducedMotion) {
    ctx.strokeStyle = 'rgba(255, 250, 236, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-22, -20 - steam * 0.4);
    ctx.quadraticCurveTo(-24, -25 - steam * 0.5, -20, -29 - steam * 0.6);
    ctx.stroke();
  }

  // 靛蓝帆布大集遮阳棚（随微风柔和起伏）
  ctx.fillStyle = PALETTE.awningCloth;
  ctx.beginPath();
  ctx.moveTo(-36, -34 + breeze * 0.3);
  ctx.lineTo(-28, -48);
  ctx.lineTo(28, -48);
  ctx.lineTo(36, -34 - breeze * 0.3);
  ctx.closePath();
  ctx.fill();

  // 棚布浅靛条纹
  ctx.fillStyle = PALETTE.awningStripe;
  ctx.beginPath();
  ctx.moveTo(-16, -48);
  ctx.lineTo(-4, -48);
  ctx.lineTo(-2, -34);
  ctx.lineTo(-20, -34);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(10, -48);
  ctx.lineTo(21, -48);
  ctx.lineTo(26, -34);
  ctx.lineTo(13, -34);
  ctx.closePath();
  ctx.fill();

  // 波浪棚檐
  ctx.fillStyle = PALETTE.indigoDark;
  for (let i = -3; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.arc(i * 11.5 + 5.5, -33.5 + breeze * 0.25, 5.8, 0, Math.PI);
    ctx.fill();
  }
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function laneHouse(ctx, style) {
  const brick = style === 2,
    width = style === 3 ? 62 : 51,
    wall = brick ? '#b97b59' : style === 3 ? '#ddc8a7' : '#e7dcc3';
  const x = -width / 2,
    y = -1,
    depth = 17,
    up = -15;
  polygon(ctx,'rgba(91,80,95,.22)',[[x,y],[x+width,y],[x+width+depth,y+up],[x+width+depth+12,y+up+7],[x+width+13,y+7],[x+10,y+6]]);
  polygon(ctx, wall, [
    [x, y],
    [x + width, y],
    [x + width, y - 29],
    [x, y - 29],
  ]);
  polygon(ctx, brick ? '#9b6955' : '#bcac96', [
    [x + width, y],
    [x + width + depth, y + up],
    [x + width + depth, y + up - 27],
    [x + width, y - 29],
  ]);
  polygon(ctx, '#aa9782', [
    [x, y - 3],
    [x + width, y - 3],
    [x + width, y],
    [x, y],
  ]);
  if (brick) {
    ctx.strokeStyle = '#ce9878';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let row = 0; row < 5; row++) {
      const ry = y - 6 - row * 4;
      ctx.moveTo(x, ry);
      ctx.lineTo(x + width, ry);
      for (let bx = x + 4 + (row % 2) * 5; bx < x + width; bx += 10) {
        ctx.moveTo(bx, ry);
        ctx.lineTo(bx, ry - 4);
      }
    }
    ctx.stroke();
  }
  const roof = style === 3 ? '#777474' : '#666d70',
    ridge = style === 3 ? '#99918a' : '#939899';
  polygon(ctx, roof, [
    [x - 4, y - 29],
    [x + width + 2, y - 29],
    [x + width + 13, y - 48],
    [x + 7, y - 48],
  ]);
  polygon(ctx, '#575b62', [
    [x + width + 2, y - 29],
    [x + width + depth + 4, y + up - 27],
    [x + width + 13, y - 48],
  ]);
  polygon(ctx, ridge, [
    [x + 5, y - 49],
    [x + width + 14, y - 49],
    [x + width + 13, y - 46],
    [x + 5, y - 46],
  ]);
  ctx.strokeStyle = '#858a87';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < width + 4; i += 4) {
    ctx.moveTo(x + i - 2, y - 30);
    ctx.lineTo(x + i + 7, y - 46);
  }
  ctx.stroke();
  ctx.fillStyle = '#725840';
  ctx.fillRect(x + 8, y - 17, 9, 16);
  ctx.fillStyle = '#a17c50';
  ctx.fillRect(x + 9, y - 16, 3, 14);
  for (const wx of [x + width * 0.48, x + width * 0.76]) {
    ctx.fillStyle = '#8c735b';
    ctx.fillRect(wx - 1, y - 20, 9, 11);
    ctx.fillStyle = '#53656b';
    ctx.fillRect(wx, y - 19, 7, 8);
    ctx.fillStyle = '#b7a48d';
    ctx.fillRect(wx + 3, y - 19, 1, 8);
    ctx.fillRect(wx, y - 15, 7, 1);
  }
  if (style === 3) {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#9b815d' : '#b49b70';
      ctx.fillRect(x - 11 + i * 5, y + 4, 2, 7);
    }
    ctx.fillRect(x - 11, y + 7, 32, 1.5);
  } else {
    polygon(ctx, '#c3af8e', [
      [x + 4, y],
      [x + 20, y],
      [x + 17, y + 4],
      [x + 1, y + 4],
    ]);
  }
}

function poplar(ctx, style, time, reducedMotion) {
  const tall = style !== 2,
    w = tall ? 16 : 28,
    h = tall ? 78 : 54,
    y = -h * 0.65;
  drawGroundShadow(ctx, w * 0.83, 5, 8, 3);
  polygon(ctx, '#74674c', [
    [-3, 2],
    [-1, -h * 0.7],
    [2, -h * 0.65],
    [3, 2],
  ]);
  ctx.save();
  ctx.translate(reducedMotion ? 0 : Math.sin(time * 1.7) * 1.6, 0);
  const tone =
    style === 1
      ? ['#78814f', '#9aa25d', '#c0b363']
      : style === 2
        ? ['#788256', '#99a560', '#c3b55e']
        : ['#a08843', '#c6a448', '#dfba57'];
  for (let i = 0; i < 30; i++) {
    const angle = i * 2.399963,
      rad = Math.sqrt(i / 30),
      lx = Math.cos(angle) * w * rad,
      ly = y + Math.sin(angle) * h * 0.32 * rad;
    ctx.fillStyle = tone[(i + Math.floor((lx + ly) / 7) + 120) % 3];
    ctx.beginPath();
    ctx.ellipse(lx, ly, tall ? 6.6 : 8.4, tall ? 11 : 7, angle * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(93,87,58,.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, y + 2);
  ctx.moveTo(0, y + 13);
  ctx.lineTo(-w * 0.45, y - 1);
  ctx.stroke();
  ctx.restore();
}

function farmProp(ctx, kind, style) {
  if (kind === 'field') {
    polygon(ctx, '#bea878', [
      [-31, -4],
      [-12, -18],
      [34, -12],
      [12, 4],
    ]);
    ctx.strokeStyle = '#927b4f';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      ctx.moveTo(-28 + i * 5, -4 + i * 0.7);
      ctx.lineTo(-10 + i * 5, -17 + i * 0.65);
    }
    ctx.stroke();
    for (let i = 0; i < 15; i++) {
      const x = (i % 5) * 7 - 16 - Math.floor(i / 5) * 4,
        y = Math.floor(i / 5) * 3 - 10;
      ctx.strokeStyle = style % 2 ? '#939849' : '#b79a4f';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y - 5);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y - 6);
      ctx.stroke();
    }
    return;
  }
  drawGroundShadow(ctx, kind === 'well' ? 14 : 10, 4, 2, 2);
  if (kind === 'well') {
    ctx.fillStyle = '#9c9283';
    ctx.fillRect(-12, -7, 24, 8);
    ctx.beginPath();
    ctx.ellipse(0, -7, 12, 6, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#5c625f';
    ctx.beginPath();
    ctx.ellipse(0, -7, 8, 3.5, 0, 0, 2 * Math.PI);
    ctx.fill();
    return;
  }
  polygon(ctx, '#ae8554', [
    [-10, -9],
    [10, -9],
    [7, 1],
    [-7, 1],
  ]);
  ctx.fillStyle = '#d2b082';
  ctx.beginPath();
  ctx.ellipse(0, -9, 10, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = style % 2 ? '#ad653c' : '#b4ad55';
    ctx.beginPath();
    ctx.arc(-6 + (i % 3) * 5, -10 - Math.floor(i / 3) * 2.2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLandmark(ctx, { kind = 'house', x = 0, y = 0, scale = 1, time = 0, variant = 0, reducedMotion = false } = {}) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y) || scale <= 0) return;
  const style = Math.min(3, Math.max(0, Math.floor(variant * 4)));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (kind === 'house') {
    if (style === 0) drawCourtyardGate(ctx, time, reducedMotion);
    else laneHouse(ctx, style);
  } else if (kind === 'tree') {
    if (style === 0) drawAutumnTree(ctx, time, reducedMotion, true);
    else poplar(ctx, style, time, reducedMotion);
  } else if (kind === 'sign') drawRoadSignpost(ctx, time, reducedMotion);
  else if (kind === 'stall') drawMarketStall(ctx, time, reducedMotion);
  else farmProp(ctx, kind, style);
  ctx.restore();
}

export function drawWalker(
  ctx,
  {
    x = 0,
    y = 0,
    scale = 1,
    facing = 'S',
    phase = 0,
    moving = false,
    action = 'idle',
    reducedMotion = false,
  } = {},
) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y) || scale <= 0) return;

  const compass = String(facing || 'S').toUpperCase();
  const lateral = compass.includes('E') ? 1 : compass.includes('W') ? -1 : 0;
  const diagonal = lateral !== 0 && compass.length === 2;
  const dir = compass.startsWith('N')
    ? 'up'
    : compass.startsWith('S')
      ? 'down'
      : lateral > 0
        ? 'right'
        : 'left';
  const activeMove = Boolean(moving);

  const stride = activeMove && !reducedMotion ? Math.sin(phase) : 0;
  const bob =
    activeMove && !reducedMotion
      ? Math.abs(Math.sin(phase)) * 2.6
      : reducedMotion
        ? 0
        : Math.sin(phase * 0.5) * 0.5;
  const lean = activeMove && !reducedMotion ? (dir === 'left' ? -0.09 : dir === 'right' ? 0.09 : 0.04) : 0;
  // 帆布挎包约 80ms 滞后摆动（对照分镜一）
  const satchelSwing = activeMove && !reducedMotion ? Math.sin(phase - 0.55) * 2.8 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 1. 柔和紫灰落地投影
  drawGroundShadow(ctx, 11.5 - bob * 0.25, 4.8, 3, 2.5);

  // 2. 步行脚底极淡土黄水彩尘点（减弱动态时关闭）
  if (activeMove && !reducedMotion) {
    const dustAlpha = 0.22 + 0.14 * Math.abs(stride);
    const dustDir = dir === 'right' ? -1 : dir === 'left' ? 1 : 0;
    const dustY = dir === 'up' ? 4 : dir === 'down' ? -4 : 1;
    ctx.fillStyle = `rgba(218, 184, 138, ${dustAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(dustDir * 9 - stride * 2, dustY, 2.6, 0, Math.PI * 2);
    ctx.arc(dustDir * 14, dustY + 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(lean + (diagonal ? lateral * 0.09 : 0));

  // 3. 双腿与布鞋（步频交替抬脚）
  const leftLegY = stride > 0 ? -stride * 2.4 : 0;
  const rightLegY = stride < 0 ? stride * 2.4 : 0;
  const leftLegX = dir === 'left' || dir === 'right' ? stride * 4.2 : -3.4 + lateral * stride * 1.4;
  const rightLegX = dir === 'left' || dir === 'right' ? -stride * 4.2 : 3.4 - lateral * stride * 1.4;

  // 左腿
  ctx.fillStyle = PALETTE.trousers;
  roundRectPath(ctx, leftLegX - 2.3, -11 + leftLegY, 4.6, 10, 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.shoe;
  ctx.beginPath();
  ctx.ellipse(leftLegX, -0.5 + leftLegY, 3.1, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 右腿
  ctx.fillStyle = PALETTE.trousers;
  roundRectPath(ctx, rightLegX - 2.3, -11 + rightLegY, 4.6, 10, 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.shoe;
  ctx.beginPath();
  ctx.ellipse(rightLegX, -0.5 + rightLegY, 3.1, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. 靛蓝棉布外衣躯干
  ctx.fillStyle = PALETTE.indigoDark;
  roundRectPath(ctx, -8.5, -25.5, 17, 16, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.indigo;
  roundRectPath(ctx, -7.8, -25, 15.6, 14.5, 5.5);
  ctx.fill();
  // 左上暖阳肩部高光
  ctx.fillStyle = PALETTE.indigoLight;
  ctx.beginPath();
  ctx.ellipse(-2.8, -22.5, 4.4, 2.2, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // 5. 帆布斜挎包（带背带与滞后摆动）
  const bagSide = lateral > 0 ? -6.8 : lateral < 0 ? 6.8 : -7.2;
  ctx.strokeStyle = PALETTE.satchelShade;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (dir === 'right') {
    ctx.moveTo(4, -24);
    ctx.lineTo(-5 + satchelSwing * 0.4, -12);
  } else {
    ctx.moveTo(-4, -24);
    ctx.lineTo(5 + satchelSwing * 0.4, -12);
  }
  ctx.stroke();

  ctx.save();
  ctx.translate(bagSide + satchelSwing * 0.55, -13);
  ctx.rotate(satchelSwing * 0.045);
  ctx.fillStyle = PALETTE.satchelShade;
  roundRectPath(ctx, -4.4, -3.6, 8.8, 8.4, 2.2);
  ctx.fill();
  ctx.fillStyle = PALETTE.satchel;
  roundRectPath(ctx, -4, -3.2, 8, 7.6, 2);
  ctx.fill();
  // 包盖折线
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3.6, -0.2);
  ctx.lineTo(3.6, -0.2);
  ctx.stroke();
  ctx.restore();

  // 6. 头部、微卷深发与面部朝向
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(0, -31.5, 6.8, 0, Math.PI * 2);
  ctx.fill();

  if (dir === 'up') {
    // 背影：整片柔软黑发
    ctx.fillStyle = PALETTE.hair;
    ctx.beginPath();
    ctx.arc(0, -32.2, 7.2, 0, Math.PI * 2);
    ctx.fill();
    if (diagonal) {
      ctx.fillStyle = PALETTE.skin;
      ctx.beginPath();
      ctx.ellipse(lateral * 5.1, -30, 2.8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 顶部与耳侧微乱碎发（对齐 storyboard 角色剪影）
    ctx.fillStyle = PALETTE.hair;
    ctx.beginPath();
    ctx.arc(0, -33.2, 7.1, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(6.2, -31.5);
    ctx.lineTo(3.5, -33.8);
    ctx.lineTo(0, -32);
    ctx.lineTo(-3.8, -33.8);
    ctx.lineTo(-6.4, -31.2);
    ctx.closePath();
    ctx.fill();

    // 清晰眼神朝向
    const eyeOffsetX = lateral * (diagonal ? 1.7 : 2.4);
    ctx.fillStyle = PALETTE.hair;
    ctx.beginPath();
    ctx.arc(-2.1 + eyeOffsetX, -30.5, 0.95, 0, Math.PI * 2);
    ctx.arc(2.1 + eyeOffsetX, -30.5, 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. 动作态手持道具与明确结果反馈（满足 AC3 及减弱动态清晰辨识）
  const frontX =
    action === 'pickup' ? 16 : action === 'handover' ? 10 : action === 'receive' ? bagSide : lateral * 9.5;
  const frontY =
    action === 'pickup'
      ? -24
      : action === 'handover'
        ? -20
        : action === 'receive'
          ? -12
          : dir === 'up'
            ? -21
            : -16;

  if (['pickup', 'handover', 'receive'].includes(action)) {
    // 赶集交付：双手托起绳扎牛皮纸包
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(frontX - 4, frontY + 2, 2.1, 0, Math.PI * 2);
    ctx.arc(frontX + 4, frontY + 2, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.parcel;
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 1;
    roundRectPath(ctx, frontX - 6.5, frontY - 4.5, 13, 8.5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = PALETTE.twine;
    ctx.beginPath();
    ctx.moveTo(frontX, frontY - 4.5);
    ctx.lineTo(frontX, frontY + 4);
    ctx.moveTo(frontX - 6.5, frontY - 0.2);
    ctx.lineTo(frontX + 6.5, frontY - 0.2);
    ctx.stroke();
  } else if (action === 'stamp') {
    // 纪念册落印：翻开小手账 + 头顶朱砂印标
    ctx.fillStyle = PALETTE.paper;
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 1;
    roundRectPath(ctx, frontX - 7, frontY - 4, 14, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.vermilion;
    ctx.beginPath();
    ctx.arc(frontX + 3, frontY + 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.vermilion;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -5, -49, 10, 10, 2);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}
