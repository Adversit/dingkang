import type {IslandView} from './types';

const accents=['#69b758','#fc9a41','#24a8ca','#aa8ee4'];
const tau=Math.PI*2;

// Portraits keep their source detail. The landscape beneath them is drawn in
// logical board units, so the postcard can paint straight at print resolution.
export function drawIsland(c:CanvasRenderingContext2D, view:IslandView,songPosition=-1) {
  const {home,portrait,time:t,visitTime,snapshot}=view;
  const selected=snapshot?-1:home.visiting;
  const beat=Math.floor(songPosition);
  const chime=beat<0?0:1-(songPosition-beat);
  const duet=home.turns[beat]?.companion ? home.turns[beat] : home.turns.find(turn=>turn.companion);
  const pulse=visitTime<1.4?Math.sin(Math.PI*visitTime/1.4):0;
  const [leaves,stones,shells,pears]=home.residents.map(r=>r.count);
  const loops=home.turns.filter(turn=>turn.loop).length;
  const sky=home.turns[home.turns.length-1].kind;
  const colors=[
    ['#69c8da','#fff3b9'],['#ed8565','#ffedac'],['#5bb2e8','#fbe0bd'],['#a394e4','#ffdfca'],
  ][sky];

  function grad(y:number,end:number,...stops:string[]) {
    const g=c.createLinearGradient(0,y,0,end);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }
  function oval(x:number,y:number,w:number,h:number,fill:string|CanvasGradient,angle=0) {
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fill();
  }
  function box(x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient) {
    c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function path(d:string,fill:string|CanvasGradient) {
    c.fillStyle=fill;c.fill(new Path2D(d));
  }
  function line(d:string,color:string,w:number) {
    c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d));
  }
  function star(x:number,y:number,size:number,color='#fffce0') {
    c.save();c.translate(x,y);c.scale(size,size);
    path('M0 -1 Q.12 -.12 .8 0 Q.12 .12 0 1 Q-.12 .12 -.8 0 Q-.12 -.12 0 -1',color);
    c.restore();
  }
  function halo(x:number,y:number,r:number,color:string) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    oval(x,y,r,r,g);
  }
  function cloud(x:number,y:number,s:number) {
    c.save();c.translate(x,y);c.scale(s,s);
    path('M-54 0 Q-50 -9 -36 -8 Q-33 -22 -15 -20 C-7 -44 31 -35 32 -14 Q47 -15 50 -6 Q67 -5 68 0Z',
      grad(-35,0,'#fffbee','#ffebc1a8'));
    c.restore();
  }
  function light(x:number,y:number,on:boolean) {
    box(x-1.6,y,3.2,15,1.5,'#72402b');
    box(x-5,y-5,10,11,3,'#963d20');
    box(x-3.5,y-4,7,9,2,on?'#ffe980':'#c38954');
    box(x-6,y-7,12,3,1,'#753427');
    if(on)halo(x,y,16,'#ffdd54a8');
  }
  function canopy(x:number,y:number,s:number,frost=false) {
    c.save();c.translate(x,y);c.scale(s,s);
    const palette=frost?['#7167a9','#b999e8','#f4c7fe','#fff4ff']:['#1f7660','#499952','#93cb51','#e0ec79'];
    for(let i=0;i<8;i++) {
      const dx=Math.sin(2.4*i)*20,dy=-i*3+6*Math.cos(i*3.2);
      oval(dx,dy+3,15,12,palette[0]);
      oval(dx,dy,16,13,palette[1]);
      oval(dx-2,dy-4,14,10,palette[2]);
      oval(dx-5,dy-9,6,3,palette[3],-.3);
    }
    c.restore();
  }
  function fruit(x:number,y:number,s:number) {
    c.save();c.translate(x,y);c.scale(s,s);
    oval(0,0,5,5.5,'#b23844');oval(0,-1,4.4,4.8,'#ff7650');
    oval(-1.5,-3,1.7,1.2,'#ffebae',-.3);oval(2.5,-6,4,1.8,'#276c57',-.44);
    c.restore();
  }
  c.save();
  c.lineCap=c.lineJoin='round';
  c.textAlign='center';
  box(0,0,360,420,0,grad(0,110,...colors));
  oval(287,68,34,34,'#fff1b355');
  oval(287,68,23,23,'#ffface');
  halo(287,68,48,'#fff6ca96');
  cloud(17+6*Math.sin(t*.17),69,.8);
  cloud(329+4*Math.cos(t*.23),79,.84);
  cloud(223+6*Math.sin(t*.28),68,.36);
  if(duet?.companion) {
    const left=accents[duet.kind],right=accents[duet.companion.kind];
    // The first duet colours the print. During playback each duet lights its own arch.
    const arc='M57 118 Q180 7 303 118';
    line(arc,'#ffffdaa0',14);
    line('M57 116 Q180 5 303 116',left,3.5);
    line('M57 121 Q180 10 303 121',right,3.5);
    line(arc,'#fff8bd',2);
    for(let i=0;i<12;i++) {
      const u=((t*.07+i/12)%1)*.9+.05;
      const x=57+246*u,y=118-222*u*(1-u);
      star(x,y,2.7+1.3*Math.cos(i+t*3));
    }
    for(const side of [-1,1]){
      const x=180+side*35,y=67+side*Math.sin(t*2)*3;
      halo(x,y,19,'#fffbca');
      star(x,y,12,side===-1?left:right);
      star(x,y,7);
    }
  }
  path('M0 100 L0 71 Q12 43 29 65 L52 90 Q62 69 77 76 Q91 82 104 99 L150 111 L0 119Z','#6aa4a5');
  path('M254 114 Q269 82 287 87 Q305 62 319 80 Q339 47 360 57 V122Z','#679caa');
  path('M0 122 V85 Q25 67 47 92 Q66 77 87 101 L133 116 L246 109 Q276 83 313 99 Q348 72 360 82 V127Z','#448c81');
  box(0,104,360,316,0,grad(104,420,'#85e1dc','#39bfbd','#0b7992','#105178'));
  for(let i=0;i<87;i++) {
    const y=107+(i*47)%304;
    const x=(i*73+3+t*2)%386-13;
    oval(x,y,2+(i%5)*2,.7,i%3?'#ddfff477':'#fffcd6aa');
  }
  // Warm timber windows overlook the stream and its two uneven beaches.
  const shore='M17 175 C4 144 38 110 86 119 Q134 70 204 109 C273 84 345 119 335 176 Q363 211 333 243 C359 289 314 325 264 329 Q204 362 172 328 C100 361 9 319 24 278 Q-3 252 24 215 Q7 197 17 175Z';
  const ledge=new Path2D(shore);
  c.save();c.translate(179,224);c.scale(1.046+Math.sin(t*1.45)*.008,1.053);c.translate(-179,-213);
  c.fillStyle='#c6fff4a1';c.fill(ledge);c.restore();
  for(const [dy,col] of [[14,'#175d6e'],[10,'#b06f41'],[6,'#de9850'],[0,'#ffe29f']] as const) {
    c.save();c.translate(0,dy);c.fillStyle=col;c.fill(ledge);c.restore();
  }
  c.save();c.translate(180,215);c.scale(.955,.916);c.translate(-180,-225);
  c.fillStyle=grad(100,323,'#529d52','#95d763','#b7df69','#6ab963');c.fill(ledge);c.restore();
  // Low slopes, a shared river, and a boardwalk connect all four homes.
  path('M26 177 C34 140 79 114 114 124 Q149 89 203 117 Q229 92 284 120 Q330 144 330 179 Q303 218 269 213 Q181 197 126 213 Q41 214 26 177',
    grad(102,215,'#357865','#8bc45a','#689f43'));
  path('M27 167 C36 120 103 135 125 117 Q168 95 197 117 Q225 102 278 116 Q326 120 330 166 C320 201 275 196 218 188 Q181 172 127 202 Q52 207 27 167',
    grad(118,202,'#80b94a','#d5e978'));
  line('M76 169 C162 165 96 213 151 217 L221 212 Q265 202 273 167','#edc37d',16);
  line('M76 166 C162 162 96 210 151 214 L221 209 Q265 199 273 164','#ffdf93',11);
  line('M107 260 Q104 226 150 215 M243 255 Q248 237 222 211','#ffdb8d',13);
  const river='M158 129 C116 187 196 174 155 227 Q131 258 159 282 Q171 295 145 310 L137 339 Q164 347 181 340 Q217 327 195 283 Q179 257 206 225 Q224 193 184 169 Q168 153 188 129Z';
  c.strokeStyle='#fbe69f';c.lineWidth=9;c.stroke(new Path2D(river));
  path(river,grad(110,343,'#388a9c','#55d7d0','#1191a4','#66dedf'));
  for(let i=0;i<12;i++) {
    const y=(i*17+t*7)%167+160;
    const x=171+Math.sin(y*.074)*7+5*Math.cos(i);
    oval(x,y,3+i%5,1.15,'#bdfff0b6');
  }
  for(let i=0;i<6;i++)oval(155+i*8,131,10,6,'#54916d');
  path('M156 125 Q173 130 186 125 L180 151 Q167 146 151 155Z',grad(126,155,'#318aa3','#9cf6e4'));
  for(let i=0;i<5;i++) {
    oval(153+i*6,151+Math.sin(t*2+i)*2,5,2,'#d6fff3');
    oval(148+i*12,341+Math.sin(t*2+i)*1.5,9,3,'#e0ffed');
  }
  for(let i=0;i<10;i++) {
    const x=137+i*8;
    const y=209-5*Math.sin(i/9*Math.PI);
    box(x,y,8,21,2,'#784a37');box(x,y-3,7.5,21,2,i%2?'#ce8849':'#e8a65d');
    box(x+.7,y-1.5,6,1.5,.5,'#ffdc93');
  }
  for(const x of [139,214])for(const y of [202,222])light(x,y,stones>0);
  for(let i=0;i<38;i++) {
    const x=38+i*31%280,y=187+i*19%118;
    if(Math.abs(x-180)<44)continue;
    oval(x,y,1.3,3,'#459158',-.53);oval(x+3,y+1,1.7,3,'#74a849',.73);
    if(i%3)oval(x+1.5,y-2,2.2,2,'#fff4ad');
  }
  for(const [x,y,s] of [[45,142,.57],[134,129,.55],[213,128,.48],[315,139,.51],[52,220,.53],[302,213,.62],[60,287,.45],[297,291,.47]])canopy(x,y,s);

  // The tree house grows new leaves. More rescues fill its hanging garland.
  if(leaves) {
    box(83,98,20,69,8,'#8a5637');
    box(85,96,7,68,3,'#c78345');
    oval(92,122,36,12,'#775137');
    box(63,83,56,41,9,grad(83,124,'#9e5331','#f8b654'));
    for(const x of [77,103]) {
      oval(x,109,10,11,'#7b432c');
      oval(x,108,7.5,8,'#fff1a5');
      box(x-1,100,2,16,0,'#b36135');
    }
    canopy(92,87,1.13);
    for(let i=0;i<Math.min(11,Math.ceil(leaves/2));i++){
      const x=55+i*7,y=85+7*Math.sin(i*.95);
      oval(x,y,2.5,5.2,i%2?'#fbda68':'#d5ff96',.36*Math.sin(i+t*1.3));
    }
  } else canopy(91,114,.95);

  // A stone kiln lights the crossing. Its smoke drifts into the sunset.
  if(stones) {
    for(let i=0;i<3;i++) {
      const a=(i/3+t*.29)%1;
      oval(282+14*a,86-26*a,3+8*a,3+5*a,'rgba(255,249,215,'+(1-a)*.75+')');
    }
    box(274,83,17,28,2,'#b86143');box(271,82,23,7,2,'#844638');
    box(238,106,62,39,8,grad(106,145,'#b95130','#ffc269'));
    path('M226 111 Q246 105 250 87 Q266 81 279 89 Q286 105 312 110 Q303 120 292 116 Q284 121 273 116 Q255 121 249 116 Q232 120 226 111','#8e4535');
    path('M225 108 Q245 102 250 85 Q265 79 280 86 Q285 100 312 106 Q304 115 293 111 Q281 116 270 111 Q255 116 244 111 Q232 114 225 108',grad(81,113,'#ffcd65','#e85d38'));
    box(251,119,28,25,12,'#783b2e');box(255,122,20,20,10,'#ffbe42');
    halo(265,131,29+3*Math.sin(t*3),'#ffd451e6');
    for(let i=0;i<Math.min(7,Math.ceil(stones/2));i++)light(224+i*14,123+4*Math.sin(i),true);
  } else canopy(269,135,.95);

  // A waterwheel turns by the otter's jetty.
  if(shells) {
    for(let i=0;i<7;i++) {
      const x=36+i*12,y=291+Math.sin(i*.5)*6;
      box(x,y,12,30,2,'#925a38');box(x,y-3,11,30,2,i%2?'#d98345':'#f3ae54');
    }
    const x=62,y=239;
    c.save();c.translate(x,y);c.rotate(t*.36+pulse*(selected===2?1:0));
    for(let i=0;i<8;i++) {
      c.rotate(tau/8);box(-2,0,4,27,1,'#784329');box(-8,21,16,7,2,'#c68347');
    }
    c.strokeStyle='#8c5136';c.lineWidth=4;c.beginPath();c.arc(0,0,19,0,tau);c.stroke();
    oval(0,0,7,7,'#553931');oval(0,0,4,4,'#ffa84b');
    c.restore();
    for(let i=0;i<Math.min(shells,10);i++) {
      const dx=34+i*8,dy=323+Math.sin(t*1.8+i*.9)*3;
      oval(dx,dy,2.6,3,'#f1fffc');oval(dx+.6,dy+.6,1.5,1.8,'#85e4e9');
    }
  }
  if(pears) {
    line('M268 272 Q261 239 277 218 M270 256 L249 236','#965049',9);
    canopy(280,225,1.11,true);canopy(248,231,.66,true);
    for(let i=0;i<Math.min(9,Math.ceil(pears/2));i++)
      fruit(232+i*9,227+Math.sin(i*1.5)*10,.85);
  } else canopy(265,235,.56);

  if(home.garden) {
    const places=[[129,205],[155,223],[186,224],[208,234],[163,278],[194,267],[189,182]];
    for(const [i,bud] of home.garden.buds.entries()){
      const [x,y]=places[i];
      const bloom=!bud.layers;
      const angle=.1*Math.sin(2.1*t+i*1.6);
      oval(x,y+9,11,4,'#18564652');
      c.save();c.translate(x,y+9);c.rotate(angle);
      box(-1,-15,2.5,15,1,'#1e6d45');
      oval(-4,-4,6,2.4,'#498e4e',.58);oval(4,-6,6,2.6,'#94c748',-.64);
      c.translate(0,-15);
      if(bloom){
        halo(0,0,15,'#ffe994aa');
        for(let j=0;j<6;++j) {
          c.rotate(tau/6);oval(0,-6,3.6,5,'#fff7d1');
          oval(0,-5,2.6,4,bud.paired?'#d78eff':i%2?'#ff8e79':'#ffc464');
        }
        oval(0,0,4,4,'#d96b31');oval(0,-1,3,3,'#fff44b');
      } else oval(0,1,4,7,bud.layers===2?'#60c8ff':'#b0d84e');
      c.restore();
    }
  }
  for(const [i,{x,y,count}] of home.residents.entries()) {
    const active=i===selected;
    if(!count) {
      oval(x,y+9,26,12,'#51825288');oval(x,y+5,24,12,'#ffedba');
      oval(x-5,y-2,8,4,'#4eac61',.52);oval(x+5,y-4,8,4,'#327d5a',-.63);
      continue;
    }
    const singing=home.turns[beat]?.kind===i||home.turns[beat]?.companion?.kind===i;
    const bob=Math.sin(t*2.6+i*2.4)*1.75-(active?pulse*9:0)-(singing?chime*8:0);
    oval(x,y+22,29,8,'#12463460');
    if(active||singing)halo(x,y,52,'#fffcb2');
    if(singing) {
      c.fillStyle='#184551';
      c.font='900 24px system-ui,sans-serif';
      c.fillText('♪',x+(i%2?-26:26),y-42+chime*14);
    }
    portrait(i,x,y+bob,64+(active?6:0));
    const badgeX=x+(i%2?27:-27);
    box(badgeX-15,y+17,30,21,11,'#fffbce');
    box(badgeX-13,y+19,26,17,8,'#104b54');
    c.font='900 14px system-ui,sans-serif';c.fillStyle='#ffffff';
    c.fillText(String(count),badgeX,y+32);
    if(active) {
      const px=x+(i%2?-38:37),py=y-28-pulse*12;
      halo(px,py,25,'#fff5a0');
      if(i===0){
        path(`M${px} ${py+10} c-34 -19 0 -35 0 -18 c6 -17 28 1 0 18`,'#5fa832');
        line(`M${px} ${py}v15`,'#366a25',2);
      } else if(i===1)light(px,py,true);
      else if(i===2) {
        oval(px,py,11,10,'#ff8364');oval(px-2,py-1,9,8,'#ffdba1');
        line(`M${px-8} ${py} q4 -12 12 -4 q4 8 -5 7 q-4 -1 0 -4`,'#d97359',2.4);
      } else fruit(px,py,2.1);
      for(let j=0;j<5;j++)star(x+Math.sin(j*2+t)*36,y+Math.cos(j*2+t)*31,3+pulse*4);
    }
  }

  // The shell necklace is the melody. A golden orbit marks a loop.
  const spacing=30;
  const first=180-(home.turns.length-1)*spacing/2;
  c.beginPath();
  for(const [i,turn] of home.turns.entries())c.lineTo(first+i*spacing,385-turn.kind*5);
  c.strokeStyle='#fce2a6';c.lineWidth=2.5;c.stroke();
  for(const [i,{kind,loop,total,companion}] of home.turns.entries()){
    const x=first+i*spacing,y=385-kind*5;
    const size=6+Math.min(4,Math.floor(total/3));
    if(i===beat){
      halo(x,y,33,'#ffe476');
      c.beginPath();c.arc(x,y,22-5*chime,0,tau);c.lineWidth=2;c.strokeStyle='#fffce1';c.stroke();
    }
    if(loop){oval(x,y,14,14,'#ffba43');oval(x,y,12,12,'#176482');star(x+10,y-10,6);}
    oval(x,y+1,size+1.5,size+2,'#093b52');
    oval(x,y,size+1.5,size+1.5,'#fff5cc');oval(x,y,size,size,accents[kind]);
    oval(x-2,y-2,2,2,'#faffdcc9');
    if(companion) {
      const r=4+Math.min(2,companion.total/3);
      oval(x+8,y+8,r+1.6,r+1.6,'#fff5cc');
      oval(x+8,y+8,r,r,accents[companion.kind]);
      star(x+7,y+7,3);
    }
  }
  c.font='900 29px "STKaiti","Microsoft YaHei",system-ui,sans-serif';
  c.lineWidth=5;c.strokeStyle='#fff5ce';c.strokeText(home.name,180,46);
  c.fillStyle='#114654';c.fillText(home.name,180,46);
  for(let i=0;i<2+loops*2;i++) {
    const x=180+(i%2?1:-1)*(61+Math.floor(i/2)*10);
    star(x,35+Math.sin(i*1.4+t)*6,6-i*.17);
  }
  c.restore();
}
