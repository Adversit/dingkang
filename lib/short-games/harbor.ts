import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { frameWidth, frameHeight } from './card';
import type { SeaPoint, VoyageView } from './types';

// One chart unit at sea level projects to one logical canvas pixel.
const pitch = 0.86;
const depth = Math.sin(pitch);
function place(object: T.Object3D, point: SeaPoint, height = 0) {
  object.position.set(point.x - 180, height, (point.y - 210) / depth);
}

// Batch each static diorama into a single shaded mesh, including its foliage.
function sculpture(build: (add: (geometry: T.BufferGeometry, color: number, x: number, y: number,
  z: number, angle?: number, tilt?: number) => void) => void) {
  const positions: number[] = [], colors: number[] = [];
  build((geometry, hex, x, y, z, angle = 0, tilt = 0) => {
    const color = new T.Color(hex);
    geometry.rotateZ(tilt).rotateY(angle).translate(x, y, z);
    const a = geometry.getAttribute('position');
    const indices = geometry.getIndex();
    for (let i = 0; i < (indices?.count ?? a.count); i++) {
      const j = indices ? indices.getX(i) : i;
      positions.push(a.getX(j), a.getY(j), a.getZ(j));
      colors.push(color.r, color.g, color.b);
    }
    geometry.dispose();
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
}

function lighthouse() {
  return sculpture(add => {
    const disk = (top: number, base: number, height: number, color: number, y: number) =>
      add(new T.CylinderGeometry(top, base, height, 12), color, 0, y, 0);
    disk(24, 29, 5, 0xdd9147, 1);
    disk(20, 25, 4, 0xffdda1, 4);
    disk(17, 20, 3, 0x63be76, 6);
    disk(8, 10, 5, 0x32385b, 9);
    disk(7, 8, 9, 0xfff7de, 16);
    disk(6, 7, 8, 0xf43f32, 24);
    disk(5, 6, 8, 0xfff7de, 32);
    disk(8, 7, 2, 0x1a3f50, 36);
    disk(5, 5, 7, 0x80dbf4, 40);
    disk(1, 8, 6, 0xd82e2f, 46);
    disk(.65, .65, 5, 0x162641, 51);
    add(new T.BoxGeometry(5, 3, .6), 0xffb131, 2.7, 52, 0);
    add(new T.BoxGeometry(4, 7, 3), 0x25364b, 0, 12.8, 7.5);
    for (const x of [-15, 14]) {
      const z = x > 0 ? -1 : 4;
      add(new T.CylinderGeometry(.95, 1.4, 13, 6), 0x83452b, x, 12, z, 0, -.15 * Math.sign(x));
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        add(new T.OctahedronGeometry(1).scale(7, 1.7, 2.3), [0x17975b,0x95db38,0x31c766][i % 3],
          x * 1.06 + Math.cos(a) * 3, 18 + (i % 2) * 2, z - Math.sin(a) * 3, a, -.42);
      }
    }
    for (let i = 0; i < 5; i++) add(new T.BoxGeometry(6, 1.5, 2.8), 0xb66b35, 0, 7, 15 + i * 3.5);
    for (const x of [-3, 3]) add(new T.CylinderGeometry(.65, .85, 6, 7), 0x7a351a, x, 6, 29);
  });
}

function signalPost() {
  return sculpture(add=>{
    const band=(top:number,base:number,height:number,y:number,color:number)=>
      add(new T.CylinderGeometry(top,base,height,12),color,0,y,0);
    band(12,9,4,1,0x134153);
    band(10,12,3,4,0xffb21b);
    band(6,10,2.5,6.5,0xffed99);
    band(1.8,2.5,8,10,0x873121);
    add(new T.TorusGeometry(10,1.25,6,22).rotateX(-.69),0xffae10,0,19,0);
    add(new T.OctahedronGeometry(1).scale(7,11,6),0xffd022,0,19,0);
    add(new T.OctahedronGeometry(1).scale(3.2,6,2),0xfff9bb,0,22,4.2);
  });
}

function rocks() {
  return sculpture(add => {
    for (const [i, [x,y,z,s]] of [[-6,6,0,16],[7,3,6,10],[12,2,-8,7],[-14,1,10,5],[1,1,16,4]].entries()) {
      const stone = new T.DodecahedronGeometry(1).scale(s * .9, s * (i ? 1 : 1.39), s);
      add(stone, [0x425574,0x76849a,0x566888,0x8296aa,0x495369][i], x, y, z, i * .8, i * .29 - .15);
    }
    add(new T.CylinderGeometry(.65, .95, 16, 6), 0xe9efe0, 8, 16, 8);
    add(new T.BoxGeometry(10, 6, .8), 0xf92930, 12.5, 23, 8);
  });
}

function release(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>(), materials = new Set<T.Material>(), maps = new Set<T.Texture>();
  root.traverse(node => {
    if (!(node instanceof T.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      if (material.map) maps.add(material.map);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const map of maps) map.dispose();
}

export async function createHarbor(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl || signal.aborted) return;
  const manager = new T.LoadingManager();
  let missingFile = '';
  manager.onError = url => { missingFile = url; };
  const { scene: ship } = await new GLTFLoader(manager).loadAsync('/assets/postboat/ship-medium.glb');
  if (signal.aborted || missingFile) {
    release(ship);
    if (missingFile) throw new Error('Missing postboat texture: ' + missingFile);
    return;
  }
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-180, 180, 210, -210, 1, 1200);
  camera.position.set(0, 550 * depth, 550 * Math.cos(pitch));
  camera.lookAt(0, 0, 0);
  const sun = new T.DirectionalLight(0xffedcf, 2.7);
  sun.position.set(-165, 245, 100);
  scene.add(new T.HemisphereLight(0xe7fcff, 0x61aaba, 1.72), sun, ship);
  const tower = lighthouse(), rock = rocks();
  const towers = [tower, tower.clone(), tower.clone(), tower.clone()];
  const reefs = [rock, rock.clone(), rock.clone(), rock.clone(), rock.clone()];
  const lamp = new T.Mesh(new T.SphereGeometry(5.4, 10, 7), new T.MeshBasicMaterial({ color: 0xfff481 }));
  const buoy=signalPost();
  const signals=[buoy,buoy.clone(),buoy.clone()];
  scene.add(...towers,...reefs,...signals,lamp);
  let bearing = 0;
  let last = -1;
  return {
    draw(view: VoyageView, snapshot = false) {
      if (gl.isContextLost()) return false;
      const { ship: pos, heading, docked, ports, delivered, time, reducedMotion } = view;
      const w = snapshot ? frameWidth : Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio));
      const h = snapshot ? frameHeight : Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio));
      if (!w || !h) return false;
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
      towers.forEach((t, i) => {
        t.visible = (i !== delivered || !docked)&&(!view.escort||Math.hypot(ports[i].x-pos.x,ports[i].y-pos.y)>26);
        place(t, ports[i]);
        t.rotation.y = i % 2 ? -.53 : .48;
      });
      lamp.visible = delivered < 3&&(!view.escort||view.buoys[delivered].lit);
      if (lamp.visible) place(lamp, ports[delivered + 1], 40);
      reefs.forEach((r, i) => {
        place(r, view.reefs[i]);
        r.rotation.y = .6 + .4 * i;
        r.scale.setScalar(view.reefs[i].radius / 32);
      });
      signals.forEach((signal,i)=>{
        const mark=view.buoys[i];
        signal.visible=!view.escort&&!!mark && (i===delivered||mark.lit) && Math.hypot(mark.x-pos.x,mark.y-pos.y)>25;
        if(!signal.visible)return;
        const drift=reducedMotion||snapshot?0:Math.sin(time*2.6+i);
        place(signal,mark,drift*.95);
        signal.rotation.z=drift*.08;
        signal.scale.setScalar(mark.lit?.78:1);
      });
      const delta = heading - bearing;
      if (reducedMotion || last < 0 || time < last) bearing = heading;
      else bearing += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, 16 * (time - last));
      last = time;
      ship.scale.setScalar(docked ? 7.8 : 5.9);
      ship.rotation.set(Math.sin(time * 2.9) * .046, bearing, Math.sin(time * 2.4) * .067, 'YXZ');
      place(ship, pos, -5 + Math.sin(time * 2.2) * 1.4);
      renderer.render(scene, camera);
      return true;
    },
    dispose() {
      release(scene);
      renderer.dispose();
    }
  };
}
