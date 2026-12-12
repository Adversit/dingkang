import { W, H, rect, circle, line, reducedMotion } from './core.mjs';

// The world is painted once on entry or season change. Dynamic characters and
// weather stay on the main canvas and use the simulation's own clock.
export function terrain(game, ctx, kind) {
  if (game.terrainKey !== kind) {
    game.terrainKey = kind;
    const layer = game.terrainCanvas ??= document.createElement('canvas');
    layer.width = W;
    layer.height = H;
    const c = layer.getContext('2d');
    if (typeof kind === 'number') garden(c,kind);
    else if (kind === 'snow') snow(c);
    else if (kind === 'sea' || kind === 'run') ocean(c,kind==='run');
    else if (kind === 'sunset') sunset(c);
    else if (kind === 'dusk' || kind === 'neon') city(c,kind==='neon');
    else if (kind === 'crystal' || kind === 'bottles' || kind === 'tiles' || kind === 'garage') cave(c,kind);
    else ruins(c,kind);
  }
  ctx.drawImage(game.terrainCanvas, 0, 0);
  if (reducedMotion()) return;
  if (kind === 'sea' || kind === 'run') {
    const drift = kind === 'run' ? 66 : 6;
    for (let i=0; i<76; i++) {
      const x=(i*137+game.time*8)%W, y=90+(i*71+game.time*drift)%520;
      rect(ctx,x,y,9+i%16,2,1,'#fffcd755');
    }
  } else if (kind === 'snow' || typeof kind === 'number') {
    const falling = ['#ffc0ce', '#fff8b0', '#ffd27a', '#f6fcff'][kind] || '#f6fcff';
    for (let i=0; i<38; i++) {
      const x = (i*157+41+Math.sin(game.time*.8+i)*33)%W;
      const y = (i*211+game.time*(12+i%19))%H;
      oval(ctx,x,y,2+i%3,2,falling+'af',i+game.time*.6);
    }
  }
}

function gradient(c,top,bottom) {
  const g=c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,top);
  g.addColorStop(1,bottom);
  c.fillStyle=g;
  c.fillRect(0,0,W,H);
}
function oval(c,x,y,rx,ry,color,angle=0) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
  c.fillStyle=color;
  c.fill();
}
function poly(c, fill, points) {
  c.fillStyle=fill;
  c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.fill();
}
function glow(c,x,y,r,color) {
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);
  light.addColorStop(1,color.slice(0,7)+'00');
  circle(c,x,y,r,light);
}
function fir(c,x,y,h,shadow,lit) {
  rect(c,x-h*.04,y-h*.3,h*.08,h*.3,2,shadow);
  for(let i=0;i<3;i++) {
    const w=h*(.29-.05*i), b=y-h*(.15+.2*i);
    poly(c,shadow,[x-w,b, x,b-h*.45,x+w,b]);
    poly(c,lit,[x-w,b-6,x,b-h*.45,x+w,b-6,x+w*.3,b-12,x,b-7,x-w*.3,b-13]);
  }
}
function bloom(c,x,y,size,color) {
  for(let n=0;n<5;n++) {
    const a=n*2*Math.PI/5;
    oval(c,x+Math.cos(a)*size,y+Math.sin(a)*size,size*.94,size*.69,color,a);
  }
  circle(c,x,y,size*.7,'#ffbb3d');
}

