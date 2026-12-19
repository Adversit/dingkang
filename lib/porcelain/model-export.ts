import {
  BufferGeometry, CanvasTexture, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  type Material, type Texture,
} from 'three';

function surface(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (!position?.count || !index?.count || index.count % 3) {
    throw new Error('请先生成完整的瓷器模型。');
  }
  return { position, index };
}

// UV splits are welded by exact position only. Refuse open boundaries, repeated
// faces, inconsistent winding and collapsed triangles before writing the STL.
function verifyShell(geometry: BufferGeometry) {
  const { position, index } = surface(geometry);
  const ids = new Uint32Array(position.count);
  const unique = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const key = position.getX(i) + ',' + position.getY(i) + ',' + position.getZ(i);
    if (!unique.has(key)) unique.set(key, i);
    ids[i] = unique.get(key)!;
  }
  const edges = new Map<number, number>();
  let open = 0;
  function edge(a: number, b: number) {
    const key = Math.min(a, b) * position.count + Math.max(a, b);
    const direction = a < b ? 1 : -1;
    const other = edges.get(key);
    if (other === undefined) {
      edges.set(key, direction);
      open++;
    } else {
      if (other !== -direction) throw new Error('器壁有重复面或不一致的朝向。');
      edges.set(key, 0);
      open--;
    }
  }
  let volume6 = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = ids[index.getX(i)];
    const b = ids[index.getX(i + 1)];
    const c = ids[index.getX(i + 2)];
    const x = position.getX(a), y = position.getY(a), z = position.getZ(a);
    const bx = position.getX(b) - x, by = position.getY(b) - y, bz = position.getZ(b) - z;
    const cx = position.getX(c) - x, cy = position.getY(c) - y, cz = position.getZ(c) - z;
    const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
    if (!(nx * nx + ny * ny + nz * nz > 0)) throw new Error('器壁存在无效或退化的三角面。');
    volume6 += x * nx + y * ny + z * nz;
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  if (open || !Number.isFinite(volume6) || volume6 <= 0) throw new Error('器壁没有闭合，无法导出实体。');
}

export async function stl(geometry: BufferGeometry): Promise<Blob> {
  verifyShell(geometry);
  const { STLExporter } = await import('three/addons/exporters/STLExporter.js');
  const body = new Mesh(geometry);
  // The exporter reads matrixWorld. Use an exact axis swap to keep contact at Z=0.
  body.matrixWorld.set(
    1000, 0, 0, 0,
    0, 0, -1000, 0,
    0, 1000, 0, 0,
    0, 0, 0, 1,
  );
  const binary = new STLExporter().parse(body, { binary: true });
  const header = new TextEncoder().encode('Music porcelain | millimeters (mm) | Z up');
  new Uint8Array(binary.buffer, 0, header.length).set(header);
  return new Blob([binary.buffer], { type: 'model/stl' });
}

// Capture the selected artwork before awaiting the exporter. Copy pixels and UV
// settings only, leaving names, userData and the stage environment behind.
function glaze(source: Material, textures: Map<Texture, CanvasTexture>): MeshPhysicalMaterial {
  if (!(source instanceof MeshStandardMaterial)) throw new Error('需要带有釉面参数的标准或物理材质。');
  function map(texture: Texture | null) {
    if (!texture) return null;
    const existing = textures.get(texture);
    if (existing) return existing;
    const image = texture.image as HTMLCanvasElement;
    if (!image?.width || !image.height) throw new Error('釉面纹理尚未准备好，请稍后再试。');
    const copy = document.createElement('canvas');
    copy.width = image.width;
    copy.height = image.height;
    const context = copy.getContext('2d');
    if (!context) throw new Error('无法复制釉面纹理，请先保存实体模型。');
    context.drawImage(image, 0, 0);
    const result = new CanvasTexture(copy);
    result.colorSpace = texture.colorSpace;
    result.flipY = texture.flipY;
    result.wrapS = texture.wrapS;
    result.wrapT = texture.wrapT;
    result.offset.copy(texture.offset);
    result.repeat.copy(texture.repeat);
    result.rotation = texture.rotation;
    textures.set(texture, result);
    return result;
  }

  const material = new MeshPhysicalMaterial({
    color: source.color, map: map(source.map),
    metalness: source.metalness, metalnessMap: map(source.metalnessMap),
    roughness: source.roughness, roughnessMap: map(source.roughnessMap),
  });
  if (source instanceof MeshPhysicalMaterial) {
    material.clearcoat = source.clearcoat;
    material.clearcoatRoughness = source.clearcoatRoughness;
    material.ior = source.ior;
    material.specularIntensity = source.specularIntensity;
    material.specularColor.copy(source.specularColor);
  }
  return material;
}

export async function glb(mesh: Mesh): Promise<Blob> {
  const { position, index } = surface(mesh.geometry);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', position);
  for (const attribute of ['normal', 'uv']) {
    const data = mesh.geometry.getAttribute(attribute);
    if (data?.count !== position.count) throw new Error('请先生成带有法线和纹理坐标的器型。');
    geometry.setAttribute(attribute, data);
  }
  geometry.setIndex(index);
  const textures = new Map<Texture, CanvasTexture>();
  const source = mesh.material;
  let material: MeshPhysicalMaterial | MeshPhysicalMaterial[];
  if (Array.isArray(source)) {
    const groups = mesh.geometry.groups;
    if (groups.length !== 2 || source.length !== 2) throw new Error('请提供器身与内壁两组釉面。');
    for (const group of groups) geometry.addGroup(group.start, group.count, group.materialIndex);
    material = source.map(m => glaze(m, textures));
  } else {
    material = glaze(source, textures);
  }
  const body = new Mesh(geometry, material);
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const binary = await new GLTFExporter().parseAsync(body, { binary: true });
  if (!(binary instanceof ArrayBuffer)) throw new Error('数字模型未能写入 GLB。');
  return new Blob([binary], { type: 'model/gltf-binary' });
}
