// Coordinates are in the local plane of the right wing. Mirror at the thorax.
type Point = [number, number];
export const fore = 'M 0 10 C 64 -123 175 -198 304 -244 Q 416 -282 469 -328 C 492 -275 448 -173 443 -137 Q 439 -99 414 -88 Q 416 -47 383 -37 Q 380 -6 346 5 Q 328 41 292 36 Q 238 74 143 51 Q 52 42 0 10 Z';
export const hind = 'M 0 10 Q 168 -19 339 5 Q 394 40 359 89 Q 366 118 330 132 Q 333 161 296 171 Q 284 205 253 198 Q 222 213 222 259 C 217 308 256 303 214 342 Q 192 326 200 294 Q 208 235 169 233 Q 135 257 114 221 Q 79 226 65 182 Q 15 151 0 10 Z';
const upper: Point[] = [[472,-326],[461,-224],[434,-134],[410,-86],[379,-39],[343,4],[296,35],[216,53],[138,50]];
const lower: Point[] = [[355,36],[355,87],[326,128],[291,166],[250,194],[213,263],[165,232],[114,219],[68,177],[29,116]];

export function seeded(seed: number) {
  return () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
}

export function paintWing(c: CanvasRenderingContext2D, back: boolean) {
  const random = seeded(back ? 71 : 35);
  const contour = new Path2D(back ? hind : fore);
  const gold = '#ffcb70', ice = '#86f8ff';
  const ribs = back ? lower : upper;
  const colors = back
    ? ['#fff3a3','#f58524','#bd401e','#491244','#110c32','#422266']
    : ['#ffdc8a','#993eac','#3031b1','#017dd9','#07114a','#29104e'];
  const light = (x:number,y:number,r:number,color:string) => {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r);
  };
  function oval(x:number,y:number,a:number,b:number,angle:number,color:string) {
    c.fillStyle=color;
    c.beginPath(); c.ellipse(x,y,a,b,angle,0,2*Math.PI); c.fill();
  }
  const curve = (x:number,y:number,bow:number,width:number,color:string) => {
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath(); c.moveTo(0,10);
    c.bezierCurveTo(x*.42,y*.09+bow,x*.64,y*.84+bow*.4,x,y);
    c.stroke();
  };
  c.save();
  c.shadowBlur=32;
  c.shadowColor=back?'#ff7844':'#3285ff';
  c.fillStyle='#13124b66';
  c.fill(contour);
  c.shadowBlur=0;
  c.clip(contour);
  const base=c.createRadialGradient(12,4,8,20,0,back?359:535);
  colors.forEach((col,i)=>base.addColorStop(i/5,col));
  c.globalAlpha=.93;c.fillStyle=base;c.fill(contour);c.globalAlpha=1;
  light(120,back?85:-70,180,back?'#ff9307aa':'#1864ffaa');
  light(247,back?97:-73,137,back?'#f639648c':'#17d4fff0');
  light(301,back?120:-183,100,back?'#7433e68a':'#6431ffda');
  // Each open cell has its own flow of iridescent scales, lit from the root.
  for(let j=1;j<ribs.length;j++){
    const [x,y]=ribs[j-1],[u,v]=ribs[j];
    const bow=back ? 38-j*3 : -84+j*15;
    for(let i=0;i<62;i++){
      const f=i/62;
      const len=.53+.47*random();
      const col=back ? (i%4?'#ffda76':'#ff74ef') : (j<3?'#bea0ff':ice);
      curve((x+(u-x)*f)*len,(y+(v-y)*f)*len,bow+f*(back?-3:15)+random()*16,
        .3+random()*1.2,col+(i%4===0?'56':'26'));
    }
  }
  for(let i=0;i<13300;i++){
    const x=484*random(), y=back?345*random():70-402*random();
    const t=Math.atan2(y-4,x);
    const size=random()**4;
    const color=back?(i%3?'#ffcf66':'#ff987e'):(i%3?'#89efff':'#ce9bff');
    oval(x,y,.5+size*2.6,.24+size*.53,t,i%5===0?'#07062d80':color+(size>.91?'b0':'45'));
  }
  // Scalloped dark enamel border with alternating pools of fire and blue.
  c.lineJoin='round';
  for(const [width,col] of [[92,'#10092590'],[59,'#020824c9'],[46,back?'#ca7be2':'#e79845'],[43,'#0d092e']] as const){
    c.lineWidth=width;c.strokeStyle=col;c.stroke(contour);
  }
  for(let i=0;i<ribs.length;i++){
    const [x,y]=ribs[i], bow=back?38-i*3:-84+i*15;
    curve(x,y,bow,8,'#08052a8c');
    curve(x,y,bow,3,'#10082a');
    curve(x,y,bow-1.8,1.6,i%3===0?gold:ice);
    curve(x,y,bow+1.2,.8,'#f3c394');
    if(!i) continue;
    const [px,py]=ribs[i-1];
    const a=(x+px)/2,b=(y+py)/2, angle=Math.atan2(b,a);
    const col=back?ice:gold;
    oval(a*.93,b*.93,9,5,angle,col);
    oval(a*.86,b*.86,5,3,angle,'#ffedde');
    light(a*.93,b*.93,22,col+'77');
  }
  function jewel(x:number,y:number,r:number,angle:number,cool:boolean){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(1.44,.91);
    light(0,0,r*1.6,cool?'#61dfffad':'#ffb139ad');
    const bands=cool?['#130d54','#ff9c3e','#fce198','#171150','#51f6ff','#1978ef','#0c1852','#010425']:
      ['#130d54','#61b6fa','#76fdff','#120c49','#ffcd56','#f7741c','#501445','#090421'];
    [1,.93,.875,.82,.71,.62,.51,.42].forEach((s,i)=>oval(r*(1-s)*.23,0,r*s,r*s,0,bands[i]));
    for(let j=0;j<130;j++){
      const t=random()*Math.PI*2, d=(.43+random()*.33)*r;
      oval(Math.cos(t)*d,Math.sin(t)*d,random()*r*.14,.5,t,'#fff6cc99');
    }
    oval(r*.1,-r*.15,r*.135,r*.078,-.5,'#ffffec');
    light(-r*.41,r*.29,r*.52,cool?'#00ceffb8':'#ff7832bd');
    c.restore();
  }
  if(back){
    jewel(205,143,43,.68,true);
    jewel(116,180,17,1.18,false);
    light(213,307,39,'#ff8636db');
    oval(211,310,5,17,.11,'#ffc960');
    oval(211,308,2,10,.11,'#fffed6');
    jewel(291,96,18,.33,false);
  }else{
    jewel(332,-152,43,-.72,false);
    jewel(401,-224,15,-.88,true);
    jewel(278,-10,20,-.26,true);
  }
  for(let i=0;i<460;i++){
    const x=random()*470,y=back?random()*300:60-random()*390;
    const r=.3+random()**4*1.7;
    if(r>1.3)light(x,y,10,back?'#ffba35ba':'#7bdaffb2');
    oval(x,y,r,r,0,'#fff6d0');
  }
  c.restore();
  for(const [width,color] of [[8,'#ffd87a44'],[3,back?'#efab54':ice],[1,'#fff9d4']] as const){
    c.lineWidth=width;c.strokeStyle=color;c.stroke(contour);
  }
}