function garden(c,season) {
  const [ground, shade, canopy, leaf, petal] = [
    ['#80bd62','#6bae56','#256641','#439750','#ffbfd7'],
    ['#94c358','#7ab34c','#185747','#338a55','#ffec85'],
    ['#cfad63','#bf934e','#8b4b32','#ce6f32','#ffbf53'],
    ['#bedce5','#a1c9d8','#315967','#598089','#f7fbff'],
  ][season];
  gradient(c,canopy,leaf);
  // Hedges, flowering vines and a rustic fence crossing the far edge.
  for(let i=0;i<93;i++) {
    const x=(i*101)%966,y=i%2 ? 587+i%37 : 22+i%36;
    circle(c,x,y+9,18+i%24,canopy);
    circle(c,x,y,18+i%24,leaf);
    circle(c,x-6,y-8,9+i%11,'#ecf2962a');
    if (i%3===0) bloom(c,x+8,y-8,4+i%4,petal);
  }
  for (let x=0;x<W;x+=42) {
    rect(c,x,17,26,56,7,'#885137','#603e34');
    rect(c,x+1,12,24,55,6,season===3?'#e1ecdf':'#edb669');
    rect(c,x+5,18,3,35,1,'#fff2bd65');
  }
  rect(c,0,34,960,14,4,'#a56039','#744532');
  rect(c,0,31,960,11,3,'#dfa764');
  for(let i=0;i<23;i++) circle(c,12+i*42,36,3,'#995a3b');
  for(let i=0;i<66;i++) {
    const x=(i%2?897:2)+(i*29)%74, y=(i*113)%545+53;
    circle(c,x,y,17+i%16,canopy);
    oval(c,x-6,y-6,13,8,leaf,i);
    bloom(c,x+9,y-8,3+i%5,petal);
  }
  rect(c,76,72,810,516,26,'#1a3229aa');
  rect(c,77,65,807,513,26,'#ad6e43','#6e4934');
  rect(c,77,62,807,509,26,'#ddaf69','#fce19a');
  rect(c,91,76,778,498,18,'#406038','#8c562f');
  for(let row=0;row<5;row++)for(let col=0;col<8;col++) {
    const x=100+col*95, y=85+row*96;
    rect(c,x,y+3,94,96,7,season===3?'#7698a6':'#558744');
    rect(c,x,y,94,93,7,(row+col)%2?ground:shade);
    rect(c,x+3,y+1,88,3,2,'#fffadd44');
    // A fixed arrangement keeps the planted tiles still.
    for(let j=0;j<7;j++) {
      const a=x+13+(col*23+row*31+j*47)%68, b=y+12+(row*47+col*23+j*29)%65;
      oval(c,a,b,3,1.5,'#ffffff30',j);
      if(j%3===0) {
        oval(c,a+3,b,4,1.7,'#1547233f',.8);
        oval(c,a+8,b-2,5,1.6,'#1547233f',-.8);
      }
    }
    if((row*8+col)%6===0) bloom(c,x+19,y+74,3,'#fffbca88');
  }
  for(let i=0;i<14;i++) {
    const x=100+58*i;
    oval(c,x,589,18,8,leaf,.5);
    oval(c,x+26,592,18,8,ground,-.45);
    bloom(c,x+10,584,6,petal);
  }
  glow(c,273,53,455,'#fffb942e');
}

function snow(c) {
  gradient(c,'#6590b3','#d4edf2');
  for(let i=0;i<24;i++) {
    const x=(i*239)%960;
    oval(c,x,47+i%29,140,40,'#ddf2f7aa');
    oval(c,x,580+i%43,180,35,'#d3f1fb77');
    fir(c,x,30+(i*17)%60,55+i%6*13,'#356482','#d8f7ff');
  }
  for(const [x,y,size] of [[70,342,101],[61,400,115],[24,404,85],[299,594,95],[381,610,81],[749,99,85],[915,418,93],[923,607,70],[875,628,113]]) {
    oval(c,x,y-7,size*.44,11,'#41648755');
    fir(c,x,y,size,'#37627a','#f3fcff');
  }
  for(let i=0;i<115;i++) oval(c,(i*139)%960,(i*73)%620,2+i%9,2,'#ffffff47');
}

function ocean(c,running) {
  gradient(c,running?'#71cfde':'#286f92',running?'#12658e':'#269897');
  for(let i=0;i<52;i++) {
    const x=(i*179)%990,y=(i*173)%620;
    oval(c,x,y,38+i%5*18,9+i%7,'#a5e9dc17',-.18);
    oval(c,x+24,y,19+i%12,3,'#ffffff22');
  }
  for(const [x,y] of [[72,111],[825,591],[30,539],[913,105],[496,540]]) {
    oval(c,x,y+10,72,27,'#89f5df55');
    oval(c,x,y+5,54,21,'#fbecad');
    oval(c,x,y,41,18,'#80ba7b');
    fir(c,x-16,y,46,'#327c5f','#5bb281');
    fir(c,x+9,y+3,61,'#286f5a','#478e6c');
  }
  glow(c,99,40,274,'#fcfbb377');
  if(running) {
    for(let i=0;i<13;i++) {
      const x=i*82;
      oval(c,x,10,100,58,'#ffffffc9');
      oval(c,x+22,20,50,40,'#ffffff96');
    }
  }
}

function sunset(c) {
  gradient(c,'#ee8863','#f5c877');
  glow(c,250,143,280,'#ffeda8');
  circle(c,250,143,61,'#fff1c3');
  for(let i=0;i<18;i++) oval(c,(i*197)%950,50+(i*29)%170,60+i*4,3+i%5,'#fff6cd3d');
  for(let k=0;k<3;k++) {
    const base=216+k*105;
    const points=[0,H];
    for(let x=0;x<=980;x+=14)points.push(x,base-65*Math.cos(x/79+k*2)-25*Math.sin(x/39+k));
    poly(c,['#c17968','#91656a','#475065'][k],[...points,980,H]);
    for(let i=2;i<points.length;i+=2) {
      const x=points[i],y=points[i+1];
      fir(c,x,y+20,32+k*25+(i*7)%39,['#b2665b','#835966','#334659'][k],['#cd8263','#995d5d','#404b59'][k]);
    }
  }
  oval(c,475,617,284,80,'#e5ae6544');
  for(let i=0;i<9;i++)oval(c,442,547+8*i,89-i*5,2,'#ffffb735');
  for(let i=0;i<16;i++) {
    const x=i*35;
    const y=45+Math.cos(i*2)*23;
    line(c,[{x,y},{x:x+7,y:y+3},{x:x+17,y:y-2}],'#783e3e88',2);
  }
}

