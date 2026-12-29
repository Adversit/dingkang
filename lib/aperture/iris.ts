import {BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type ShaderMaterial} from 'three';
import {paints,surface} from './finishes';

/** Nine overlapping vanes. Each root is fixed at the outside of the iris module.
 * The free ends travel around the pupil as its radius changes. */
export function iris(material:ShaderMaterial) {
  const n=9, rows=14, columns=10, turn=2*Math.PI/n;
  const count=n*(rows+1)*(columns+1);
  const coordinates = new BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage);
  const normals = new BufferAttribute(new Float32Array(count*3),3);
  const color = new BufferAttribute(new Float32Array(count*4),4);
  const indices:number[]=[];
  for(let i=0;i<count;i++) {
    const x=i%(columns+1);
    const y=Math.floor(i/(columns+1))%(rows+1);
    const k=x===0 ? surface.interior : x===1 ? surface.edge : surface.blade;
    const c=paints[k+1], gain=.78+.3*x/columns;
    color.setXYZW(i,c.x*gain,c.y*gain,c.z*gain,k);
    normals.setXYZ(i,0,0,1);
    if(x<columns && y<rows) {
      const next=i+columns+1;
      indices.push(i,next,next+1,next+1,i+1,i);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',coordinates);
  geometry.setAttribute('normal',normals);
  geometry.setAttribute('paint',color);
  geometry.setIndex(indices);
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false;
  let previous=-1;
  function set(radius:number) {
    if (radius===previous) return;
    previous=radius;
    const tip=.69*radius, twist=1.17-radius*.73;
    let i=0;
    for (let blade=0;blade<n;blade++) {
      for(let row=0;row<=rows;row++) {
        const t=row/rows;
        for(let column=0;column<=columns;column++) {
          const u=column===0?0:column===1?.021:(column-1)/(columns-1);
          const a=(blade+u)*turn+twist*(1-t)*(1-t);
          const r=tip*(1-t)*(1-.16*u*(1-u))+.873*t;
          coordinates.setXYZ(i++,Math.cos(a)*r,Math.sin(a)*r,.006*u);
        }
      }
    }
    coordinates.needsUpdate=true;
  }
  set(1);
  return {mesh,set};
}
