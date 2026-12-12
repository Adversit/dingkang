// Paint the cold dust at low resolution, then resolve the stars at texture resolution.
export function paintNebula(c: CanvasRenderingContext2D): void {
  let seed = 58227;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const grid = Float32Array.from({length:65536}, () => random()*2-1);
  function noise(x:number, y:number) {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x-i, v = y-j;
    u *= u*(3-2*u);
    v *= v*(3-2*v);
    const left = i&255, right = (i+1)&255;
    const top = (j&255)<<8, bottom = ((j+1)&255)<<8;
    return (1-v)*((1-u)*grid[top+left]+u*grid[top+right])
      + v*((1-u)*grid[bottom+left]+u*grid[bottom+right]);
  }
  const size = Math.min(512,c.canvas.width,c.canvas.height);
  const image = c.createImageData(size,size);
  const pixels = image.data;
  let offset = 0;
  for (let j = 0; j < size; j++) {
    const y = (j+.5)*4/size-2;
    for (let i = 0; i < size; i++) {
      const x = (i+.5)*4/size-2;
      const across = y + x*.57;
      const along = x - y*.57;
      // Warp the gas sheets before adding progressively finer turbulent folds.
      const bend = noise(along*2+14,across*2+2)*.26 + noise(x*5,y*5+9)*.08;
      const lane = across+bend;
      let a = along*2.7 + noise(x*3,y*3+7), b = lane*5.2+10;
      let cloud = 0, amplitude = .51;
      for (let octave = 0; octave < 6; octave++) {
        cloud += noise(a,b)*amplitude;
        amplitude *= .58;
        const next = 1.69*a - 1.18*b;
        b = 1.18*a + 1.69*b;
        a = next;
      }
      const distance = x*x + y*y;
      const backlight = 1-.92*Math.exp(-2.7*distance);
      const veil = Math.exp(-lane*lane*3.7);
      const ridge = lane+.24*cloud;
      const filament = Math.exp(-ridge*ridge*86);
      const density = Math.max(0,.52+cloud);
      const mist = backlight * (.12+veil*.78+filament*.46) * density*density;
      const haze = backlight * (.3+veil*.7) * (.74+.46*cloud);
      const cyan = .5+.5*noise(x*1.7+11,y*1.7);
      const copper = Math.exp(-13*((x+.83)**2+(y-.41)**2));
      pixels[offset++] = 3 + haze*12 + mist*(74-64*cyan+135*copper);
      pixels[offset++] = 5 + haze*15 + mist*(24+66*cyan+26*copper);
      pixels[offset++] = 17 + haze*40 + mist*(132+18*cyan-81*copper);
      pixels[offset++] = 255;
    }
  }
  c.save();
  c.putImageData(image,0,0);
  c.imageSmoothingEnabled = true;
  c.drawImage(c.canvas,0,0,size,size,-1200,-1200,2400,2400);
  c.globalCompositeOperation = 'lighter';

  function halo(x:number,y:number,r:number,rgb:string,alpha:number) {
    const gradient = c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,`rgba(${rgb},${alpha})`);
    gradient.addColorStop(.22,`rgba(${rgb},${alpha*.38})`);
    gradient.addColorStop(1,`rgba(${rgb},0)`);
    c.fillStyle = gradient;
    c.fillRect(x-r,y-r,r*2,r*2);
  }
  halo(510,-305,335,'48,118,254',.32);
  halo(-545,211,226,'255,119,48',.26);
  halo(-302,-508,410,'114,47,226',.19);
  halo(223,583,445,'55,93,245',.22);
  const hues = ['148,184,255','118,211,255','226,219,255','255,175,99'];
  for (let i=0; i<8200; i++) {
    const x = random()*2400-1200, y = random()*2400-1200;
    const glow = random()**6;
    const r = .55+glow*1.55;
    const rgb = hues[Math.floor(random()*hues.length)];
    c.fillStyle = 'rgb('+rgb+')';
    c.globalAlpha = .17+glow*.65;
    c.fillRect(x-r/2,y-r/2,r,r);
    if (glow > .88) halo(x,y,r*4,rgb,.28);
  }
  c.globalAlpha = 1;
  for (const [x,y,r,tint] of [
    [-545,211,2.3,3],[510,-305,2.1,1],[-607,-135,1.5,2],[368,323,1.4,3],
    [-268,-356,1.7,1],[92,-534,2.2,3],[398,-753,1.6,2],[-194,593,2.1,1],
    [338,786,1.5,3],[-832,351,2,2],[874,-247,2,1],
  ]) {
    halo(x,y,r*21,hues[tint],.39);
    halo(x,y,r*6,hues[tint],.78);
    c.fillStyle = '#fff5d9';
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
    c.save();
    c.translate(x,y);
    c.rotate(.18);
    c.fillStyle = 'rgba('+hues[tint]+',.68)';
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.moveTo(-1,0);
      c.lineTo(0,k%2 ? r*6:r*11);
      c.lineTo(1,0);
      c.fill();
      c.rotate(Math.PI/2);
    }
    c.restore();
  }
  c.restore();
}
