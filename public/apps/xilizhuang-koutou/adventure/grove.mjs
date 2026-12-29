import {TAU,random} from './forms.mjs';
import {trees,altitude,river,houses} from './land.mjs';

const hues=[
  [0x746e26,0xb7af20,0xe7b81d,0xfce74a,0xffc447],
  [0xac4220,0xe15815,0xf87d05,0xff9b1c,0xffd037],
  [0x18574c,0x31765b,0x559643,0x8cae37,0xa9b948],
  [0x3f681f,0x698630,0x97a724,0xa8bd39,0xcbd736],
];

export function grow(kit){
  const rand=random(2812),s=kit.shape;
  const pick=items=>items[Math.floor(rand()*items.length)];
  const grass=[0x63903b,0x4c7739,0x9aba2b,0xb7c535];
  const blossom=[0xffc829,0xfff1c7,0xf97213,0xf74411];
  const russet=[0xe65b05,0xf5ad31,0xe43d16,0xffc32b];
  function tree(x,z,type,k){
    const wood=type===2?0x493422:0x6c3d24,c=hues[type],poplar=type===1,willow=type===2;
    kit.at(x,altitude(x,z),z,rand()*TAU,()=>{
      const center=poplar?3.582:willow?3.78:3.25;
      const h=poplar?3.68:willow?2.14:2.46;
      const radius=poplar?1.58:willow?3.92:3.17;
      s('skirt',wood,0,1.466,0,.451,3.231,.47,-.04);
      kit.beam(wood,[0,.03,0],[0,center,.28],.156);
      for(let i=0;i<5;i++){
        const a=i*TAU/5;
        kit.beam(wood,[.039,.543,.02],[.519*Math.cos(a),-.097,.501*Math.sin(a)],.196);
      }
      s('cloud',c[1],0,center+.162,0,radius,h,radius,rand(),rand());
      for(let i=0;i<7;i++){
        const th=i*TAU/7,r=radius*(.28+rand()*.161),lx=Math.sin(th)*r,lz=Math.cos(th)*r;
        const ly=center-.175+rand()*.527;
        kit.beam(wood,[0,1.075+rand()*.619,0],[lx,ly,lz],.124+rand()*.096);
        s('cloud',c[i%2+1],lx,ly,lz,radius*.684,h*.726,radius*.57,.064,th,.214);
        s('stone',c[2+i%3],lx*.94,ly+h*.253,lz,radius*.548,h*.525,radius*.552,.19,th,.32);
      }
      s('cloud',c[3],0,center+h*.363,.056,radius*.776,h*.613,radius*.769,.16,.11,.25);
      if(poplar){
        s('cloud',c[4],.062,center+h*.591,.056,radius*.536,h*.457,radius*.463,.1,.02,.17);
      }else if(willow){
        for(let i=0;i<24;i++){
          const th=TAU*i/24,r=2.344+rand()*.319;
          const len=.69+rand()*1.93;
          s('cloud',c[i%3],Math.sin(th)*r,3.746-len/2,Math.cos(th)*r,.481,len+.436,.322,.13,th,rand()*.24-.12);
        }
      }else if(type===3){
        for(let i=0;i<36;i++){
          const th=TAU*i/36,r=1.336+rand()*.52;
          const xx=Math.sin(th)*r,zz=Math.cos(th)*r;
          const yy=2.412+rand()*.89;
          s('stone',0x53802a,xx,yy-.026,zz,.382,.159,.231,rand(),th);
          s('pip',i%3?0xdd2013:0x9b1c24,xx+.052,yy-.115,zz,.192,.263,.204,.234,th);
          if(i%3===1)s('pip',0xff9c41,xx,yy-.207,zz,.143,.219,.137);
        }
      }
    },k);
  }
  for(const row of trees)tree(...row);
  // Beyond the hedge, patchwork fields and distant rows of poplars.
  for(const side of [-1,1]){
    for(let j=-89;j<=35;j+=4.25){
      if(Math.abs(j-river.z)<4.5)continue;
      const x=side*(26.74+rand()*3.25);
      const k=rand();
      s('rod',0x694628,x,1.31,j,.34,3.6,.437);
      s('cloud',pick([0x83a449,0xea9826,0x50884b]),x,3.78,j,3.77,3.63+4.77*k,3.43,.172,rand(),.042);
      const xx=side*(38.24+rand()*12.71);
      s('cloud',pick([0x658d60,0x60874f,0xa2a64a]),xx,-2.12,j,22,9+rand()*11.6,16,.11,rand());
    }
    for(let j=0;j<74;j++){
      const z=-75+1.29*j;
      if(Math.abs(z-river.z)<4.34)continue;
      const x=(25.2+rand()*.22)*side;
      s('cloud',pick(grass),x,altitude(x,z)+.373,z,1.83,1.236+rand()*.94,2.453,.11,rand());
    }
    for(let j=0;j<38;j++){
      const x=-26+j*1.462,z=side===1?19.41:-75.44;
      s('cloud',pick(grass),x,altitude(x,z)+.386,z,2.658,1.459+rand()*.92,1.793,.007,rand()*.317);
      s('cloud',pick(hues[j%3]),x,j%2?1:0,z+side*3,4.33,5.234+rand()*7,4.379,.07,rand());
    }
  }

  function pots(x,z,scale,flowers){
    const color=pick([0xaf5022,0xe07429,0x2b7377,0xc38240]);
    s('jar',color,x,.25*scale,z,.517*scale,.581*scale,.475*scale);
    s('rod',0x613724,x,.543*scale,z,.49*scale,.021,.461*scale);
    s('rod',color,x,.48*scale,z,.585*scale,.102*scale,.54*scale);
    for(let i=0;i<7;i++){
      const a=TAU*i/7;
      const lx=x+Math.cos(a)*.242*scale,lz=z+Math.sin(a)*.242*scale;
      s('stone',pick(grass),lx,.665*scale,lz,.206*scale,.491*scale,.134*scale,.49,-a,.69);
      if(flowers)s('pip',pick(blossom),lx,.865*scale+rand()*.08,lz,.17*scale,.141*scale,.154*scale);
    }
  }
  for(const [x,z,w,d,t] of houses){
    kit.at(x,altitude(x,z),z,t*Math.PI/2,()=>{
      pots(-w*.352,d/2+.193,.83+rand()*.577,true);
      pots(-w*.352+.491,d/2+.148,.51+rand()*.37,false);
      if(rand()<.5)pots(w*.389,d/2+.154,.815+rand()*.37,true);
    });
  }
  // Blue shadows, yellow seed heads and flowers along the edges of the lane.
  for(const [x,z] of [...trees,[-2.88,3.894],[2.94,4.519],[-3.5,7.217],[4.17,10.816]]){
    for(let j=0;j<7;j++){
      const a=rand()*TAU,r=.29+rand()*.69;
      const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,y=altitude(xx,zz);
      const height=.061+rand()*.297;
      for(let b=-1;b<2;b++)s('stone',pick(grass),xx+b*.056,y+.067,zz,.137,height*1.77,.09,.218,rand(),-b*.544);
      if(rand()<.415)s('stone',pick(blossom),xx,y+height+.074,zz,.132,.124,.129);
    }
  }
  for(let i=0;i<1570;i++){
    const z=-74+rand()*92;
    if(Math.abs(z-river.z)<4)continue;
    const x=(i%2?-1:1)*(1.453+rand()**2*21);
    const y=altitude(x,z);
    if(i%3===0){
      s('stone',pick([0xa48760,0xaeaa8a,0xd7b68c]),x,y-.027,z,.113+rand()*.235,.086+rand()*.127,.157+rand()*.084,.11,rndTurn(),.027);
    }else{
      s('stone',pick(russet),x,y+.017,z,.046+rand()*.067,.015,.089+rand()*.087,.046,rndTurn(),.078);
    }
  }
  for(let i=0;i<132;i++){
    const x=(rand()-.5)*5.08,z=rand()*27-14;
    if(Math.abs(x)<.41&&i%3!==1)continue;
    s('stone',pick([0xffac1e,0xfa6821,0xfdcf47,0xce782e]),x,altitude(x,z)+.019,z,.085,.032,.176,.051,rndTurn());
  }
  function rndTurn(){return rand()*TAU;}
}
