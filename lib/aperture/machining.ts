import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Group, LatheGeometry, Mesh,
  SphereGeometry, Vector2, type ShaderMaterial,
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {paints, surface} from './finishes';

type Section = [number, number];
export function turned(points:Section[], sides=120) {
  return new LatheGeometry(points.map(([r,z]) => new Vector2(r,z)),sides).rotateX(Math.PI/2);
}

/** A complete bevelled ring has both an outer and a machined inner wall. */
export function sleeve(outer:number,inner:number,from:number,to:number,cut=.013,sides=120) {
  const d = Math.min((outer-inner)*.32,(to-from)*.32,cut);
  return turned([
    [outer-d,from],[outer,from+d],[outer,to-d],[outer-d,to],
    [inner+d,to],[inner,to-d],[inner,from+d],[inner+d,from],[outer-d,from],
  ],sides);
}

/** Form real longitudinal grooves including the chamfers at both ends. */
export function mill(radius:number,from:number,to:number,flutes:number,depth:number) {
  const p:number[]=[], index:number[]=[];
  const edge = Math.min(.018,(to-from)*.18);
  for(let i=0;i<=flutes*4;i++) {
    const a=Math.PI*i/(2*flutes);
    const r=radius-(i%4<2?depth:0);
    for(const [z,dr] of [[from,-depth],[from+edge,0],[to-edge,0],[to,-depth]]) {
      p.push(Math.cos(a)*(r+dr),Math.sin(a)*(r+dr),z);
    }
    for(let j=0;j<3 && i<flutes*4;j++) {
      const v=i*4+j;
      index.push(v,v+4,v+5,v+5,v+1,v);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(p),3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function lug(radius:number,thickness:number,height:number,arc:number,a:number,z:number) {
  const r=radius-thickness;
  const d=.012;
  const coords=[new Vector2(radius-d,-height/2),new Vector2(radius,-height/2+d),new Vector2(radius,height/2-d),
    new Vector2(radius-d,height/2),new Vector2(r,height/2),new Vector2(r,-height/2),new Vector2(radius-d,-height/2)];
  return new LatheGeometry(coords,22,a-arc/2,arc).rotateX(Math.PI/2).translate(0,0,z);
}

export function stud(r:number,a:number,z:number,size:number) {
  return new SphereGeometry(size,18,10).translate(r*Math.cos(a),r*Math.sin(a),z);
}

export function paint(geometry:BufferGeometry,k:number) {
  const c=paints[k+1];
  const count=geometry.getAttribute('position').count;
  const colors=new Float32Array(count*4);
  for(let i=0;i<count;i++) {
    colors[i*4]=c.x;
    colors[i*4+1]=c.y;
    colors[i*4+2]=c.z;
    colors[i*4+3]=k;
  }
  geometry.setAttribute('paint',new BufferAttribute(colors,4));
}

/** A single opaque draw for every rigid subassembly, including screws and knurling. */
export function compile(group:Group, material:ShaderMaterial) {
  const drafts:BufferGeometry[]=[];
  function add(geometry:BufferGeometry,k:number) {
    geometry.deleteAttribute('uv');
    paint(geometry,k);
    drafts.push(geometry);
  }
  return {
    add,
    ring(k:number,outer:number,inner:number,from:number,to:number,cut?:number) {
      add(sleeve(outer,inner,from,to,cut),k);
    },
    screws(radius:number,z:number,n:number,angle=0,rear=false) {
      for(let i=0;i<n;i++) {
        const a=angle+i*2*Math.PI/n;
        const x=radius*Math.cos(a),y=radius*Math.sin(a);
        const head=new CylinderGeometry(.048,.048,.011,24).rotateX(Math.PI/2);
        add(head.translate(x,y,z),surface.steel);
        for(const offset of [0,Math.PI/2]) {
          const slot=new BoxGeometry(.066,.014,.002).rotateZ(a*3.27+offset);
          add(slot.translate(x,y,z+(rear?-.006:.006)),surface.interior);
        }
      }
    },
    done() {
      const geometry=mergeGeometries(drafts);
      for(const draft of drafts) draft.dispose();
      group.add(new Mesh(geometry,material));
    },
  };
}
