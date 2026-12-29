// Coordinates on the unfolded plate are 900 × 1320, with trim on every side.
export const tau=2*Math.PI;

export function randomStream(seed) {
  let v=seed;
  return ()=>((v=Math.imul(1664525,v)+1013904223>>>0)/4294967296);
}

export function fill(c,d,paint) {
  c.fillStyle=paint;
  c.fill(typeof d==='string' ? new Path2D(d) : d);
}

export function stroke(c,d,paint,width=1) {
  c.strokeStyle=paint;
  c.lineWidth=width;
  c.stroke(typeof d==='string' ? new Path2D(d) : d);
}

export function dot(c,x,y,r,paint,ry=r) {
  c.fillStyle=paint;
  c.beginPath();
  c.ellipse(x,y,r,ry,0,0,tau);
  c.fill();
}

export function box(c,x,y,w,h,paint) {
  c.fillStyle=paint;
  c.fillRect(x,y,w,h);
}

export function wash(c,y1,y2,...stops) {
  const g=c.createLinearGradient(0,y1,0,y2);
  for (const [i,color] of stops.entries()) g.addColorStop(i/(stops.length-1),color);
  return g;
}

export function halo(c,x,y,r,from,to) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,from);
  g.addColorStop(1,to);
  return g;
}

export function spark(c,x,y,size,color) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  fill(c,'M0 -1.5Q.08 -.06 1 0Q.08 .05 0 1.5Q-.08 .05 -1 0Q-.08 -.06 0 -1.5',color);
  c.restore();
}

export function stars(c,seed,low,num) {
  const random=randomStream(seed);
  for (let i=0;i<num;i++) {
    const x=random()*1000-50, y=random()*(low+100)-100;
    const radius=.4+random()**5*1.65;
    const tint=i%2?'#fff2c7ae':'#d2fdffca';
    if (i%41===0) {
      dot(c,x,y,26,halo(c,x,y,26,'#d5faff55','#bcf9ff00'));
      spark(c,x,y,radius*5,tint);
    }
    dot(c,x,y,radius,tint);
  }
}

export function mountain(c,seed,horizon,hue,variance,leaves=false) {
  const random=randomStream(seed);
  let y=horizon;
  const path=new Path2D();
  path.moveTo(-80,1470);
  let slope=0;
  for(let i=-80;i<=980;i+=3) {
    if (i%42===1 || i===-80) slope=(random()-.5)*.95;
    const aim=horizon+Math.cos(i*.013+seed)*variance*.38+Math.sin(i*.022+seed*7)*variance*.15;
    y+=(aim-y)*.085+3*slope+(random()-.48)*2;
    path.lineTo(i,y);
    if (leaves) {
      const r=1+random()*4;
      dot(c,i,y,r,hue);
    }
  }
  path.lineTo(980,1470);
  fill(c,path,hue);
}

export function swifts(c,clock,x,y,color) {
  for(let i=0;i<7;i++) {
    const f=clock*.4+i;
    const h=5+8*Math.sin(i*10+clock*4);
    c.save();
    c.translate(x-19*i+58*Math.sin(clock*.09)+8*Math.sin(f),y+(i%3)*15-i*6+13*Math.cos(f));
    c.rotate(-.27+.21*Math.sin(f));
    c.scale(.96-i*.06,.96-i*.06);
    fill(c,'M-19 '+(-h)+' Q-7 -4 0 0 Q7 -8 19 '+(-h-4)+' Q6 -3 0 5Q-10 -4 -19 '+(-h),color);
    c.restore();
  }
}

// Fine pigment noise is generated once per plate. It stays fixed as the light moves.
export function grain(c,seed) {
  const random=randomStream(seed);
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const g=tile.getContext('2d');
  const image=g.createImageData(256,256);
  for (let i=0;i<image.data.length;i+=4) {
    const shade=random()>.5?255:0;
    image.data[i]=image.data[i+1]=image.data[i+2]=shade;
    image.data[i+3]=random()*18;
  }
  g.putImageData(image,0,0);
  box(c,-80,-145,1060,1540,c.createPattern(tile,'repeat'));
}

export function plate(artist,ratio=1,bounds=[-60,-130,1020,1510]) {
  const [x,y,w,h]=bounds;
  const tile=document.createElement('canvas');
  tile.width=Math.ceil(w*ratio);
  tile.height=Math.ceil(h*ratio);
  const ink=tile.getContext('2d');
  ink.scale(ratio,ratio);
  ink.translate(-x,-y);
  ink.lineJoin='round';
  ink.lineCap='round';
  artist(ink);
  return (c,dx=0,dy=0)=>c.drawImage(tile,x+dx,y+dy,w,h);
}
