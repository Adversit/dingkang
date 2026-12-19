// Original souvenir illustration. The playable pieces and the print share
// one locally drawn sheet, including the exact same grain and reflection.
export const landscapeCrop = { x: 48, y: 48, width: 1824, height: 928 };

export function paintLandscape() {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1200;
  const c = canvas.getContext('2d');
  const { x, y, width, height } = landscapeCrop;
  let seed = 724;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function fill(color, path) {
    c.fillStyle = color;
    c.fill(typeof path === 'string' ? new Path2D(path) : path);
  }
  function oval(color, x, y, w, h, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function wash(top, bottom, stops) {
    const g = c.createLinearGradient(0, top, 0, bottom);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    c.fillStyle = g;
    c.fillRect(0, top, width, bottom - top);
  }
  c.fillStyle = '#fff1ce';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.rect(0, 0, width, height);
  c.clip();
  const horizon = 526, sun = 1124;
  wash(0, horizon, [[0, '#28607b'], [0.22, '#958499'], [0.5, '#ec8674'], [0.78, '#ffc579'], [1, '#ffe4a1']]);
  const glow = c.createRadialGradient(sun, 326, 98, sun, 326, 504);
  glow.addColorStop(0, '#ffdf72e0');
  glow.addColorStop(0.46, '#ff916d70');
  glow.addColorStop(1, '#ffe87900');
  c.fillStyle = glow;
  c.fillRect(0, 0, width, horizon);
  oval('#fff5b9', sun, 311, 106, 106);
  fill('#ffc696ab', 'M452 178 Q610 171 670 156 Q711 150 802 158 Q860 157 934 145 Q910 163 748 168 L675 179 L777 180 Q648 189 452 178Z');
  fill('#ffddb05c', 'M1290 115 Q1370 111 1488 70 Q1564 77 1752 5 L1824 8 L1824 71 Q1753 62 1578 104 Q1489 93 1373 118Z');
  fill('#ffbd7c', 'M804 335 Q888 320 1000 321 L1088 333 Q1040 329 925 341Z');
  fill('#ffd691', 'M1117 359 Q1263 356 1367 320 L1458 327 L1423 352 Q1338 347 1197 365Z');
  for (let i = 0; i < 115; i++) {
    const u = random() * width, v = random() * 387;
    if (Math.abs(u - sun) > 164) oval('#fff2c13d', u, v, 5 + random() * 78, 0.8 + random() * 1.7, -0.014);
  }

  // Each ridge keeps its hand-set silhouette with small cut-paper edges.
  function ridge(points, color, roughness) {
    const path = new Path2D();
    path.moveTo(-2, horizon);
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      for (let u = x0; u < x1; u += 4) {
        const noise = (random() - 0.5 + Math.sin(u * 0.073) * 0.4 + Math.sin(u * 0.018)) * roughness;
        path.lineTo(u, y0 + (y1 - y0) * (u - x0) / (x1 - x0) + noise);
      }
    }
    path.lineTo(width + 2, horizon);
    path.closePath();
    fill(color, path);
  }
  ridge([[0,205],[282,267],[533,245],[688,325],[775,315],[929,370],[970,362],[1120,390],[1288,350],[1379,365],[1585,290],[1680,309],[1830,227]], '#db7766', 6);
  ridge([[0,320],[183,278],[290,313],[439,293],[597,356],[687,354],[775,398],[901,384],[1024,426],[1167,418],[1360,390],[1506,329],[1592,350],[1830,239]], '#aa5762', 6);
  ridge([[0,282],[184,311],[271,358],[493,324],[572,379],[759,418],[844,404],[980,442],[1312,476],[1430,424],[1554,415],[1720,349],[1830,357]], '#714863', 7);
  fill('#ffaf759e', 'M660 447 Q1100 490 1377 435 L1351 478 L815 499Z');
  ridge([[0,362],[140,400],[335,376],[437,409],[603,432],[782,480],[1050,508],[1160,498],[1355,473],[1517,413],[1624,441],[1830,347]], '#345167', 5);

  function grove(u, v, size, color) {
    for (let i = 0; i < 10; i++) {
      const tx = u + (random() - 0.5) * size * 1.5;
      const h = size * (0.24 + random() * 0.8);
      c.fillStyle = color;
      c.fillRect(tx - h / 35, v - h * 0.44, h / 17, h * 0.46);
      oval(color, tx, v - h * 0.58, h * 0.118, h * 0.48, random() * 0.2 - 0.1);
      for (let k = 0; k < 16; k++) {
        oval(color, tx + (random() - 0.5) * h * 0.23, v - h * (0.33 + random() * 0.55), h * 0.047, h * 0.07);
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const u = random() * width;
    grove(u, horizon - 1, 12 + random() * 36, '#29445b');
  }
  fill('#274058', 'M0 451 L260 475 Q553 459 805 514 L937 526 H0Z M1824 370 Q1550 478 1333 495 L1244 524 H1824Z');
  for (let i = 0; i < 16; i++) {
    const u = 346 + random() * 368, v = 452 + u * 0.064 + random() * 12;
    const w = 20 + random() * 33;
    c.fillStyle = i % 2 ? '#e99f70' : '#fbd589';
    c.fillRect(u, v, w, w * 0.34);
    fill('#203648', `M${u - 4} ${v}l8 -10h${w - 8}l9 11z`);
    c.fillStyle = '#42283b';
    c.fillRect(u + w * 0.28, v + 3, 5, 7);
    c.fillRect(u + w * 0.66, v + 3, 4, 5);
  }
  fill('#1d3f53', 'M0 465 Q252 445 487 501 L926 522 L1078 530 H0Z');

  wash(horizon, height, [[0, '#fcad77'], [0.33, '#b47881'], [0.72, '#305a71'], [1, '#093f51']]);
  c.save();
  c.translate(0, horizon * 1.77);
  c.scale(1, -0.77);
  c.globalAlpha = 0.38;
  c.drawImage(canvas, x, y, width, horizon, 0, 0, width, horizon);
  c.restore();
  for (let i = 0; i < 6; i++) {
    const scale = 0.3 + i * 0.083;
    c.save();
    c.translate(675 + i * 50, 284 - Math.sin(i / 3) * 58 - i * 6);
    c.scale(scale, scale);
    c.rotate(-0.24 + Math.sin(i * 7) * 0.2 + 0.2);
    fill('#502e44', 'M0 0Q-14 -26 -44 -18Q-17 -18 0 10Q9 -13 39 -18Q12 -24 0 0Z');
    c.restore();
  }
  for (let i = 0; i < 1750; i++) {
    const t = random();
    oval(i % 3 ? '#f4b88b55' : '#15476855', random() * width, horizon + t * 398, 2 + random() * (13 + t * 34), 0.6 + t * 1.4);
  }
  for (let i = 0; i < 560; i++) {
    const t = random();
    const u = sun + (random() - random()) * (90 + t * 270);
    oval(['#fff2ac', '#f8a562', '#ff8551', '#ffdaad'][i % 4], u, horizon + t * 396, 3 + random() * (8 + t * 20), 0.7 + random() * 2.1);
  }

  // Near and far banks leave a path of sunlight down the middle.
  fill('#123f51', 'M0 432 Q200 464 413 530 L635 540 L400 554 L591 562 L0 586Z M1824 397 L1443 502 L1284 518 L1538 541 L1824 534Z');
  for (const [u,v,h] of [[1700,480,188],[1554,500,109],[1457,518,76],[236,505,158],[387,534,79]]) grove(u, v, h, '#113f51');
  fill('#082f41', 'M1824 540 L1741 537 L1650 573 L1488 616 L1702 654 L1575 662 L1824 689Z M0 518 Q257 530 441 637 L708 663 L513 681 L635 702 L0 727Z');
  for (let i = 0; i < 28; i++) {
    const u = random() * 460;
    oval('#0b3444', u, 549 + u * 0.21, 24 + random() * 50, 16 + random() * 34);
  }
  const shadow = '#0a2534';
  fill(shadow, 'M0 0H164 Q360 52 631 35 Q465 84 358 60 Q277 69 180 100 Q86 187 34 472 L0 587Z');
  for (let i = 0; i < 66; i++) {
    const u = random() * 635, start = 31 + Math.sin(u / 170) * 20;
    const length = (730 - u) * (0.23 + random() * 0.61);
    c.strokeStyle = shadow;
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(u, start);
    const dx = 12 + random() * 65;
    for (let v = 0; v < length; v += 14) {
      const at = u + Math.sin(v / length * Math.PI * 0.73) * dx;
      c.lineTo(at, start + v);
      ovalLeaf(at, start + v, (v % 4 ? -1 : 1) * (10 + random() * 12), 15 + random() * 16);
    }
    c.stroke();
  }
  function ovalLeaf(u, v, dx, dy, color = shadow) {
    const leaf = new Path2D();
    leaf.moveTo(u,v);
    leaf.quadraticCurveTo(u + dx * 1.2, v + dy * 0.54, u + dx, v + dy);
    leaf.quadraticCurveTo(u + dx * 0.36, v + dy * 0.63, u, v);
    fill(color, leaf);
  }
  fill(shadow, 'M0 625 Q187 720 261 763 L477 797 L545 860 L864 928 H0Z M1824 664 L1712 762 L1609 757 L1441 877 L1291 928 H1824Z');
  for (let i = 0; i < 126; i++) {
    const right = i % 2;
    const u = right ? 1340 + random() * 480 : random() * 772;
    const t = right ? (u - 1250) / 560 : (800 - u) / 800;
    const v = height - t * (100 + random() * 230);
    const end = u + (random() - 0.47) * 172;
    const stalk = new Path2D();
    stalk.moveTo(u - 5, height);
    stalk.quadraticCurveTo(u, v + 42, end, v);
    stalk.quadraticCurveTo(u + 7, v + 48, u + 5, height);
    fill(shadow, stalk);
    if (i % 3) oval(shadow, end, v, 4, 23, (u - end) / 119);
  }
  for (const [u,v,direction] of [[128,835,-1],[268,888,1],[448,968,-1],[1626,949,-1],[1725,884,1]]) {
    c.strokeStyle = '#31666a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(u, height);
    for (let i = 0; i < 5; i++) {
      const px = u + direction * i * i * 2.8;
      c.lineTo(px,v - 21 * i);
      ovalLeaf(px, v - 21 * i, i % 2 ? -63 : 51, -43, i % 2 ? '#26535d' : '#367369');
    }
    c.stroke();
    for (let i = 0; i < 3; i++) {
      const px = u + direction * 39 + Math.cos(i * 2.2) * 13;
      const py = v - 89 + Math.sin(i * 2.2) * 12;
      oval(i % 2 ? '#a7442e' : '#cb4a2a', px, py, 10, 14, i * 0.65);
      oval('#ffb262', px - 3, py - 5, 3.5, 1.8, -0.64);
    }
  }
  c.restore();

  c.fillStyle = '#173f49';
  c.font = 'bold 105px STKaiti, KaiTi, serif';
  c.fillText('落日湾', 55, 1126);
  c.fillStyle = '#ab432a';
  c.fillRect(398, 1034, 60, 104);
  c.strokeStyle = '#f8d8a5';
  c.lineWidth = 2;
  c.strokeRect(402, 1038, 52, 96);
  c.fillStyle = '#ffefbd';
  c.font = 'bold 40px KaiTi, serif';
  c.fillText('行', 408, 1081);
  c.fillText('唐', 408, 1123);
  c.textAlign = 'right';
  c.fillStyle = '#233c44';
  c.font = 'bold 42px "Microsoft YaHei", sans-serif';
  c.fillText('河北石家庄 · 行唐县九口子乡东寺渔村', 1868, 1073);
  c.fillStyle = '#725241';
  c.font = '32px "Microsoft YaHei", sans-serif';
  c.fillText('《西李庄到口头集》原创绘景   地名取自行唐县政府、石家庄市文旅局', 1868, 1135);

  // A small repeated grain avoids a full-frame pixel read on mobile.
  const paper = document.createElement('canvas');
  paper.width = paper.height = 48;
  const ctx = paper.getContext('2d');
  const grain = ctx.createImageData(paper.width, paper.height);
  for (let i = 0; i < grain.data.length; i += 4) {
    const shade = random() < 0.5 ? 24 : 244;
    grain.data.set([shade, shade, shade, 12], i);
  }
  ctx.putImageData(grain, 0, 0);
  c.fillStyle = c.createPattern(paper, 'repeat');
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

// All tabletop drawings use the same 340-unit surface. The controls are
// native HTML buttons laid over their instruments by encounter-ui.mjs.
const svg = (height, content) => `<svg aria-hidden="true" viewBox="0 0 340 ${height}">${content}</svg>`;
const date = `<ellipse rx="14" ry="10" fill="#5f271f"/><ellipse cy="-2" rx="13" ry="9" fill="#b6381b"/>
  <ellipse cx="-3" cy="-6" rx="6" ry="2" fill="#f88136"/><path d="M10 0l6 -5" stroke="#632e21" stroke-width="2"/>`;

export function teaTable() {
  const rim = 'M-48 1Q-44 47 -19 53H19Q44 47 48 1Q0 -11 -48 1';
  const cup = x => `<g transform="translate(${x} 99)">
    <ellipse cy="60" rx="61" ry="8" fill="#1a221c55"/>
    <ellipse cy="55" rx="58" ry="10" fill="#253e64"/><ellipse cy="52" rx="60" ry="10" fill="#f0edc9"/>
    <ellipse cy="53" rx="50" ry="7" fill="#9cd2bd"/><ellipse cy="55" rx="24" ry="5" fill="#355b74"/>
    <path fill="url(#teaGlass)" d="${rim}"/>
    <g clip-path="url(#meetCup)">
      <g class="meet-liquid">
        <rect x="-50" y="0" width="100" height="57" fill="url(#teaFill)"/>
        <ellipse rx="47" ry="6" fill="#ffbd4b"/><ellipse cy="-1" rx="35" ry="3" fill="#ffd87c"/>
      </g>
      <path d="M-38 -15Q-36 26 -22 38L-18 38Q-25 12 -24 -12" fill="#fff9d751"/>
      <path d="M-50 10Q0 24 50 10M-42 38Q0 51 42 38" fill="none" stroke="#294664" stroke-width="2"/>
      <g fill="#2c5370">${[-27,-9,9,27].map((x,i)=>`<path transform="translate(${x} ${i===1||i===2?31:29})" d="M0-8L5 0L0 8L-5 0Z"/>`).join('')}</g>
      <path d="M-50 45Q0 56 50 45V60H-50Z" fill="#335274"/>
    </g>
    <ellipse rx="48" ry="7" stroke="#fff8da" stroke-width="3" fill="none"/>
    <path class="meet-steam" d="M-13 -12q-9 -6 0 -14t0 -13M7 -14q-9 -6 0 -14t0 -13" stroke="#fff3c9aa" stroke-linecap="round" stroke-width="3" fill="none"/>
  </g>`;
  return svg(172, `<defs>
      <clipPath id="meetCup"><path d="${rim}"/></clipPath>
      <linearGradient id="teaGlass"><stop stop-color="#abd6c4"/><stop offset=".45" stop-color="#fffad5"/><stop offset="1" stop-color="#76adad"/></linearGradient>
      <linearGradient id="teaFill" x2="0" y2="1"><stop stop-color="#ed9b23"/><stop offset="1" stop-color="#a83612"/></linearGradient>
      <radialGradient id="teaPot" cx=".35" cy=".1"><stop stop-color="#e38b50"/><stop offset=".6" stop-color="#c65e32"/><stop offset="1" stop-color="#8b3023"/></radialGradient>
    </defs>
    <g fill="#244239" opacity=".42"><ellipse cx="168" cy="103" rx="60" ry="12"/></g>
    <g class="meet-flow" stroke="#ffcc5c" stroke-width="4" stroke-linecap="round"><path d="M90 66V130"/><path d="M250 66V130"/></g>
    <g class="meet-pot">
      <path d="M206 45Q262 20 226 74Q220 83 203 81" stroke="#b6582d" stroke-width="10" fill="none"/>
      <path d="M134 51C103 57 120 34 93 36L92 42C109 42 101 75 137 80Z" fill="#d6753c"/>
      <path d="M143 28C141 44 112 46 126 81Q139 102 204 89C226 85 233 52 199 36L197 27Z" fill="url(#teaPot)" stroke="#7c3024" stroke-width="2"/>
      <path d="M139 33Q170 40 203 32M128 78Q168 91 216 77" stroke="#f4b461" stroke-width="2" fill="none"/>
      <path d="M158 59q21 -20 25 8q-15 12 -25 -8M146 63q-1 -17 14 -17q-1 15 -14 17M178 48q13 -8 21 4q-11 7 -21 -4" fill="#ffe5a8"/>
      <path d="M135 29Q142 17 169 17Q195 16 205 29Q169 36 135 29Z" fill="#dc8040" stroke="#7a2a21" stroke-width="2"/>
      <ellipse cx="169" cy="15" rx="10" ry="7" fill="url(#teaPot)"/>
    </g>
    ${cup(90)}${cup(250)}
    <g transform="translate(163 141) rotate(28)">${date}</g><g transform="translate(181 154) rotate(-41)">${date}</g>`);
}

export function woodBench(parts) {
  const pin = 'M25 53Q170 30 315 53C329 56 329 99 315 101Q170 126 25 101C11 98 11 56 25 53';
  return svg(150, `<defs>
      <clipPath id="meetPin"><path d="${pin}"/></clipPath>
      <linearGradient id="woodTone" x2="0" y2="1"><stop stop-color="#b04b24"/><stop offset=".22" stop-color="#ffb762"/><stop offset=".57" stop-color="#c9652c"/><stop offset=".87" stop-color="#652b1c"/><stop offset="1" stop-color="#bc5728"/></linearGradient>
    </defs>
    <ellipse cx="170" cy="104" rx="148" ry="16" fill="#1a221c66"/>
    <path d="${pin}" fill="url(#woodTone)" stroke="#652513" stroke-width="2"/>
    <g clip-path="url(#meetPin)">
      <g fill="none" stroke="#68261277" stroke-width="1.4">
        ${Array.from({length:13}, (_,i)=>`<path d="M12 ${52 + i*4.4}q${38+i} ${i-8} 99 ${i*1.2-10}t213 ${9-i*1.35}"/>`).join('')}
        <ellipse cx="216" cy="79" rx="24" ry="6"/><ellipse cx="218" cy="79" rx="12" ry="3"/>
      </g>
      <path d="M23 65Q140 36 310 60Q151 50 23 69" fill="#ffe1aacc"/>
      ${Array.from({length:parts},(_,i)=>`<g class="meet-rough" transform="translate(${i*340/parts} 0)">
          <rect width="${340/parts+.3}" height="125" fill="#edcf91bd"/>
          <path d="M2 55l23 -12M16 70l40 -20M36 70l23 -12M0 88L66 56M12 91L51 72M19 95L62 74M32 102l32 -15M8 112l52 -27" fill="none" stroke="#fff8cc82" stroke-width="3"/>
        </g>`).join('')}
    </g>
    <ellipse cx="23" cy="77" rx="9" ry="23" fill="#7e3724"/><ellipse cx="23" cy="77" rx="6" ry="17" fill="#b85b30" stroke="#f1b463"/>
    <g class="meet-rag"><path fill="#6d411d66" d="M-23 12H23L14 24H-15Z"/>
      <path fill="#aac7ba" d="M-25 -14H24L26 15H-23Z"/><path fill="#205573" d="M-24 -14H22L17 8H-29Z"/>
      <path d="M-22 1L-18 -12M13 2L17 -11M-8 -5l5 -4l4 4l-4 4z" fill="none" stroke="#ffefbd" stroke-width="2"/>
    </g>`);
}

export function potato(i) {
  const colors = ['#bf5050','#aa4059','#d4773f','#983356'];
  return `<g transform="rotate(${[-19,13,-10,20][i]}) scale(${[.79,.93,1,.9][i]})">
    <path d="M19 -6q10 0 11 -5M-20 4q-2 5 -10 6" stroke="#f4ad6d" stroke-width="1.6" fill="none"/>
    <path d="M-24 5C-26 -12 19 -18 24 -6C28 10 -18 20 -24 5" fill="${colors[i]}" stroke="#682b30" stroke-width="1.5"/>
    <path d="M-20 -1Q-14 -9 13 -10Q-9 -7 -20 2" fill="#ffd497"/>
    <path d="M-12 4l2 1M-3 7l2 -3M4 -6l2 2M14 0l2 2M-7 -3l3 -1" stroke="#722435" stroke-width="2" stroke-linecap="round"/>
  </g>`;
}

export function scaleStand() {
  const pan = (x,content) => `<g class="meet-pan" data-x="${x}">
    <path d="M-46 61L0 0L46 61" fill="none" stroke="#f5d48c" stroke-width="1.7"/>
    <path d="M-46 61Q0 81 46 61Z" fill="#83522c"/>
    ${content}
    <path d="M-48 60Q0 89 48 60Z" fill="#cf8937" stroke="#ffd97e" stroke-width="2"/>
    <ellipse cy="61" rx="49" ry="3" fill="#ffdd81"/>
  </g>`;
  return svg(143, `<ellipse cx="170" cy="130" rx="67" ry="8" fill="#162a2855"/>
    <path d="M166 17H174L180 120H160Z" fill="#a66033" stroke="#e7b05c" stroke-width="3"/>
    <path d="M126 127Q132 117 158 117H182Q209 118 214 127V132H126Z" fill="#a65c2c" stroke="#eec269" stroke-width="2"/>
    <g class="meet-beam">
      <path d="M62 32L170 25L278 32L273 37L170 34L67 37Z" fill="#ffc96e" stroke="#7d4622" stroke-width="2"/>
      ${[68,272].map(x=>`<circle cx="${x}" cy="34" r="5" fill="#ffdb82"/>`).join('')}
      <path d="M166 25L170 2L174 25" fill="#fff3ae"/>
    </g>
    <circle cx="170" cy="32" r="10" fill="#ffc66d" stroke="#7f3c1f" stroke-width="3"/>
    <circle cx="170" cy="32" r="4" fill="#8d4626"/>
    ${pan(68,'<circle cy="29" r="7" stroke="#fff0af" fill="none" stroke-width="4"/><path d="M-22 33H22L34 62H-34Z" fill="#af7136" stroke="#fbd88b" stroke-width="2"/><text x="0" y="55" fill="#fffcd4" font-size="19" text-anchor="middle" font-weight="bold">500g</text>')}
    ${pan(272,'<g class="meet-load"></g>')}`);
}
