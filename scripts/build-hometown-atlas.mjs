// Google Earth Pro exhibition. The two exported maps share the exact road layers.
import {zipSync} from 'three/addons/libs/fflate.module.js';
import {roadLayers} from './build-hometown-earth.mjs';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {checkBuildings,journey} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {buildingProfile} from '../public/apps/xilizhuang-koutou/fair/geo-buildings.mjs';
import {coordinates,surveyOrigin} from '../public/apps/xilizhuang-koutou/fair/geo-reference.mjs';

const project=point=>coordinates(point,surveyOrigin).join(',');

// Colours are ABGR. The translucent faces let people compare against their own base imagery.
const styles=[
  ['streets','村镇道路','f5fff6be',1.6],
  ['estimated','屋顶 · 遥感估高','ff88d3ff',.8,'866bb5ff'],
  ['missing','屋顶 · 缺少高度','ffefdaa0',1,'5cdac578'],
  ['review','待核对 · 压路、临水或细碎','ffbf87ff',1.5,'48bf87ff'],
];

function layerStyle([id,,stroke,width,fill]){
  const area=fill?`<PolyStyle><color>${fill}</color></PolyStyle>`:'';
  return `<Style id="${id}-ink"><LineStyle><color>${stroke}</color><width>${width}</width></LineStyle>${area}</Style>`;
}

// Parts of a MultiPolygon may not overlap, even when the source roofs do.
// Sweep west to east. Keep the originals as separate features within one toggle.
function disjoint(items){
  const parts=[];
  for(const item of items.sort((a,b)=>a.left-b.left)){
    let chosen=parts.find(part=>{
      part.active=part.active.filter(box=>box.right>=item.left);
      return part.active.every(box=>box.top<item.bottom||box.bottom>item.top);
    });
    if(!chosen){
      chosen={active:[],geometries:[]};
      parts.push(chosen);
    }
    chosen.active.push(item);
    chosen.geometries.push(item.xml);
  }
  return parts.map(part=>part.geometries);
}

function folder([id,title],items){
  const parts=id==='streets'?[items]:disjoint(items);
  const marks=parts.map((shapes,i)=>{
    const label=parts.length===1?title:title+' · '+(i+1)+'/'+parts.length;
    return `<Placemark><name>${label}</name>
      <styleUrl>#${id}-ink</styleUrl>
      <MultiGeometry>${shapes.join('\n')}</MultiGeometry>
    </Placemark>`;
  });
  return `<Folder id="${id}"><name>${title} · ${items.length}</name>${marks.join('\n')}</Folder>`;
}

function street({a,b,index,way}){
  if(!Number.isSafeInteger(way)||way<=0)throw Error('路网编号缺失');
  const start=project([a.x,a.y]),end=project([b.x,b.y]);
  if(start===end)throw Error('路网出现零长度边');
  return `<LineString id="edge-${way}-${index}"><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>${start} ${end}</coordinates></LineString>`;
}