function city(c,neon) {
  gradient(c,neon?'#151631':'#583842',neon?'#5d3362':'#a55d44');
  const beam = neon ? '#bd89ff' : '#ffad61';
  glow(c,510,20,314,beam+'8b');
  for(let i=0;i<65;i++) {
    const x=(i*137)%960, y=(i*79)%192;
    circle(c,x,y,1+i%2,'#ffffe9aa');
  }
  for(let i=0;i<24;i++) {
    const x=i*42, h=18+(i*67)%96;
    rect(c,x,141-h,41,h,3,'#191d33ab');
    for(let j=1;j<h/15;j++) rect(c,x+8,140-h+j*13,19,4,1,beam+'66');
  }
  poly(c,'#1c1e3499',[0,141,960,141,960,493,0,493]);
  for(let i=0;i<13;i++) {
    const x=i*80;
    line(c,[{x:480+(x-480)*.37,y:142},{x:480+(x-480)*1.6,y:489}],beam+'38',2);
  }
  for(let i=0;i<13;i++) rect(c,0,143+i*i*2,W,1.8,1,beam+'47');
  for(let j=0;j<2;j++)for(let i=0;i<6;i++) {
    const x=j?913:0,y=133+57*i;
    rect(c,x,y,47,52,5,'#171e2c','#816a81');
    rect(c,x+9,y+6,29,35,3,'#3a3944');
    rect(c,x+10,y+37,28,5,1,beam);
    glow(c,x+22,y+38,38,beam+'66');
  }
}

function cave(c,kind) {
  const tint={crystal:'#5df0d2',bottles:'#44dcca',tiles:'#b699ff',garage:'#7faee7'}[kind];
  gradient(c,'#0c1a31','#112b38');
  glow(c,485,295,530,tint+'43');
  for(let s=0;s<2;s++) {
    c.save();
    if (s) {c.translate(W,0); c.scale(-1,1)}
    for(let i=0;i<5;i++) {
      const x=8+i*43;
      const h=100+(i*29)%102;
      if(kind==='garage') {
        rect(c,x,H-h,39,h,4,'#152430');
        for(let j=0;j<h/15;j++)rect(c,x+8,H-h+6+j*15,17,6,1,tint+'44');
      } else {
        poly(c,tint+'20',[x-50,H,x-30,H-h,x,H-h-50,x+16,H-h,x+38,H]);
        poly(c,tint+'16',[x-50,H,x-30,H-h,x,H-h-50,x+8,H]);
        poly(c,'#ffffff18',[x-30,H-h,x,H-h-50,x+16,H-h]);
      }
    }
    c.restore();
  }
  for(let i=0;i<106;i++)circle(c,i*139%W,i*179%H,1+i%2,tint+'47');
  for(let i=0;i<25;i++) {
    const x=(i*197)%960;
    glow(c,x,95+(i*213)%430,22,tint+'11');
  }
}

function ruins(c,kind) {
  const [top,bottom,light] = {
    moss:['#102933','#2c4e3b','#79d690'],
    forge:['#2d1824','#5c3734','#fc9d54'],
    moon:['#151831','#3c4068','#a1c7ff'],
    night:['#131431','#333055','#b393ff'],
  }[kind];
  gradient(c,top,bottom);
  glow(c,W/2,H/2,380,light+'37');
  for(let i=0;i<2;i++) {
    c.save();
    if(i){c.translate(W,H);c.rotate(Math.PI)}
    for(let j=0;j<26;j++) {
      const x=j*39;
      rect(c,x,-3,36,21+j%3*9,4,'#0c182a8a');
      rect(c,x,0,36,4,1,light+'66');
      if(j%4===0) {
        glow(c,x+17,38,54,light+'66');
        poly(c,light+'bc',[x+17,19,x+24,34,x+17,48,x+10,34]);
      }
    }
    for(let j=0;j<17;j++) {
      const y=j*40;
      rect(c,0,y,16+j%4*6,38,5,'#0b1b27aa');
      oval(c,17,y+16,13,5,light+'44',.64);
    }
    c.restore();
  }
  for(let i=0;i<16;i++) {
    const angle=i*Math.PI/8;
    const x=480+147*Math.cos(angle),y=310+147*Math.sin(angle);
    oval(c,x,y,11,3,light+'43',angle);
  }
  circle(c,480,310,131,'#ffffff03',light+'41');
  circle(c,480,310,116,'#ffffff01',light+'23');
  for(let i=0;i<95;i++) {
    const x=i*173%960,y=i*157%620;
    oval(c,x,y,4+i%5,2,light+'2c',i);
    if(i%8===0)circle(c,x-5,y-8,2,light+'66');
  }
}
