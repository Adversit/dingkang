import {
  CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial,
  Path, PlaneGeometry, RepeatWrapping, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry,
  type BufferGeometry,
} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {first, loop, reader, tapeMid, wheel, type Frame} from './music-box-paper';
import {rows, strip, trackY} from './music-box-score';

const turn = 2 * Math.PI;
function metal(color: number, roughness = .31, metalness = .78) {
  return new MeshStandardMaterial({color, roughness, metalness});
}

function place(parent: Group, shape: BufferGeometry, material: MeshStandardMaterial, x: number, y: number, z: number) {
  const mesh = new Mesh(shape, material);
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function gearBlank(radius: number, teeth: number, cutouts: number) {
  const shape = new Shape();
  for (let i = 0; i < teeth; i++) {
    for (const [fraction, depth] of [[0,-.55],[.15,-.55],[.28,.36],[.55,.36],[.68,-.55]]) {
      const angle = turn * (i + fraction) / teeth;
      const x = (radius + depth) * Math.cos(angle), y = (radius + depth) * Math.sin(angle);
      if (!i && !fraction) shape.moveTo(x,y);
      else shape.lineTo(x,y);
    }
  }
  shape.closePath();
  for (let i = 0; i < cutouts; i++) {
    const angle = i * turn / cutouts, distance = radius * .58;
    const hole = new Path();
    hole.absarc(Math.cos(angle) * distance, Math.sin(angle) * distance, radius * .194, 0, turn, true);
    shape.holes.push(hole);
  }
  return new ExtrudeGeometry(shape, {depth: 1.08, bevelSegments: 1, bevelThickness: .13, bevelSize: .11, curveSegments: 6});
}

// Group immovable pieces of a subassembly by finish to limit draw calls on phones.
function join(group: Group) {
  const finishes = new Map<MeshStandardMaterial, BufferGeometry[]>();
  for (const item of [...group.children]) {
    if (!(item instanceof Mesh)) continue;
    const geometry = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry;
    item.updateMatrix();
    geometry.applyMatrix4(item.matrix);
    const pack = finishes.get(item.material) ?? [];
    pack.push(geometry);
    finishes.set(item.material, pack);
    group.remove(item);
    if (item.geometry !== geometry) item.geometry.dispose();
  }
  for (const [finish, parts] of finishes) {
    place(group, mergeGeometries(parts), finish, 0,0,0);
    parts.forEach(part => part.dispose());
  }
}

function enamel() {
  const sheet = document.createElement('canvas');
  sheet.width = 1240;
  sheet.height = 900;
  const c = sheet.getContext('2d')!;
  c.scale(10,10);
  const jade = c.createLinearGradient(0,0,124,90);
  jade.addColorStop(0,'#47847a');
  jade.addColorStop(.22,'#185e56');
  jade.addColorStop(.49,'#062b2b');
  jade.addColorStop(.75,'#0a473e');
  jade.addColorStop(1,'#102c2a');
  c.fillStyle = jade;
  c.fillRect(0,0,124,90);
  c.strokeStyle = '#ffe8ac';
  for (const inset of [3, 4, 4.36]) {
    c.lineWidth = inset === 3 ? .36 : .11;
    c.beginPath();
    c.roundRect(inset,inset,124-2*inset,90-2*inset,5);
    c.stroke();
  }
  // A band of overlapping gold scallops, echoed on the printed keepsake.
  for (let i=0; i<3; i++) {
    c.lineWidth = .14;
    for (let x = 10 + i%2*3; x<116; x+=6) {
      c.beginPath();
      c.arc(x,9+i*2,3,Math.PI,turn);
      c.stroke();
    }
  }
  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function movement(image: HTMLCanvasElement) {
  const frame = new Group();
  const fixed = new Group();
  frame.add(fixed);
  const brass = metal(0xe8ac51);
  const light = metal(0xffd991,.25);
  const bronze = metal(0x9f5534,.36,.72);
  const dark = metal(0x151a1b,.4,.58);
  const teal = metal(0x124a45,.35,.36);
  const silver = metal(0xece2ce,.3,.76);
  const lacquer = metal(0xc12e16,.17,.21);

  function plate(group: Group, mat: MeshStandardMaterial, x:number,y:number,z:number,w:number,h:number,d:number,r=.48) {
    return place(group,new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);
  }
  function axle(group: Group, mat: MeshStandardMaterial, x:number,y:number,z:number,r:number,d:number) {
    return place(group,new CylinderGeometry(r,r,d,40).rotateX(Math.PI/2),mat,x,y,z);
  }
  function rim(group: Group, mat: MeshStandardMaterial, x:number,y:number,z:number,r:number,tube:number) {
    place(group,new TorusGeometry(r,tube,8,64),mat,x,y,z);
  }
  function screw(group: Group,x:number,y:number,z:number,r=1.54) {
    axle(group, bronze,x,y,z,r+.22,.29);
    axle(group, light,x,y,z+.24,r,.42);
    plate(group,dark,x,y,z+.47,r*1.75,.3,.075).rotation.z=x*.26+y;
  }
  plate(fixed,dark,0,0,-9,124,90,10,4);
  plate(fixed,brass,0,0,-8.3,125,91,5,2);
  plate(fixed,teal,0,0,-4.5,126,92,7,3);
  plate(fixed,light,0,0,-1.9,125,91,3,1.4);
  const face = metal(0xffffff,.4,.29);
  face.map = enamel();
  plate(fixed,face,0,0,-1.05,124,90,2.4,1.15);
  for (const x of [-56,56]) for (const y of [-38,38]) screw(fixed,x,y,.3,2);
  plate(fixed,bronze,-18,-23,.4,84,29,1.1);
  plate(fixed,dark,-18,-23,.82,83,28,.76);
  plate(fixed,dark,0,tapeMid,.72,124,43,1);
  for (const y of [-11.4,31.4]) plate(fixed,brass,0,y,1.5,121,1.25,1.3);
  for (const x of [-54,55]) {
    for(const y of [-13,33]) {
      plate(fixed,brass,x,y,3,8,5,5,1);
      screw(fixed,x,y,5.6);
    }
    place(fixed,new CylinderGeometry(2.3,2.3,42.3,32),bronze,x,tapeMid,4.05);
    for(const offset of [-19,0,19]) {
      place(fixed,new CylinderGeometry(2.41,2.41,2.1,32),light,x,tapeMid+offset,4.05);
    }
  }
  // The bridge arches over the paper. The teeth line up with the 15 real tracks.
  plate(fixed,dark,-36,tapeMid,3.2,28,36,1.9);
  plate(fixed,brass,-49,tapeMid,5.2,4.6,39,2.8);
  for (const y of [tapeMid-16,tapeMid,tapeMid+16]) screw(fixed,-49,y,6.7);
  for (const y of [-8,28]) plate(fixed,brass,-35,y,4.2,28,1.1,1.6);
  const blades = Array.from({length:15}, (_,i) => {
    const length = 26 - i*.55;
    const y = tapeMid + strip.width/2-trackY(i);
    const mat = (i%7 ? silver : light).clone();
    mat.emissive.set(0xff730e);
    mat.emissiveIntensity=0;
    const blade = plate(frame,mat,reader-length/2,y,5.55,length,1.42,.88,.21);
    plate(fixed,bronze,-36-i*.29,y,4.69,21-i*.58,1.38,1.05);
    plate(fixed,brass,reader,y,4,1.2,1.4,2.3);
    return blade;
  });
  for (const y of [-8,28]) {
    const pointer = new CylinderGeometry(0,1.7,3.3,3);
    if(y===28)pointer.rotateZ(Math.PI);
    place(fixed,pointer,lacquer,reader,y,6.1);
  }
  const axes = [[-47,7],[-28,12],[-8,8],[10,10],[wheel.x,17]];
  const gears = axes.map(([x,r],i)=>{
    const gear = new Group();
    gear.position.set(x,wheel.y,3);
    frame.add(gear);
    place(gear, gearBlank(r,r*2,6),i%2?light:brass,0,0,0);
    rim(gear,bronze,0,0,1.25,r*.8,.12);
    axle(gear,bronze,0,0,1,r*.32,1.6);
    rim(gear,light,0,0,2,r*.28,.24);
    screw(gear,0,0,2.05,1.32);
    join(gear);
    return gear;
  });

  const crank = gears[gears.length-1];
  const handle = new Group();
  crank.add(handle);
  const ring = wheel.radius;
  axle(handle,teal,0,0,5,ring-1,1.8);
  rim(handle,bronze,0,0,5,ring-1.2,1.3);
  rim(handle,light,0,0,6,ring-1,.74);
  rim(handle,brass,0,0,6,ring-4,.34);
  rim(handle,light,0,0,6,ring-4.9,.14);
  for(let i=0;i<64;i++) {
    const a = turn*i/64;
    plate(handle,light,Math.cos(a)*19.27,Math.sin(a)*19.27,6.02,
      i%4 ? .82 : 1.72,i%4 ? .16 : .33,.32).rotation.z=a;
    if (i%8===0) {
      plate(handle,brass,Math.cos(a)*10,Math.sin(a)*10,6.15,11,1,.65).rotation.z=a;
      axle(handle,light,Math.cos(a)*15.6,Math.sin(a)*15.6,6.25,.53,.52);
    }
  }
  axle(handle,bronze,0,0,6.8,5.9,1.7);
  rim(handle,light,0,0,7.8,5.25,.57);
  plate(handle,brass,8,0,8.5,17,3.95,1.72,.83);
  plate(handle,light,8,0,9.1,17,2.8,.64,.3);
  screw(handle,0,0,8.73,3.7);
  axle(handle,bronze,16,0,9,3.35,2.1);
  axle(handle,light,16,0,11,1.9,4);
  axle(handle,brass,16,0,12.4,4.16,1.34);
  const knob = place(handle,new SphereGeometry(4.69,28,18),lacquer,16,0,15.62);
  knob.scale.z=1.12;
  rim(handle,light,16,0,15.5,4.65,.27);
  axle(handle,light,16,0,20.68,1.4,.24);
  join(handle);
  join(fixed);

  const paper = new CanvasTexture(image);
  paper.colorSpace=SRGBColorSpace;
  paper.wrapS=RepeatWrapping;
  paper.repeat.x=180/loop;
  paper.anisotropy=2;
  const paperSurface = new MeshStandardMaterial({map:paper,roughness:.95,alphaTest:.58});
  const ribbon = new PlaneGeometry(180,strip.width,80,1);
  const vertices = ribbon.attributes.position;
  for(let i=0;i<vertices.count;i++) {
    const x=Math.abs(vertices.getX(i));
    vertices.setZ(i, Math.min(0,62-x)**2*-.024);
  }
  ribbon.computeVertexNormals();
  const tape=place(frame,ribbon,paperSurface,0,tapeMid,1.72);
  tape.castShadow=false;
  return {frame, paper, update({position,pitch,age,motion}:Frame) {
    paper.offset.x = (-90-first+strip.step*(.5+position))/loop;
    for(const [i,group] of gears.entries()) {
      const ratio=17/axes[i][1];
      group.rotation.z=(i%2 ? .65/axes[i][1] : 0) - position*Math.PI/2*ratio*(i%2?-1:1);
    }
    const impulse = motion ? Math.exp(-age/138) : .42;
    for (const [i,blade] of blades.entries()) {
      const hot=i===rows[pitch];
      blade.material.emissiveIntensity=hot ? impulse*2.8 : 0;
      blade.rotation.y=hot && motion ? Math.sin(age*.14)*-.064*impulse : 0;
    }
  }};
}
