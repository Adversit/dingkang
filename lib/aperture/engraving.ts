import {faceText} from './emblem';
import {CanvasTexture, CylinderGeometry, Mesh, MeshBasicMaterial, RingGeometry, SRGBColorSpace} from 'three';
import {stops} from './recipe';

const turn=Math.PI*2;
export const dialPitch=.234, witnessAngle=.48;

function film(width:number,height:number) {
  const canvas = document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const c=canvas.getContext('2d');
  if (!c) throw Error('无法准备镜筒刻度');
  const map=new CanvasTexture(canvas);
  map.anisotropy=4;
  map.colorSpace=SRGBColorSpace;
  const material=new MeshBasicMaterial({map,transparent:true,depthWrite:false});
  return {c,material,map};
}

/** Print the customer's mark on the lower half of the bezel, on the physical mesh. */
export function nameplate() {
  const {c,material,map}=film(1536,1536);
  const mesh = new Mesh(new RingGeometry(.892,1.125,144),material);
  mesh.position.z=.223;
  function write(value:string) {
    c.clearRect(0,0,1536,1536);
    faceText(c,value);
    map.needsUpdate=true;
  }
  write('');
  return {mesh,write};
}

export function scaleBand(kind:'focus'|'iris'|'meter',radius:number,height:number,z:number) {
  const {c,material}=film(2048,112);
  c.textBaseline='middle';
  c.textAlign='center';
  const barrels = new CylinderGeometry(radius,radius,height,176,1,true);
  barrels.rotateX(Math.PI*.5);
  barrels.rotateZ(witnessAngle-Math.PI*.5);
  const mesh = new Mesh(barrels,material);
  mesh.position.z=z;
  const tick = (x:number,y:number,len:number,color='#f4ead6',width=2)=>{
    c.fillStyle=color;
    c.fillRect(x-width/2,y,width,len);
  };
  if (kind==='meter') {
    c.fillStyle='#ff7832';
    c.beginPath(); c.moveTo(1024,0); c.lineTo(1041,27); c.lineTo(1007,27); c.fill();
    for (const side of [-1,1]) {
      [4,8,11,16].forEach((item,i)=>{
        const x=1024+side*[42,91,142,191][i];
        tick(x,0,32);
        c.font='bold 48px Arial';
        c.fillText(String(item),x,65);
      });
    }
    tick(1024,28,55,'#ff742d',4);
  } else {
    const iris=kind==='iris';
    const values=iris ? stops.map(String) : ['.5','.7','1','1.5','2','3','5','10','∞'];
    const pitch=iris?dialPitch:.224;
    values.forEach((text,i)=>{
      const x=1024+2048*(i-(iris?0:3))*pitch/turn;
      const primary=i===0 || (!iris && i===values.length-1);
      const color=primary?'#ff9b51':'#fff8e9';
      tick(x,iris?7:82,23,color,3);
      c.font='bold '+(text.length<3?'55':'47')+'px Arial';
      c.fillText(text,x,iris?70:40,67);
      if(i<values.length-1) tick(x+1024*pitch/turn,iris?7:96,10);
    });
    if(!iris) {
      c.fillStyle='#ffa55a';
      c.font='500 50px Arial';
      c.fillText('m',710,40);
    }
  }
  return mesh;
}
