/** Transparent, dorsal portrait. The scene supplies a centred, y-down transform. */
export function paintBody(c: CanvasRenderingContext2D): void {
  type Ink = string | CanvasGradient;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const fill = (ink: Ink) => { c.fillStyle = ink; c.fill(); };
  const stroke = (ink: Ink, width: number) => {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
  };
  const oval = (x: number, y: number, w: number, h: number, ink: Ink, angle = 0) => {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, 2 * Math.PI);
    fill(ink);
  };
  const halo = (x: number, y: number, r: number, rgb: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb + 'bd');
    g.addColorStop(0.32, rgb + '49');
    g.addColorStop(1, rgb + '00');
    oval(x, y, r, r, g);
  };
  const metal = (w: number, colors: string[]) => {
    const g = c.createLinearGradient(-w, 0, w, 0);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  const gold = ['#ffede1', '#be693c', '#ffc464', '#fffccb', '#ffbd52', '#944332', '#ffe499'];
  const blue = ['#b7faff', '#226ec7', '#0a215b', '#5680d1', '#153e96', '#110e38', '#56c9ff'];
  const rim = metal(21, gold);

  // Two hairline filaments unwind from each antenna into a luminous club.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const silk = c.createLinearGradient(0, -90, 0, -239);
    silk.addColorStop(0, '#ffbe60');
    silk.addColorStop(0.47, '#fff0ba');
    silk.addColorStop(0.83, '#91ddff');
    silk.addColorStop(1, '#fffddd');
    c.beginPath();
    c.moveTo(7, -87);
    c.bezierCurveTo(26, -167, 112, -156, 105, -237);
    stroke('#3536a04c', 10);
    stroke('#66ddff45', 5);
    stroke(silk, 2);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(7, -87);
      c.bezierCurveTo(48 - i * 21, -176, 86 + i * 25, -146, 105, -237);
      stroke(i === 1 ? '#ffdb9bdf' : '#9bbcff91', 0.75);
    }
    halo(105, -236, 25, '#57dfff');
    oval(105, -234, 3.3, 10, '#ffcf70');
    oval(105, -237, 1.9, 6, '#fffde2');
    oval(105, -236, 9, 0.7, '#fffaddbd');
    for (let i = 0; i < 16; i++) {
      const t = (i + 1) / 17, u = 1 - t;
      const x = 7*u*u*u + 78*u*u*t + 336*u*t*t + 105*t*t*t;
      const y = -87*u*u*u - 501*u*u*t - 468*u*t*t - 237*t*t*t;
      oval(x + 4 * Math.sin(35 * t), y, 1, 1, '#fffbce');
    }
    // The lower threads curl back along the segmented abdomen.
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(16, -12);
      c.bezierCurveTo(36 + 3 * i, 45, 1 + 2 * i, 102, 0, 170 + 5 * i);
      stroke(i % 2 ? '#ffe2906e' : '#84ddff85', 0.9);
    }
    c.restore();
  }

  halo(0, -31, 77, '#48bfff');
  halo(0, 158, 22, '#86deff');
  c.beginPath();
  c.moveTo(-8, 122);
  c.quadraticCurveTo(-6, 154, 0, 168);
  c.quadraticCurveTo(6, 154, 8, 122);
  fill(metal(7, gold));

  // Overlapping plates cast a shadow over the next gold suture.
  for (let i = 7; i >= 0; i--) {
    const y = 5 + 18 * i, w = 15 + 2 * Math.sin(i * 0.65) - i * 0.86;
    c.beginPath();
    c.moveTo(-w, y);
    c.bezierCurveTo(-w, y + 27, w, y + 27, w, y);
    c.quadraticCurveTo(0, y - 17, -w, y);
    fill(metal(w, blue));
    stroke(metal(w, gold), 1.4);
    c.beginPath();
    c.moveTo(-w + 1, y);
    c.quadraticCurveTo(0, y + 16, w - 1, y);
    stroke('#0d103fba', 5);
    stroke(metal(w, gold), 1.6);
    oval(0, y + 11, w * 0.17, 3.3, '#fff3b8');
    oval(-w * 0.72, y + 9, 0.95, 3.4, '#d1faff', -0.32);
  }

  oval(0, -79, 15, 17, metal(15, blue));
  stroke(rim, 1.6);
  oval(0, -84, 4, 9, metal(4, gold));
  for (const side of [-1, 1]) {
    oval(12 * side, -81, 5.3, 9, '#0c1743', -side * 0.16);
    stroke('#ffc769', 1.1);
    oval(13 * side, -84, 2.4, 4, '#98faff');
  }

  oval(0, -32, 21, 43, metal(21, blue));
  stroke(rim, 2.4);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.beginPath();
    c.moveTo(0, -69);
    c.bezierCurveTo(27, -65, 30, -33, 3, 6);
    c.bezierCurveTo(15, -41, 9, -54, 0, -69);
    fill(metal(22, gold));
    stroke('#fff0ad', 1.1);
    for (let j = 0; j < 5; j++) {
      c.beginPath();
      c.moveTo(3, -63 + j * 3);
      c.bezierCurveTo(21 + j, -49, 17 - j, -33, 4, -1);
      stroke(j % 2 ? '#fff8c7' : '#8c3e39', 0.8);
    }
    c.restore();
  }

  // Cabochon with a cool transmitted edge and a warm reflected point.
  const stone = c.createRadialGradient(-3, -45, 1, 0, -33, 23);
  stone.addColorStop(0, '#efffff');
  stone.addColorStop(0.2, '#69edff');
  stone.addColorStop(0.59, '#1650c4');
  stone.addColorStop(0.82, '#150d4e');
  stone.addColorStop(1, '#63fcff');
  oval(0, -34, 10, 24, stone);
  stroke(metal(10, gold), 2.2);
  oval(-3, -45, 2, 5, '#ffffffdc', 0.25);
  halo(0, -16, 10, '#ffbc51');
  oval(0, -16, 1.8, 2.5, '#fff3c5');
  c.restore();
}
