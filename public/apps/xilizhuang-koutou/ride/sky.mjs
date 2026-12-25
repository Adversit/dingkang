import * as T from 'three';

// Sample the horizon of the shipped 30 m DEM from stations along the route.
// The scrolling texture contains two elevation angles per bearing, never a panorama.
function ridgeTable(path,groundAt) {
  const count=256,rows=Math.ceil(path.length/65)+1;
  const data=new Uint8Array(count*rows*4);
  for(let i=0;i<rows;i++){
    const {x,z}=path.locate(i/(rows-1)*path.length);
    const y=groundAt(x,z)+3;
    for(let j=0;j<count;j++){
      const bearing=j/count*Math.PI*2;
      const dx=Math.sin(bearing),dz=Math.cos(bearing);
      let far=-.02,mid=-.02;
      for(let d=200;d<8800;d+=Math.max(36,d*.047)){
        const sx=x+dx*d,sz=z+dz*d;
        if(sx< -3900||sx>8100||sz< -8400||sz>3600)break;
        const value=(groundAt(sx,sz)-y)/d;
        if(d<1450)mid=Math.max(mid,value);
        else far=Math.max(far,value);
      }
      const idx=4*(i*count+j);
      data[idx]=Math.min(255,Math.round((mid+.02)*800));
      data[idx+1]=Math.min(255,Math.round((far+.02)*800));
      data[idx+3]=255;
    }
  }
  const texture=new T.DataTexture(data,count,rows);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.wrapS=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

export function skyDome(path,groundAt) {
  const ridges=ridgeTable(path,groundAt);
  const progress={value:0},time={value:0},phase={value:0};
  const sun=new T.Vector3(.84,.293,-.57).normalize();
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{progress,time,phase,sun:{value:sun},ridges:{value:ridges}},
    vertexShader:`varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec3 ray;
    uniform vec3 sun;
    uniform float progress;
    uniform float time,phase;
    uniform sampler2D ridges;
    float seed(vec2 p){
      vec3 q=fract(p.xyx*vec3(.103,.1199,.101));
      q+=dot(q,q.zxy+33.33);
      return fract((q.x+q.z)*q.y);
    }
    float noise(vec2 p){
      vec2 d=floor(p),a=fract(p);a=a*a*(3.-2.*a);
      return mix(mix(seed(d),seed(d+vec2(1.,0.)),a.x),mix(seed(d+vec2(0.,1.)),seed(d+1.),a.x),a.y);
    }
    float white(vec2 p){
      return noise(p)*.55+noise(p*2.46+8.6)*.25+noise(p*5.78)*.14+noise(p*16.)*.06;
    }
    void main(){
      vec3 d=normalize(ray);
      float gold=smoothstep(0.,.54,phase),blue=smoothstep(.53,1.,phase);
      vec3 orb=normalize(vec3(sun.x,.288-.224*gold+.214*blue,sun.z));
      float s=dot(orb,d);
      float warmth=pow(max(s,0.),6.);
      vec3 h=mix(vec3(1.,.787,.506),vec3(1.,.653,.292),warmth);
      h=mix(h,vec3(1.1,.335,.105),gold);
      h=mix(h,vec3(.093,.071,.22),blue);
      vec3 top=mix(vec3(.14,.579,.88),vec3(.176,.162,.47),gold);
      vec3 col=mix(h,mix(top,vec3(.006,.022,.079),blue),smoothstep(-.03,.40,d.y));
      col=mix(col,mix(vec3(.032,.237,.606),vec3(.001,.005,.042),gold),smoothstep(.24,.95,d.y));
      float glow=max(0.,s);
      col+=vec3(1.,.537,.212)*(.15*pow(glow,8.)+.55*pow(glow,54.)+.3*pow(glow,460.));
      col=mix(col,vec3(2.,1.92,1.15),smoothstep(.99865,.99894,s));
      if(blue>.001){
        vec2 uv=vec2(atan(d.x,d.z),asin(d.y))*91.;
        vec2 cell=floor(uv);
        float light=seed(cell);
        vec2 pixel=fract(uv)-.23-vec2(seed(cell+52.),seed(cell-121.))*.54;
        float radius=length(pixel);
        float stars=exp(-radius*radius*97.)*smoothstep(.959,.999,light);
        vec3 dusk=col*.44+vec3(.064,.14,.286)*pow(glow,32.);
        dusk+=vec3(1.,.928,.71)*smoothstep(.9994,.99956,s);
        dusk+=vec3(.94,.751,.43)*stars*(.8+.18*cos(light*411.+time*1.56));
        col=mix(col,dusk,blue);
      }
      if(d.y>.037){
        vec2 p=d.xz/(.16+d.y)*vec2(1.63,2.18)+vec2(time*.013,14.4);
        float field=white(p);
        float mask=smoothstep(.49,.627,field)*smoothstep(.045,.16,d.y);
        vec3 cloud=mix(vec3(.773,.72,.678),vec3(1.1,1.01,.872),smoothstep(.52,.68,field));
        cloud+=vec3(.183,.051,.013)*warmth;
        cloud=mix(cloud,vec3(1.03,.473,.253)*(.43+.69*field),gold);
        cloud=mix(cloud,vec3(.039,.051,.111),blue);
        col=mix(col,cloud,mask*(.93-blue*.5));
      }
      float a=atan(d.x,d.z)/6.283185307;
      vec2 span=vec2(textureSize(ridges,0));
      vec2 uv=vec2(a+.5/span.x,progress*(1.-1./span.y)+.5/span.y);
      vec2 elev=texture2D(ridges,uv).rg*(255./800.)-.02;
      float ridge=elev.y*1.6+.006;
      float near=elev.x*1.3-.004;
      float earth=1.-smoothstep(-.015,.056,d.y);
      vec3 layer=mix(vec3(.415,.525,.558),h,.29+earth*.43);
      col=mix(col,layer,1.-smoothstep(ridge-.002,ridge+.001,d.y));
      col=mix(col,mix(vec3(.27,.4,.4),h,.3+earth*.43),1.-smoothstep(near-.002,near+.002,d.y));
      col=mix(col,h*.76,blue*(1.-smoothstep(.0,max(.028,ridge+.012),d.y))*.79);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  });
  const dome=new T.Mesh(new T.SphereGeometry(220,28,18),material);
  dome.renderOrder=-10;
  function set(camera,m,now,dusk) {
    dome.position.copy(camera.position);
    progress.value=m/path.length;
    time.value=now;
    phase.value=dusk;
  }
  return {dome,ridges,set};
}
