import {cloth,craft,flower,print,tau} from './craft.mjs';

function saddle(c) {
  const glaze=c.createLinearGradient(0,0,0,512);
  for(const [n,color] of [[0,'#084d52'],[.145,'#0a9694'],[.33,'#66ccb1'],[.5,'#fff1c6'],[.67,'#66ccb1'],[.855,'#0a9694'],[1,'#084d52']])
    glaze.addColorStop(n,color);
  c.fillStyle=glaze;c.fillRect(0,0,512,512);
  for(let k=0;k<2;k++){
    c.save();
    if(k){c.translate(0,512);c.scale(1,-1);}
    c.fillStyle='#ffedb8';
    for(const [x,y,r] of [[62,96,10],[126,119,10],[144,73,9],[95,150,6],[164,151,6],[92,64,7],[363,69,7],[399,110,8],[424,72,8]]){
      c.beginPath();c.ellipse(x,y,r*1.24,r,0,0,tau);c.fill();
    }
    c.beginPath();c.moveTo(169,-4);c.lineTo(196,138);c.lineTo(269,178);c.lineTo(336,122);c.lineTo(351,-4);
    c.fillStyle='#94201d';c.fill();
    c.strokeStyle='#ffc853';c.lineWidth=12;c.stroke();
    c.strokeStyle='#8e2419';c.lineWidth=2;c.stroke();
    c.fillStyle='#023c55';c.beginPath();c.arc(265,82,59,0,tau);c.fill();
    c.strokeStyle='#ffcd65';c.lineWidth=5;c.stroke();
    flower(c,265,82,47,'#ffdea3','#ff6233');
    c.restore();
  }
}

