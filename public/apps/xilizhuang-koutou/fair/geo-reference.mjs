// Inverse of project() in scripts/build-xilizhuang-map.py. Local z increases southward.
export const surveyOrigin = [114.3404406, 38.5955602];
const metresPerDegree = 111320;

export function coordinates([x,z], origin) {
  if (origin?.[0] !== surveyOrigin[0] || origin[1] !== surveyOrigin[1]) {
    throw new RangeError('地图投影原点改变，请重新核对。');
  }
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x)>=10000 || Math.abs(z)>=10000) {
    throw new RangeError('坐标不在行唐局部地图范围内。');
  }
  const lon = origin[0] + x / (metresPerDegree * Math.cos(origin[1] * Math.PI / 180));
  const lat = origin[1] - z / metresPerDegree;
  return [lon.toFixed(7),lat.toFixed(7)];
}

export function mapsUrl(origin, {x,z}, layer, zoom) {
  if (!['terrain','satellite'].includes(layer) || !Number.isFinite(zoom)) {
    throw new RangeError('请选择卫星图或地形图以及有效的层级。');
  }
  const [lon,lat] = coordinates([x,z],origin);
  const level = Math.min(layer==='terrain'?14:20, Math.max(12,Math.round(zoom)));
  const query = new URLSearchParams({
    api:'1', map_action:'map', center:lat+','+lon, basemap:layer, zoom:String(level),
  });
  return 'https://www.google.com/maps/@?'+query;
}

export function crossings(world,path) {
  return path.stops.map((stop,i)=>({...stop,i})).filter(({i})=>
    i===0 || i===world.route.length-1 || world.route[i].links.length>=3);
}
