(() => {
  'use strict';
  const groups=[];
  function group(parent=null,x=0,y=0,z=0) {
    const g={parent,x,y,z,rx:0,ry:0,rz:0,faces:[]};
    groups.push(g);return g;
  }
  let seed=90438;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const ground=group(), town=group();
  const ink='#495560',tile='#78858e',wood='#946849',brick='#b97159',blue='#516f99';
  function solid(g,vertices,indices,color,casts=true) {
    const center=vertices.reduce((sum,p)=>sum.map((v,k)=>v+p[k]/vertices.length),[0,0,0]);
    indices.forEach((ids,i)=>{
      const pts=ids.map(n=>vertices[n]);const [a,b,c]=pts;
      const u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]);
      const norm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      if(norm.reduce((s,n,k)=>s+n*(a[k]-center[k]),0)<0)pts.reverse();
      g.faces.push({pts,color:Array.isArray(color)?color[i%color.length]:color,casts});
    });
  }
  function box(g,x,y,z,w,h,d,color,casts=true){
    const vs=[];for(const Y of [y-h/2,y+h/2])for(const Z of [z-d/2,z+d/2])for(const X of [x-w/2,x+w/2])vs.push([X,Y,Z]);
    solid(g,vs,[[0,1,3,2],[4,5,7,6],[0,1,5,4],[3,2,6,7],[2,0,4,6],[1,3,7,5]],color,casts);
  }
  function drum(g,x,y,z,rb,rt,h,color,n=10,phase=0,casts=true){
    const verts=[],faces=[];
    for(const [r,Y] of [[rb,y-h/2],[rt,y+h/2]])for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n+phase;verts.push([x+r*Math.cos(a),Y,z+r*Math.sin(a)]);
    }
    for(let i=0;i<n;i++)faces.push([i,(i+1)%n,n+(i+1)%n,n+i]);
    faces.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>i+n));
    solid(g,verts,faces,color,casts);
  }
  function blob(g,x,y,z,w,h,d,color,n=8){
    const v=[[x,y-h/2,z]],f=[];const ring=n;
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){
      const a=(i+(j?.30:0))*2*Math.PI/n, r=.82+rand()*.16;
      v.push([x+Math.cos(a)*w*r/2,y+(j?.20:-.18)*h,z+Math.sin(a)*d*r/2]);
    }
    v.push([x+.03*w,y+h/2,z-.02*d]);
    for(let i=0;i<n;i++){const k=(i+1)%n;f.push([0,1+i,1+k],[1+i,1+k,1+ring+k],[1+i,1+ring+k,1+ring+i],[1+ring+i,1+ring+k,v.length-1]);}
    solid(g,v,f,color);
  }
  function beam(g,a,b,r,c,n=6){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
    const dir=[dx/len,dy/len,dz/len],m=Math.hypot(dir[0],dir[2]);
    const side=m?[dir[2]/m,0,-dir[0]/m]:[1,0,0],up=[dir[1]*side[2],dir[2]*side[0]-dir[0]*side[2],-dir[1]*side[0]];
    const v=[],f=[];for(const p of [a,b])for(let i=0;i<n;i++){const a=i*2*Math.PI/n;v.push(p.map((k,j)=>k+r*(Math.cos(a)*side[j]+Math.sin(a)*up[j])));}
    for(let i=0;i<n;i++)f.push([i,(i+1)%n,n+(i+1)%n,n+i]);
    f.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>n+i));solid(g,v,f,c);
  }
  // Stacked layers expose the depth of the model when the viewer orbits it.
  const outline=[[-5.85,-2.65],[-5.05,-3.5],[-2.4,-3.85],[3.85,-3.8],[5.67,-3.0],[5.95,-1.45],[5.65,2.55],[4.45,3.45],[1.1,3.8],[-4.5,3.62],[-5.94,2.55]];
  function slab(low,hi,scale,col,top) {
    const v=[],f=[];for(const y of [low,hi])for(const [x,z] of outline)v.push([x*scale,y,z*scale]);
    const n=outline.length;for(let i=0;i<n;i++)f.push([i,(i+1)%n,n+(i+1)%n,n+i]);f.push(Array.from({length:n},(_,i)=>i+n),Array.from({length:n},(_,i)=>i));
    solid(ground,v,f,[...Array(n).fill(col),top,col],false);
  }
  slab(-.76,-.55,.965,'#976a49','#c29062');slab(-.56,-.19,1,'#b98e64','#c5a579');slab(-.20,.0,1.006,'#c8aa79','#d4bb83');
  const village=group(town);
  function patch(g,x,z,w,d,col,y=.012){
    const pts=[[-.52,-.28],[-.37,-.51],[.34,-.48],[.52,-.19],[.44,.38],[.13,.52],[-.42,.39]].map(([a,b])=>[x+a*w,y,z+b*d]);
    g.faces.push({pts:pts.reverse(),color:col,casts:false});
  }
  patch(ground,-.3,1.45,10.1,2.48,'#e6d2ac');patch(ground,2.8,-.47,5.4,3.55,'#dac397',.014);
  for(let i=0;i<145;i++){
    const x=rand()*10.8-5.4,z=rand()*6-2.8;
    patch(ground,x,z,.03+rand()*.32,.03+rand()*.11,pick(['#d3b885','#bea776','#e6cea2','#c5ab79']),.018+i*.000001);
  }
  function roof(g,x,y,z,w,d,rise,c){
    const W=w/2,D=d/2,t=.12;
    const v=[[-W,0,-D],[W,0,-D],[-W,0,D],[W,0,D],[-W,rise,0],[W,rise,0],[-W,-t,-D],[W,-t,-D],[-W,-t,D],[W,-t,D]].map(p=>[p[0]+x,p[1]+y,p[2]+z]);
    solid(g,v,[[0,1,5,4],[4,5,3,2],[0,4,2,8,6],[1,7,9,3,5],[0,6,7,1],[2,3,9,8],[6,8,9,7]],[c,c,ink,ink,ink,ink,ink]);
    beam(g,[x-W-.04,y+rise+.035,z],[x+W+.04,y+rise+.035,z],.065,ink);
    for(let i=0;i<Math.round(w/.22);i++){
      const X=x-W+.10+i*.22;
      for(const s of [-1,1])beam(g,[X,y+rise+.014,z],[X,y+.02,z+s*D],.025,pick([tile,'#7c8183','#5b6974']));
    }
    for(const s of [-1,1])for(let i=1;i<=3;i++){
      const t=i/4;beam(g,[x-W,y+rise*(1-t)+.022,z+s*D*t],[x+W,y+rise*(1-t)+.022,z+s*D*t],.018,'#505d69');
    }
  }
  function house(x,z,w,d,h,plaster){
    box(village,x,.15,z,w+.15,.30,d+.12,'#a58d72');box(village,x,h/2+.15,z,w,h,d,plaster);
    const F=z+d/2+.026;box(village,x-.43,.81,F,.65,1.36,.08,wood);
    box(village,x-.43,.78,F+.047,.025,1.29,.035,'#573f34');
    for(const offset of [w*.27,-w*.34]){
      const W=offset<0?.49:.69;
      box(village,x+offset,1.13,F+.009,W,.64,.085,wood);box(village,x+offset,1.13,F+.06,W-.09,.53,.035,'#52636a');
      for(const a of [-.20,0,.20])box(village,x+offset+a*W,1.13,F+.085,.025,.56,.025,'#c6aa81');
      box(village,x+offset,1.10,F+.09,W-.03,.027,.025,'#c6aa81');
    }
    box(village,x-.43,.09,F+.15,.91,.18,.36,'#a69b87');box(village,x+w/2+.025,1.04,z,.06,.58,.46,'#65737b');
    for(let i=0;i<17;i++)box(village,x-w*.43+rand()*w*.86,.27+rand()*.35,F,.11+rand()*.23,.05,.036,pick(['#c0916e','#b27f62','#ceac87']));
    roof(village,x,h+.14,z,w+.5,d+.45,.61,tile);
  }
  house(-2.9,-1.58,3.05,1.67,1.69,'#f1e4ca');house(.15,-2.35,2.20,1.35,1.40,'#dbbca3');
  function wall(x,z,w){
    box(village,x,.47,z,w,.94,.22,'#c79776');box(village,x,.99,z,w+.07,.13,.30,tile);
    for(let row=0;row<4;row++)for(let i=0;i<Math.floor(w/.46);i++){
      box(village,x-w/2+.22+i*.46+(row%2)*.11,.12+row*.21,z+.115,.37,.15,.02,pick(['#bd866a','#cb9c79','#b57d63']));
    }
  }
  wall(-4.38,.26,1.75);wall(-1.09,.25,1.47);
  for(const X of [-3.33,-2.30]){box(village,X,.72,.25,.26,1.44,.34,brick);box(village,X,1.43,.25,.31,.11,.4,'#825640');}
  roof(village,-2.815,1.47,.25,1.65,.62,.26,'#6d7779');
  box(village,-2.82,1.36,.44,.48,.19,.07,'#813f32');
  beam(village,[-1.1,1.79,-.78],[-.43,1.62,-.74],.018,'#8f7351');
  for(let i=0;i<5;i++)blob(village,-1.02+i*.115,1.59-i*.02,-.74,.10,.23,.10,'#d2a447',6);
  for(const x of [-3.33,-2.30]){
    beam(village,[x,1.50,.58],[x,1.19,.58],.012,'#7e694c');
    blob(village,x,1.18,.58,.17,.23,.17,'#b6513f',8);
    beam(village,[x,1.10,.58],[x,.99,.58],.018,'#ae7741');
  }
  function tree(x,z,scale,crown){
    const g=group(town,x,0,z);
    const P=(a,b,c)=>[a*scale,b*scale,c*scale];const branches=[[0,.02,0,.06,1.35,0,.14],[.06,1.22,0,-.47,2.16,.13,.09],[.03,1.22,0,.54,2.02,-.20,.08],[-.08,1.43,0,-.09,2.51,-.12,.075]];
    for(const [a,b,c,d,e,f,r] of branches)beam(g,P(a,b,c),P(d,e,f),r*scale,'#796248');
    for(const [a,b,c,w] of [[-.59,2.12,.17,.92],[.52,2.20,-.17,.96],[-.02,2.59,-.12,1.17],[-.03,1.98,.13,.82]]){
      blob(g,...P(a,b,c),w*scale,.79*scale,.95*scale,crown,7);
      for(let j=0;j<12;j++){
        const theta=rand()*Math.PI*2,rr=.48+rand()*.12;
        const pos=P(a+Math.cos(theta)*rr*w,b+(rand()-.42)*.63,c+Math.sin(theta)*rr*.89);
        blob(g,...pos,.29*scale,.21*scale,.29*scale,pick([...crown,'#d6b85d','#c1ad60']),5);
      }
    }
    for(let i=0;i<12;i++){const a=rand()*6.28;blob(g,...P(Math.sin(a)*.67,1.94+rand()*.46,Math.cos(a)*.49),.12*scale,.14*scale,.12*scale,'#be652f',5);}
  }
  tree(-4.60,-.44,1.20,['#a3a05e','#c0a24f','#b6974a','#b9ac61']);
  tree(4.26,-2.41,1.24,['#8b985c','#a4a261','#a4a965','#c0ad60']);
  tree(-4.44,2.24,.69,['#c6a254','#c7a052','#d3b55e']);
  for(let i=0;i<30;i++){const x=rand()*9-4.6,z=rand()*.54+2.7;for(let k=0;k<3;k++){
    const r=.035+rand()*.031,h=.10+rand()*.17;
    solid(village,[[x-r,.02,z],[x+r,.02,z+.018],[x+(rand()-.5)*.13,h,z+.018],[x,.03,z+.034]],[[0,1,2],[1,3,2],[3,0,2]],pick(['#9c975d','#b49e57','#a1a274']));
  }}
  function table(x,z,w,d,h){
    box(town,x,h,z,w,.13,d,'#ac805a');for(const a of [-1,1])for(const b of [-1,1])box(town,x+a*(w/2-.10),h/2,z+b*(d/2-.08),.105,h,.105,wood);
  }
  const stall=group(town,2.7,0,-.65);
  for(const x of [-1.24,1.24])for(const z of [-.70,.70])beam(stall,[x,0,z],[x,2.30,z],.06,wood);
  for(let i=0;i<9;i++){
    const x=-1.52+i*.345;const front=.92,back=-.89,h=2.37;
    const colors=[blue,'#758ba8','#597395'];
    solid(stall,[[x,h,back],[x+.344,h,back],[x,2.53,-.22],[x+.344,2.53,-.22],[x,2.18,front],[x+.344,2.18,front],[x,2.02,front],[x+.17,1.955,front+.02],[x+.344,2.02,front],[x,2.22,back],[x+.344,2.22,back]],[[0,1,3,2],[2,3,5,4],[4,5,8,7,6],[0,9,10,1],[0,2,4,6,9],[1,10,8,5,3]],colors[i%3]);
  }
  table(2.70,.06,2.64,.69,.79);
  for(const [X,Z,C] of [[3.50,.09,'#d5823e'],[2.98,.12,'#98a16d'],[3.73,.80,'#ad6b3b'],[4.37,.01,'#b97a4a']]){
    const h=X>3.7?.04:.89;
    drum(town,X,h+.14,Z,.23,.30,.27,'#b28a52',12);
    for(const t of [.065,.16,.25])drum(town,X,h+t,Z,.232+t*.26,.242+t*.26,.025,'#84683f',12);
    for(let j=0;j<12;j++){const a=j*Math.PI/6;beam(town,[X+Math.cos(a)*.239,h+.02,Z+Math.sin(a)*.239],[X+Math.cos(a+.12)*.296,h+.26,Z+Math.sin(a+.12)*.296],.009,'#caa372',4);}
    for(let i=0;i<7;i++){const a=i*2.4,r=i*.025;blob(town,X+Math.cos(a)*r,h+.32+(i===0?.07:0),Z+Math.sin(a)*r,.17,.19,.17,C,6);}
  }
  for(const [x,z] of [[-1.28,-.44],[-1.55,-.37],[-4.08,-.6]]){drum(town,x,.24,z,.15,.23,.42,'#ab7957');drum(town,x,.49,z,.17,.13,.10,'#8d6347');}
  // Two articulated figures face each other across the counter.
  function person(x,z,coat,vendor=false){
    const root=group(town,x,0,z);const body=group(root,0,.02,0);
    const legs=[-.13,.13].map(side=>{const l=group(root,side,.61,0);box(l,0,-.23,0,.16,.47,.20,'#53535b');box(l,0,-.50,.055,.18,.15,.30,ink);return l;});
    drum(body,0,.85,0,.28,.24,.55,coat,8,.16);drum(body,0,1.20,0,.11,.10,.18,'#c69572',7);
    blob(body,0,1.41,0,.46,.48,.43,'#d3a17c',9);
    blob(body,0,1.60,-.027,.51,.30,.50,vendor?'#ebe0c6':'#47444a',10);
    blob(body,-.14,1.50,.145,.17,.11,.14,vendor?'#d0bea0':'#595052',7);
    blob(body,0,1.40,.196,.085,.10,.10,'#bd8768',5);
    for(const side of [-1,1]){
      const X=.092*side;blob(body,X,1.452,.191,.042,.034,.025,'#514239',6);
      blob(body,side*.198,1.410,.0,.064,.095,.070,'#c98e6d',6);
    }
    beam(body,[-.042,1.344,.177],[.044,1.350,.177],.009,'#925e4a',5);
    for(let i=0;i<3;i++)blob(body,0,1.02-i*.12,.255,.028,.03,.018,'#d7c5a6',5);
    if(vendor){box(body,0,.82,.224,.32,.38,.044,'#687a85');beam(body,[-.15,1.11,.15],[-.10,.97,.26],.018,'#b4b8ab');}
    const arms=[-.255,.255].map(side=>{
      const upper=group(body),lower=group(body),palm=group(body);
      drum(upper,0,-.49,0,.094,.108,.98,coat,8);
      drum(lower,0,-.22,0,.081,.088,.43,coat,7);drum(lower,0,-.70,0,.053,.071,.57,'#d8a580',7);
      blob(palm,0,0,0,.126,.12,.13,'#d5a07b',7);return {side,upper,lower,palm};
    });
    if(!vendor){box(body,.246,.68,.045,.16,.34,.29,'#b49163');beam(body,[-.20,1.11,.196],[.23,.74,.17],.032,'#d5bd88');}
    return {root,body,legs,arms};
  }
  const walker=person(-3,2,blue),vendor=person(2.23,-.39,brick,true);vendor.root.ry=-.10;
  const parcel=group(town);box(parcel,0,0,0,.35,.19,.28,'#c29d67');box(parcel,0,.103,0,.036,.02,.285,'#785d43');box(parcel,0,.105,0,.354,.02,.028,'#806046');
  table(1.52,1.89,1.13,.73,.76);box(town,1.52,.85,1.89,.77,.045,.49,'#795441');
  box(town,1.33,.89,1.89,.36,.036,.45,'#f1ddad');box(town,1.70,.885,1.89,.36,.032,.45,'#f1e3bd');
  box(town,1.32,.914,1.89,.245,.010,.238,'#b8bbb0');box(town,1.32,.922,1.95,.225,.010,.078,'#aa985e');
  const inkLine=(g,x,z,X,Z,y,color,r=.005)=>beam(g,[x,y,z],[X,y,Z],r,color,4);
  inkLine(town,1.212,1.91,1.28,1.837,.924,'#788c91');inkLine(town,1.28,1.837,1.36,1.92,.924,'#788c91');
  inkLine(town,1.31,1.895,1.372,1.849,.925,'#829494');inkLine(town,1.372,1.849,1.432,1.892,.925,'#829494');
  inkLine(town,1.29,2.00,1.353,1.927,.932,'#d9c790');
  const stamp=group(town,1.7,1.56,1.89);
  box(stamp,0,0,0,.195,.149,.195,'#9a6144');drum(stamp,0,.146,0,.058,.073,.16,wood,8);
  const imprint=group(town,1.70,.905,1.89);
  for(const side of [-1,1]){box(imprint,side*.072,0,0,.017,.009,.15,'#a34430');box(imprint,0,0,side*.072,.15,.009,.017,'#a34430');}
  inkLine(imprint,-.05,.018,-.005,-.035,.006,'#ad4232',.008);inkLine(imprint,-.005,-.035,.041,.019,.006,'#ad4232',.008);
  inkLine(imprint,-.047,.041,.044,.041,.006,'#ad4232',.006);
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const smooth=(x)=>{const t=clamp(x);return t*t*(3-2*t);};const mix=(a,b,t)=>a+(b-a)*t;
  function armPose(actor,arm,swing,goal,weight){
    const a=[arm.side,1.09,0];
    const hand=[arm.side*1.17,1.09-.42*Math.cos(swing),.11-.42*Math.sin(swing)];
    if(goal&&weight>0){
      const dx=goal[0]-actor.root.x,dz=goal[2]-actor.root.z,c=Math.cos(actor.root.ry),s=Math.sin(actor.root.ry);
      const local=[c*dx-s*dz,goal[1]-actor.body.y,s*dx+c*dz];
      for(let k=0;k<3;k++)hand[k]=mix(hand[k],local[k],weight);
    }
    const elbow=a.map((n,k)=>(n+hand[k])/2);elbow[0]+=Math.sign(arm.side)*.07;elbow[1]-=.065;
    function direct(part,from,to){
      const d=to.map((n,k)=>n-from[k]),len=Math.hypot(...d)||.01;
      [part.x,part.y,part.z]=from;part.sy=len;part.ry=Math.atan2(d[0],d[2]);part.rx=-Math.acos(clamp(-d[1]/len,-1,1));
    }
    direct(arm.upper,a,elbow);direct(arm.lower,elbow,hand);[arm.palm.x,arm.palm.y,arm.palm.z]=hand;
  }
  function pose(t){
    const walk=clamp(t/5),angle=walk*2*Math.PI*4.25,step=Math.sin(angle)*Math.sin(Math.PI*walk);
    const desk=smooth((t-8)/1.22);
    walker.root.x=mix(-3.68,1.65,walk)-desk*.19;walker.root.z=mix(1.11,.78,walk)+Math.sin(walk*Math.PI)*.51+desk*.48;
    walker.root.ry=mix(1.56,2.89,smooth((t-4.35)/.7));walker.root.ry=mix(walker.root.ry,-.11,smooth((t-8.0)/1.22));
    walker.body.y=.024+Math.abs(step)*.045;walker.legs[0].rx=.54*step;walker.legs[1].rx=-.54*step;
    const hand=smooth((t-5.35)/1.7), stow=smooth((t-7.05)/.9);
    parcel.x=mix(mix(2.0,1.75,hand),1.54,stow);parcel.y=mix(mix(.97,1.03,hand)+Math.sin(hand*Math.PI)*.10,.70,stow);parcel.z=mix(mix(-.03,.37,hand),.77,stow);
    parcel.visible=t<7.96;
    const down=smooth((t-9.15)/1.10),up=smooth((t-10.45)/.84);
    stamp.y=1.36-down*.37+up*.36;stamp.x=1.87-down*.17+up*.13;stamp.rx=(1-down)*.19+up*.12;
    stamp.visible=t>=8.3;imprint.visible=t>=10.20;
    armPose(walker,walker.arms[0],-.56*step,null,0);
    const stamping=t>=8.3,goal=stamping?[stamp.x,stamp.y+.20,stamp.z]:[parcel.x-.13,parcel.y,parcel.z+.035];
    armPose(walker,walker.arms[1],.52*step,goal,stamping?smooth((t-8.3)/.54):smooth((t-5)/1.35));
    armPose(vendor,vendor.arms[0],-.67,[parcel.x+.14,parcel.y,parcel.z-.025],1-smooth((t-6.58)/.55));
    armPose(vendor,vendor.arms[1],-.12,null,0);
    return {phase:t<5?0:t<8.45?1:2,parcel:t<6.25?'摊主手边':t<7.96?'递往行人':'已放入挎包',imprinted:imprint.visible};
  }
  window.VillageDiorama={groups,pose,clamp};
})();