export function makeCharm(T) {
  const {finish,gold,pearl,scarlet,lacquer,add,drop,cord,beads,pairOfEyes}=craft(T);
  const celadon=finish(0x19988e,49,{specular:0x80d8cf});
  const leaf=finish(0x29a880,25);
  const jade=finish(0x056560,38);
  const group=new T.Group(),doe=new T.Group(),head=new T.Group(),tail=new T.Group();
  group.add(doe);doe.add(head,tail);
  head.position.set(.327,.367,0);
  tail.position.set(-.524,.017,0);

  const coat=finish(0xffffff,34,{map:print(T,saddle),side:T.DoubleSide,specular:0x5f9191});
  const body=cloth(T,30,22,(u,v)=>{
    const x=-.64+.94*u,theta=v*tau;
    const f=Math.pow(Math.sin(Math.PI*u),.57)*(1+.14*Math.sin(tau*u+.21));
    return [x,-.058+.051*u+.212*f*Math.cos(theta),.178*f*Math.sin(theta)];
  });
  add(doe,body,coat);
  drop(doe,celadon,[.197,.131,0],[.132,.348,.129],-.467);
  drop(doe,pearl,[.286,.139,.001],[.087,.279,.116],-.395);
  drop(doe,jade,[.16,-.004,0],[.135,.15,.139],-.38);
  drop(tail,pearl,[-.10,.066,0],[.066,.165,.075],.94);
  drop(tail,celadon,[-.118,.105,0],[.056,.131,.077],.94);
  drop(head,celadon,[.056,.019,0],[.223,.187,.172],-.114);
  drop(head,pearl,[.183,-.041,.001],[.168,.108,.129],-.115);
  drop(head,lacquer,[.32,-.033,0],[.058,.048,.09],-.12);
  pairOfEyes(head,.132,.044,.147,.051);
  const tips=[],leaves=[],fruits=[];
  for(const s of [-1,1]){
    const ear=drop(head,celadon,[-.144,.069,s*.133],[.159,.058,.061],-.51);
    ear.rotation.y=.39*s;
    const inside=drop(head,pearl,[-.156,.084,s*.173],[.105,.033,.042],-.53);
    inside.rotation.y=.37*s;
    // The forked branches take a different path on either side of the brow.
    const span=s<0?.21:0;
    const trunk=[[-.04,.127,.076*s],[-.104,.27,.133*s],[-.33+span,.37,.189*s],[-.45+span,.557,.26*s]];
    cord(head,gold,trunk,.024,18);
    cord(head,gold,[trunk[1],[-.069+span*.4,.411,.177*s],[-.144+span,.527,.176*s]],.016);
    cord(head,gold,[trunk[2],[-.464+span,.412,.227*s],[-.593+span,.456,.23*s]],.017);
    for(const [x,y,z,lift] of [[-.45+span,.557,.26*s,.47],[-.144+span,.527,.176*s,-.61],[-.593+span,.456,.23*s,.97]]){
      tips.push([[x,y,z],[.025,.028,.025]]);
      leaves.push([[x+.048,y+.028,z],[.078,.026,.032],lift]);
      fruits.push([[x-.021,y-.041,z+.019],[.039,.062,.043],lift*.47]);
    }
  }
  beads(head,gold,tips);beads(head,leaf,leaves);beads(head,scarlet,fruits);
  beads(head,gold,[-1,0,1].map(i=>[[.132+.04*i,.17,.02*i],[.014,.014,.014]]));
  const scarf=add(doe,new T.TorusGeometry(.148,.039,7,23),scarlet,[.244,.237,0]);
  scarf.rotation.x=Math.PI/2;scarf.rotation.y=-.49;
  drop(doe,gold,[.333,.166,.104],[.066,.063,.058]);
  const ribbon=new T.Group();
  ribbon.position.set(.164,.26,.093);doe.add(ribbon);
  for(let k=0;k<2;k++){
    const edge=(u,v)=>[-(.62+k*.15)*u,.079*Math.sin(6*u+k)+.084*v-.056+k*.05,.11*u+.046*Math.sin(u*5)];
    add(ribbon,cloth(T,15,3,edge),finish(k?0xb4211a:0xe84425,18,{side:T.DoubleSide}));
    cord(ribbon,gold,Array.from({length:10},(_,i)=>edge(i/9,.91)),.008,18);
  }

  const legs=[];
  for(const [x,z,angle,lower,bend] of [[.161,.10,1.03,.26,1],[.16,-.112,.61,-.20,1],
    [-.422,.101,-.58,-.53,-1],[-.453,-.096,-1.06,-.88,-1]]){
    const leg=new T.Group(),shin=new T.Group();
    leg.position.set(x,-.07,z);
    // The thigh pivots at the shoulder or hip, the second joint at the knee.
    const radius=bend<0?.108:.073;
    drop(leg,z>0?celadon:jade,[0,-.068,0],[radius,.212,.075]);
    shin.position.set(0,-.253,0);
    leg.add(shin);doe.add(leg);
    cord(shin,z>0?pearl:celadon,[[0,0,0],[-.043*bend,-.113,0],[-.009*bend,-.285,0]],.031,9);
    drop(shin,gold,[-.016*bend,-.242,0],[.044,.027,.044]);
    drop(shin,lacquer,[.002,-.301,0],[.057,.062,.037],-.39);
    legs.push({leg,shin,angle,lower});
  }
  function pose(t){
    const stride=t*3.14;
    doe.position.y=-.111+.043*Math.sin(stride);
    doe.rotation.set(.017,-.38+.081*Math.cos(t*1.85),.19+.083*Math.cos(stride));
    head.rotation.z=-.095+.069*Math.sin(stride-.43);
    head.rotation.y=-.15+.12*Math.cos(1.78*t);
    tail.rotation.z=-.094+.135*Math.cos(stride+1.14);
    ribbon.rotation.z=.013+.134*Math.cos(stride+.28);
    legs.forEach(({leg,shin,angle,lower},i)=>{
      const v=stride+Math.PI*(i%2)-(i>=2?1.3:0);
      leg.rotation.z=angle+.29*Math.sin(v);
      shin.rotation.z=lower-angle+.16*Math.cos(v-.3);
    });
  }
  pose(0);
  return {group,pose};
}
