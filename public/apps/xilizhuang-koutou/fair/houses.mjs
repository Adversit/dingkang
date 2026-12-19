import * as T from 'three';
import {makeBoard} from './prints.mjs';

export function paintedPlane(source,w,h,unlit=false) {
  const map=new T.CanvasTexture(source);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const material=unlit?new T.MeshBasicMaterial({map,side:T.DoubleSide}):new T.MeshLambertMaterial({map,side:T.DoubleSide});
  return new T.Mesh(new T.PlaneGeometry(w,h),material);
}

// A northern courtyard. Dimensions and finishes are composed for the game.
export function courtyard(scene,parts,random) {
  const {box,post,beam,glow,window:light,stone}=parts;
  const timber='#693b28',chestnut='#87372b',mortar='#b9a696';
  const tiles=['#384856','#344555','#495864','#51585d','#444f59'];
  const pick=array=>array[Math.floor(random()*array.length)];

  function board(name,x,y,z,w,h,bg,ink,tall=false) {
    const sign=paintedPlane(makeBoard(name,bg,ink,tall),w,h);
    sign.position.set(x,y,z);
    scene.add(sign);
    return sign;
  }
  const lamps=[];
  function lantern(x,y,z,r=.23) {
    lamps.push([x,y,z,r]);
    post(timber,x,y+r*1.58,z,.018,r*1.3,.018);
    glow('#ff481c',x,y,z,r,r*1.11,r);
    for(let i=-1;i<=1;i++){
      const radius=r*(i===0?1.003:.90);
      post('#d22f16',x,y+i*r*.44,z,radius,.016,radius);
    }
    for(const i of [-1,1]) {
      post('#83341f',x,y+i*r*1.03,z,r*.54,r*.19,r*.54);
      post('#e5ad42',x,y+i*r*1.15,z,r*.5,r*.12,r*.5);
    }
    post('#d93919',x,y-r*1.65,z,.03,r*.95,.03);
  }
  function roof(x,z,w,d,base,rise,detail) {
    const over=.24,half=d/2+over,theta=Math.atan2(rise,half),slant=Math.hypot(rise,half);
    const crest=base+rise;
    for(const dir of [-1,1]) {
      box(timber,x,base+rise/2-.055,z+dir*half/2,w+.62,.19,slant,dir*theta);
      box('#394353',x,base+rise/2+.06,z+dir*half/2,w+.7,.16,slant+.06,dir*theta);
      if(detail && dir===1){
        const n=Math.ceil((w+.6)/.23);
        for(let i=0;i<=n;i++){
          const dx=x+(w+.6)*(i/n-.5);
          beam(pick(tiles),[dx,crest+.14,z],[dx,base+.14,z+half+.06],.072);
          post('#4b5762',dx,base+.118,z+half+.049,.072,.048,.072,Math.PI/2);
          box('#9f4831',dx,base-.087,z+half-.1,.088,.092,.28,theta);
        }
        for(let i=.15;i<1;i+=.155)
          box('#263947',x,crest+.135-rise*i,z+half*i,w+.61,.014,.026,theta);
      }
      box('#74412d',x,base-.116,z+dir*(half-.21),w+.65,.143,.12);
      box('#ad5732',x,base-.08,z+dir*(half-.12),w+.63,.06,.07);
      for(const side of [-1,1]){
        const dx=x+side*(w/2+.31);
        beam('#606871',[dx,crest+.18,z],[dx,base+.18,z+dir*(half+.08)],.092);
      }
    }
    box('#56616b',x,crest+.238,z,w+.89,.2,.21);
    box('#424f57',x,crest+.35,z,w+.98,.086,.28);
    for(const m of [-1,1]) {
      const dx=x+m*(w*.5+.36);
      box('#4c5660',dx,crest+.40,z,.42,.15,.29,0,0,m*.31);
      stone('#60646a',dx+m*.12,crest+.60,z,.13,.19,.13,0,0,-m*.28);
    }
  }
  function wall(x,z,w,h=1.65) {
    box('#cfaa81',x,h/2,z,w,h,.32);
    box('#9c8875',x,.25,z,w,.5,.36);
    box('#5a5756',x,h,z,w+.17,.15,.53);
    box('#666567',x,h+.12,z,w+.16,.13,.32);
    for(let i=0;i<w/2.8;i++){
      const dx=x-w*.5+i*2.8;
      box(mortar,dx,h*.5,z,.29,h+.08,.42);
      box('#454c56',dx,h+.14,z,.38,.19,.53);
    }
  }
  function lattice(x,y,z,w,h) {
    box('#522e23',x,y,z,w+.21,h+.24,.1);
    light('#edc784',x,y,z+.055,w,h,.026);
    for(let i=-2;i<=2;i++)box('#794430',x+w*i/4,y,z+.091,.045,h,.039);
    for(let i=-1;i<=1;i++)box('#673721',x,y+h*i*.32,z+.092,w,.05,.04);
    box(mortar,x,y-h*.5-.095,z+.036,w+.3,.105,.22);
  }
  function house(x,z,w,d,h,detailed=false) {
    const side=pick(['#dcbd92','#f0dfbd','#e3ceb3','#cb906c','#dda482']);
    const front=z+d*.5;
    box(side,x,h/2,z,w,h,d);
    box(mortar,x,.38,z,w+.06,.76,d+.066);
    box('#70584a',x,.2,z,w+.09,.39,d+.075);
    box(timber,x,h-.16,z,w+.16,.27,d+.08);
    const r=1.1+random()*.31;
    for(let i=0;i<5;i++) box(side,x,h+r*(i+.5)/5,z,w,r/5,d*(1-i*.2));
    roof(x,z,w,d,h,r,detailed);
    if(!detailed)return;
    box('#5a3325',x,1.17,front+.04,1.63,2.36,.19);
    for(const m of [-1,1]){
      box(chestnut,x+.352*m,1.13,front+.155,.68,2.16,.08);
      box('#7b3023',x+.352*m,.67,front+.201,.5,.66,.04);
      post('#d0a764',x+m*.13,1.04,front+.23,.05,.05,.05,Math.PI/2);
      lattice(x+w*.305*m,h*.51,front+.074,w*.235,h*.43);
      box('#c64729',x+m*.925,1.23,front+.052,.155,1.98,.04);
    }
    box('#e24b22',x,2.47,front+.06,1.7,.17,.04);
    box('#ad9680',x,.11,front+.31,1.9,.22,.61);
  }
  function gate(x,z,text) {
    const top=3.05;
    for(const side of [-1,1]){
      const xx=x+1.48*side;
      box('#bda691',xx,.39,z,.7,.78,1.51);
      box('#e5c79f',xx,1.85,z,.59,2.41,1.26);
      box('#9d2b23',xx-side*.282,1.58,z+.65,.21,2.9,.21);
      box('#735041',xx,.137,z+.6,.73,.27,.87);
      box('#6d3724',xx,top-.26,z+.15,.61,.27,1.5);
      board(side>0?'春来千树红':'秋到一篮香',xx,1.68,z+.702,.285,1.74,'#ac2919','#fbe6ab',true);
      lantern(x+side*1.85,2.25,z+.926,.29);
      box('#592f25',x+side*1.89,top-.13,z+.56,.15,.16,1.23);
      box('#b73f27',x+side*.98,1.24,z-.16,.18,2.45,1.47,0,side*-.24);
    }
    box('#824323',x,2.8,z,3.92,.52,1.71);
    box('#942d25',x,top-.06,z+.88,4.19,.17,.17);
    box('#b69364',x,.09,z+.46,2.76,.18,1.36);
    box('#c8b28c',x,.055,z+1.29,2.98,.11,.52);
    roof(x,z,3.94,1.8,top,.82,true);
    box('#491a15',x,2.84,z+1.212,2.35,.73,.19);
    board(text,x,2.84,z+1.32,2.19,.61,'#50211a','#ffdb88');
  }
  return {board,lantern,wall,house,gate,roof,lamps};
}
