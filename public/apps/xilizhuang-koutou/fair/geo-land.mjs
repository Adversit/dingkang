import * as T from 'three';

// All materials use the same 12 km crop as the DEM. Small marks represent vegetation,
// crop rows and light, not measured tree positions or property boundaries.
const size=1200;
const code = `
uniform sampler2D acreage;
uniform float pixelMetres;
uniform float clock;
varying vec3 ground;
float hash21(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),u.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),u.x),u.y);
}
vec3 pasture() {
  vec2 p=ground.xz;
  vec2 uv=(p+vec2(3900.,8400.))/12000.;
  float moist=noise(p*.0073);
  float detail=noise(p*.097);
  float dapple=noise(p*.029);
  // The lake uses its OSM shoreline. Smooth only the material transitions.
  vec4 classes=texture2D(acreage,uv);
  vec3 covers=texture2D(acreage,uv+(vec2(dapple,detail)-.5)*.00051).rgb;
  vec3 meadow=mix(vec3(.181,.298,.104),vec3(.51,.534,.181),.15+moist*.75);
  vec3 canopy=mix(vec3(.058,.172,.089),vec3(.234,.326,.093),dapple*.6+moist*.4);
  vec3 town=mix(vec3(.34,.309,.255),vec3(.75,.664,.512),dapple*.3+.65*detail);
  vec2 c=mat2(.966,.259,-.259,.966)*p;
  vec2 belt=floor(c/vec2(237.,142.));
  vec2 bed=mix(c,c.yx,step(.675,hash21(belt)));
  vec2 grid=bed/vec2(118.5,28.4)+hash21(belt.yx);
  float tone=hash21(floor(grid));
  vec3 crop=mix(vec3(.214,.332,.081),vec3(.63,.46,.081),tone);
  crop=mix(crop,vec3(.75,.596,.253),smoothstep(.76,1.,tone));
  float fieldEdge=min(fract(grid.x)*118.5,fract(grid.y)*28.4);
  float fade=1.-smoothstep(1.9,5.3,pixelMetres);
  float corn=cos(4.06*bed.y)*.022*clamp(1.-pixelMetres*1.9,0.,1.);
  crop*=.83+.29*moist+corn;
  crop*=1.-.23*(1.-smoothstep(.1,1.35,fieldEdge))*fade;
  float rise=smoothstep(239.,365.,ground.y);
  vec3 rock=mix(vec3(.223,.306,.194),vec3(.36,.32,.236),rise);
  vec3 paint=mix(meadow,rock,rise);
  paint=mix(paint,crop,covers.g);
  paint=mix(paint,canopy,covers.r);
  paint=mix(paint,town,covers.b);
  float slope=dot(normalize(cross(dFdx(ground),dFdy(ground))),vec3(-.475,.64,.61));
  paint*=clamp(1.+(slope-.64)*1.14,.56,1.32);
  paint*=.81+.14*moist+.15*dapple+.09*detail;
  float fleck=hash21(floor(p*1.39));
  paint*=1.+(fleck-.5)*.083*fade;
  if(classes.a>.001){
    vec2 stretch=p*vec2(.004,.018);
    float light=noise(stretch+vec2(0.,.042*clock));
    float wave=noise(stretch*vec2(3.,5.)+vec2(.1*clock,-.23*clock));
    float sparkle=noise(stretch*vec2(16.,51.)+vec2(.63*clock,-.7*clock));
    float shimmer=smoothstep(.72,.93,mix(wave,sparkle,.25*fade));
    float line=sin(p.y*.079+6.1*light+clock*.72+1.3*wave);
    float gloss=(.5+.5*line)*smoothstep(.38,.9,light);
    vec3 water=mix(vec3(.016,.124,.171),vec3(.062,.292,.278),noise(p*.0011));
    water+=.046*(light-.24)+.005*line;
    water+=vec3(.48,.418,.29)*shimmer*gloss;
    water+=vec3(.151,.268,.182)*(1.-classes.a);
    paint=mix(paint,water,smoothstep(.055,.64,classes.a));
  }
  return paint;
}
`;

