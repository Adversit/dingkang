import {
  CanvasTexture, MeshPhysicalMaterial, Mesh, SRGBColorSpace, RepeatWrapping, type BufferGeometry,
} from 'three';
import { vessel } from './vessel';
import { canvas, inscription, pattern } from './painting';
import type { Recipe } from './recipe';

export type Pottery = Mesh<BufferGeometry, [MeshPhysicalMaterial, MeshPhysicalMaterial]>;

function wrap(image: HTMLCanvasElement, color: boolean) {
  const map = new CanvasTexture(image);
  map.wrapS = RepeatWrapping;
  map.anisotropy = 4;
  if (color) map.colorSpace = SRGBColorSpace;
  return map;
}

// The gold pigment is reflective. The blue ground stays dielectric under a thin clear glaze.
function channels(source: HTMLCanvasElement) {
  const c = canvas(1024, 512);
  c.drawImage(source, 0, 0, c.canvas.width, c.canvas.height);
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const raw = pixels.data;
  for (let i = 0; i < raw.length; i += 4) {
    const strength = Math.min(1, Math.max(0, (raw[i] - raw[i+2] - 40) / 75))
      * Math.min(1, Math.max(0, (raw[i+1] - 105) / 54));
    raw[i] = 255;
    raw[i+1] = 70 + 17 * strength + 4 * Math.sin(i * .031);
    raw[i+2] = strength * 224;
  }
  c.putImageData(pixels, 0, 0);
  return c.canvas;
}

const china = {
  midnight: ['#eabe6e','#0a284a','#315374','#cad5d7'],
  snow: ['#b88641','#164778','#b9d8de','#f6faf7'],
  jade: ['#ecc67e','#13564f','#63aa9e','#b4dfca'],
};

// Interior is a separate material, with gold just inside the rim and porcelain at the bottom.
function inner(recipe: Recipe, painting: HTMLCanvasElement) {
  const c = canvas(1024,512);
  const [edge,inner,tone,base] = china[recipe.glaze];
  const tint = c.createLinearGradient(0,0,0,512);
  tint.addColorStop(0,edge);
  tint.addColorStop(.014,edge);
  tint.addColorStop(.016,inner);
  tint.addColorStop(.045,tone);
  tint.addColorStop(.9,base);
  tint.addColorStop(1,inner);
  c.fillStyle=tint;
  c.fillRect(0,0,1024,512);
  if (recipe.shape === 'bowl') {
    c.save();
    c.translate(1024,0);
    c.scale(-1,1);
    c.drawImage(painting,0,55,2048,809,0,24,1024,216);
    c.restore();
    c.fillStyle=edge;
    c.fillRect(0,20,1024,4);
    c.fillRect(0,238,1024,4);
    c.fillRect(0,249,1024,1);
  }
  return wrap(c.canvas,true);
}

function surface(recipe: Recipe): Pottery['material'] {
  const sheet = pattern(recipe);
  const orm = wrap(channels(sheet), false);
  const inside = inner(recipe, sheet);
  inscription(sheet.getContext('2d')!,recipe);
  const map = wrap(sheet, true);
  return [
    new MeshPhysicalMaterial({
      map, metalness:1, roughness:1, metalnessMap:orm, roughnessMap:orm,
      clearcoat:.51, clearcoatRoughness:.21, ior:1.48,
    }),
    new MeshPhysicalMaterial({map:inside,roughness:.29,metalness:.02,clearcoat:.4,clearcoatRoughness:.16}),
  ];
}

function dispose(material: Pottery['material']) {
  for (const finish of material) {
    finish.map?.dispose();
    finish.roughnessMap?.dispose();
    finish.dispose();
  }
}

export function makePottery(recipe:Recipe): Pottery {
  return new Mesh(vessel(recipe.shape,recipe.lens.notes),surface(recipe));
}

export function retune(mesh:Pottery, before:Recipe, recipe:Recipe) {
  const next=recipe.lens;
  const prev=before.lens;
  const different=before.shape !== recipe.shape;
  if (different || next.notes !== prev.notes) {
    const geometry = vessel(recipe.shape,next.notes);
    mesh.geometry.dispose();
    mesh.geometry=geometry;
  }
  if (different || before.glaze!==recipe.glaze || prev.x!==next.x || prev.y!==next.y) {
    const finishes=surface(recipe);
    dispose(mesh.material);
    mesh.material=finishes;
  } else if (next.notes!==prev.notes) {
    const map = mesh.material[0].map!;
    const sheet=map.image as HTMLCanvasElement;
    inscription(sheet.getContext('2d')!,recipe);
    map.needsUpdate=true;
  }
}

export function release(mesh:Pottery) {
  dispose(mesh.material);
  mesh.geometry.dispose();
}