function polygon(f,elevated){
  if(!Number.isSafeInteger(f.id)||!Number.isSafeInteger(f.part))throw Error('建筑编号缺失');
  const key=(f.source==='supplement'?'east-':'primary-')+f.id+'-'+f.part;
  const mode=elevated?'<extrude>1</extrude><altitudeMode>relativeToGround</altitudeMode>':'<altitudeMode>clampToGround</altitudeMode>';
  // Both sources have positive winding in the game's east/south coordinates.
  // Reverse when projecting into the east/north plane. Close the ring exactly once.
  const xy=f.points.map(p=>coordinates(p,surveyOrigin)).reverse();
  const x=xy.map(([lon])=>Number(lon)), y=xy.map(([,lat])=>Number(lat));
  const ring=xy.map(p=>p.join(',')+(elevated?','+f.estimatedHeightM:''));
  if(new Set(ring).size!==ring.length)throw Error('投影使轮廓重叠 '+key);
  ring.push(ring[0]);
  const xml=`<Polygon id="${key}">${mode}<outerBoundaryIs><LinearRing><coordinates>${ring.join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
  return {xml,left:Math.min(...x),right:Math.max(...x),bottom:Math.min(...y),top:Math.max(...y)};
}

// Each shot targets a real route node. Pull up over the bends, then turn north into town.
// [index, seconds, range in metres, tilt, heading].
const shots=[
  [0,3,1560,26,20], [0,4,395,56,56], [14,4,446,55,66],
  [28,4,690,49,82], [42,5,820,48,76], [63,5,720,52,68],
  [84,5,970,43,75], [98,4,770,48,65], [105,4,712,45,33],
  [119,4,510,55,8], [126,4,515,50,0], [126,5,2750,16,0],
];
function tour(stops){
  const moves=shots.map(([index,seconds,range,tilt,heading],i)=>{
    const {x,z}=stops[index];
    const [lon,lat]=coordinates([x,z],surveyOrigin);
    return `<gx:FlyTo><gx:duration>${seconds}</gx:duration><gx:flyToMode>${i?'smooth':'bounce'}</gx:flyToMode>
      <LookAt><longitude>${lon}</longitude><latitude>${lat}</latitude>
        <heading>${heading}</heading><tilt>${tilt}</tilt><range>${range}</range><altitudeMode>clampToGround</altitudeMode>
      </LookAt></gx:FlyTo>`;
  });
  return `<gx:Tour><name>随乡路到口头镇</name><gx:Playlist>
    ${moves.join('\n')}
    <gx:Wait><gx:duration>2</gx:duration></gx:Wait>
  </gx:Playlist></gx:Tour>`;
}

export function buildAtlas(roads,main,extra){
  if(roads.edges.length!==891||roads.nodes.length!==871||roads.ways.length!==44)throw Error('路网快照已变');
  const route=roadLayers(roads);
  const world=createWorld(roads);
  if(main.version!=='3d-globfp-2282-v4'||extra.baseVersion!==main.version||
     extra.version!=='overture-2026-12-16.0-00478'||main.buildings.length!==2963||extra.buildings.length!==1120){
    throw Error('建筑图层已变，请复核来源与许可。');
  }
  const groups={streets:world.edges.map(street),estimated:[],missing:[],review:[]};
  for(const layer of [main,extra]){
    for(const f of checkBuildings(layer,world)){
      if(f.heightM!==null)throw Error('实测高度数据需单独分层');
      const {review,schematic}=buildingProfile(f);
      const type=review?'review':schematic?'missing':'estimated';
      groups[type].push(polygon(f,type==='estimated'));
    }
  }
  const xml=`<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <name>行唐 · 西李庄村到口头镇</name>
  <open>1</open>
  <description>双击「随乡路到口头镇」播放导览。开关各图层对照街巷和屋顶。橙线是公开路网推算的 5.32 公里候选线，蓝线为口头水库外岸。仅供展示，非导航。
金色按遥感估高拉伸。浅蓝为缺高度轮廓，玫红为待核对平面。轮廓约取自 2020 年，存在遗漏、错位和楼群合并。没有实地测高。
道路、水库和派生数据库 © OpenStreetMap contributors · Geofabrik 河北 2026-12-01 · ODbL 1.0
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/
地名参考 GeoNames 8562082、1804712。建筑轮廓与估高由 Che 等 (2025) 3D-GloBFP v4 提供，补层为 Overture Maps Foundation 2026-12-16 的 Shi 等 (2023) 东亚建筑数据。原始署名和 CC BY 4.0 保留。
https://doi.org/10.6084/m9.figshare.28904453.v4
https://doi.org/10.5281/zenodo.8174931
https://docs.overturemaps.org/attribution/
https://creativecommons.org/licenses/by/4.0/
转换：筛选去重，反投影至 WGS84，按轮廓、压路与压水标记分层，估高相对地面。源数据和处理说明：
https://github.com/Adversit/dingkang/tree/main/public/apps/xilizhuang-koutou/data</description>
  ${route.view}
  ${route.styles}
  ${styles.map(layerStyle).join('\n')}
  ${tour(journey(world).stops)}
  ${styles.map(row=>folder(row,groups[row[0]])).join('\n')}
${route.folders}
</Document>
</kml>
`;
  return Buffer.from(zipSync({'doc.kml':Buffer.from(xml)},{mtime:new Date(1980,0,1),level:6}));
}