export function acreage(world,cover) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.setTransform(.1,0,0,.1,390,840);
  ctx.beginPath();
  for(const ring of world.data.reservoir.rings) {
    ctx.moveTo(...ring[0]);
    for(const pt of ring)ctx.lineTo(...pt);
    ctx.closePath();
  }
  ctx.fill('evenodd');
  const lake=ctx.getImageData(0,0,size,size).data;
  const mask=new Uint8Array(size*size*4);
  for(let i=0;i<cover.length;i++){
    const c=cover[i];
    const off=4*i;
    mask[off]=c===10?255:0;
    mask[off+1]=c===40?255:0;
    mask[off+2]=c===50?255:c===60?116:0;
    // The reservoir outline is authoritative within its extent. Minor satellite
    // water patches outside it keep their original WorldCover footprint.
    const x=i%size,z=Math.floor(i/size);
    const local=x>=370&&x<842&&z>=296&&z<664;
    mask[off+3]=local?lake[off+3]:c===80?255:0;
  }
  const map=new T.DataTexture(mask,size,size,T.RGBAFormat);
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function terrainMesh(world,cover,elevation) {
  const geo=new T.PlaneGeometry(12000,12000,400,400);
  geo.rotateX(-Math.PI/2);
  geo.translate(2100,0,-2400);
  const positions=geo.getAttribute('position');
  for(let i=0;i<elevation.length;i++)positions.setY(i,elevation[i]/10);
  return paintTerrain(world,cover,geo);
}

export function paintTerrain(world,cover,geo) {
  const texture=acreage(world,cover);
  geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial();
  const pixelMetres={value:3},clock={value:0};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{pixelMetres,clock,acreage:{value:texture}});
    shader.vertexShader='varying vec3 ground;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nground=position;');
    shader.fragmentShader=code+shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=pasture();');
  };
  const base=new T.Mesh(geo,material);
  base.name='Copernicus DSM';
  base.receiveShadow=true;
  return {base,texture,paint(mpp,time){pixelMetres.value=mpp;clock.value=time;}};
}

const metres={primary:9,tertiary:6.2,unclassified:4.4,service:3.7};

// Subdivide the road ribbons and sample both verges on the terrain. Game collision
// radii are intentionally much wider than their illustrated lane widths.
export function roadStrips(world,groundAt) {
  const kinds=new Map(world.data.ways);
  const positions=[],colors=[],indices=[];
  const clay=new T.Color('#ad7953'),bone=new T.Color('#f6e6c8');
  const paving=new T.Color('#d9c097'),stripe=new T.Color('#fff4c9');
  function point(x,z,lift,color) {
    positions.push(x,groundAt(x,z)+lift,z);
    colors.push(color.r,color.g,color.b);
  }
  for(const edge of world.edges) {
    const {a,b,length,way}=edge;
    if(length<.02) continue;
    const major=kinds.get(way);
    const r=metres[major]/2,count=Math.max(1,Math.ceil(length/4));
    const dx=(b.x-a.x)/length,dz=(b.y-a.y)/length;
    const colorsAt=[clay,major==='primary'?paving:bone,major==='primary'?stripe:bone,major==='primary'?paving:bone,clay];
    for(let i=0;i<=count;i++){
      const at=i===0?-.38:i===count?length+.38:i*length/count;
      const offset=positions.length/3;
      const across=[-r-.68,-r,0,r,r+.68];
      for(let k=0;k<5;k++) {
        const x=a.x+dx*at-dz*across[k],z=a.y+dz*at+dx*across[k];
        point(x,z,.24,colorsAt[k]);
        if(i&&k){
          const n=offset+k;
          indices.push(n-6,n-1,n-5,n-5,n-1,n);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const road=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  geometry.computeVertexNormals();
  road.receiveShadow=true;
  return road;
}
