import * as T from 'three';

// Surface details are drawn at runtime. UVs on the geometry carry the true roof direction.
function pattern(name, height, paint) {
  const width = 256;
  const bytes = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const rgb = paint(x, y);
      const grain = ((x * 67 + y * 331 + x * y * 7) % 11) - 5;
      for (let k = 0; k < 3; k++) bytes[offset + k] = Math.max(0, Math.min(255, rgb[k] + grain));
      bytes[offset + 3] = 255;
    }
  }
  const map = new T.DataTexture(bytes, width, height);
  map.name = name;
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 2;
  map.needsUpdate = true;
  return map;
}

function tile(x, y) {
  // Rounded ceramic pans, offset short courses, shadow at the eave, a sunlit ridge.
  if (y >= 128) {
    // Muted mineral finish and thin seams on the village's level roofs.
    const seam = x % 22;
    const value = y === 128 || y === 255 ? 239 : seam === 0 ? 165 : seam === 1 ? 249 : 224 + (x + y) % 7;
    return [value, value, value];
  }
  const column = Math.floor(x / 16);
  const t = (x % 16) / 16;
  const course = (y + (column % 2) * 2) % 10;
  const gleam = 14 * Math.sin(t * Math.PI * 2);
  const mottling = ((Math.floor(x / 16) * 19 + Math.floor(y / 10) * 73) % 13) - 6;
  let value = 222 + gleam + mottling + course;
  if (course === 0) value -= 32;
  if (t < .125) value -= 34;
  if (y < 4) value = y === 3 ? 237 : 164;
  if (y >= 120) value = y <= 121 ? 112 : x % 24 <= 2 ? 190 : 233 + (y - 120) * 3;
  return [value, value, value];
}

function facade(x, level) {
  const unit = Math.floor(x / 64);
  const y = level % 128;
  const dx = Math.abs(x % 64 - 32);
  const wide = unit === 2 ? 19 : unit === 3 ? 11 : 14;
  if (level < 128 && unit === 1) {
    if (dx <= 26 && y >= 93 && y <= 100) return y === 100 ? [222, 179, 132] : [103, 73, 52];
    if (dx <= 22 && y < 96) {
      if (dx >= 17 || y >= 89) return [120, 81, 60];
      if (y < 10) return [178, 171, 155];
      if (dx >= 14 || y >= 83) return [176, 53, 32];
      if (y > 73) return dx % 5 <= 1 ? [184, 130, 89] : [55, 72, 78];
      if ((dx - 3) ** 2 + (y - 37) ** 2 <= 4) return [243, 182, 74];
      if (dx < 1 || y === 70 || y === 28) return [78, 44, 34];
      return dx % 4 === 0 ? [111, 55, 36] : [138, 71, 44];
    }
  }
  if (y >= 119) return y >= 124 ? [113, 93, 76] : [192, 166, 139];
  if (level < 16) {
    const joint = (x + (y < 8 ? 0 : 9)) % 19 === 0 || y === 8;
    return joint ? [132, 132, 125] : [175, 177, 174];
  }
  if (dx < wide + 4 && y >= 32 && y <= 99) {
    if (y < 36) return [161, 148, 138];
    if (y < 40 || y >= 96) return [226, 217, 203];
    if (dx >= wide || y < 45 || y > 91) return [125, 101, 81];
    if (dx < 1.6 || y === 78 || y === 79 || (unit === 2 && dx === 11)) return [199, 174, 146];
    const glint = y > 76 ? -9 : Math.floor((y - 44) * 1.1);
    if (unit === 3) return [208 + glint, 160 + glint, 98 + glint];
    return unit === 1 ? [100 + glint, 132 + glint, 149 + glint] : [77 + glint, 112 + glint, 136 + glint];
  }
  if (y > 108) return [219, 216, 208];
  const line = y % 9 === 1 || (x + (y % 18 > 9 ? 8 : 0)) % 19 === 1;
  return line ? [233, 228, 221] : [252, 251, 250];
}

export function buildingMaterials() {
  const wall = new T.MeshLambertMaterial({vertexColors: true, map: pattern('Plaster and joinery', 512, facade)});
  const roof = new T.MeshLambertMaterial({vertexColors: true, map: pattern('Ceramic tiles', 256, tile)});
  const surface = new T.MeshLambertMaterial({
    vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  return {wall, roof, surface};
}
