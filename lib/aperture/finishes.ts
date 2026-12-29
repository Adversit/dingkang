import {Color, DoubleSide, ShaderMaterial, Vector3} from 'three';

/* A fixed product-lighting rig, evaluated in view space. The separate cards are
   reflected in the curved metal and in the coating; no environment download. */
const vertexShader = /* glsl */`
  varying vec3 P, N, V;
  #ifdef METAL
    attribute vec4 paint;
    varying vec4 ink;
  #else
    varying vec3 eyeAxis;
    uniform float rim;
  #endif
  void main() {
    P=position;
    vec4 eye=modelViewMatrix*vec4(position,1.);
    V=-eye.xyz;
    #ifdef METAL
      N=normalMatrix*normal;
      ink=paint;
    #else
      // Model a steeper outer coating and a second, inner surface.
      vec2 q=P.xy/rim;
      N=normalMatrix*vec3(q*.76,1.-.56*dot(q,q));
      eyeAxis=normalize((vec4(V,0.)*modelViewMatrix).xyz);
    #endif
    gl_Position=projectionMatrix*eye;
  }
`;

const studio = /* glsl */`
  varying vec3 P, N, V;
  float sat(float x){ return clamp(x,0.,1.); }
  float softbox(vec3 ray, vec3 direction, vec2 size, float softness) {
    vec3 n=normalize(direction);
    vec3 side=normalize(cross(vec3(0.,1.,0.),n));
    float sideDistance=dot(ray,n);
    if(sideDistance<=0.)return 0.;
    vec2 mapped=vec2(dot(side,ray),dot(cross(n,side),ray))/max(.01,sideDistance);
    vec2 edge=abs(mapped)-size;
    return 1.-smoothstep(-softness,softness,max(edge.x,edge.y));
  }
  float speckle(vec2 p) {
    vec3 s=fract(p.xyx*vec3(.3031,.103,.0973));
    s+=dot(s,s.yzx+33.33);
    return fract((s.x+s.y)*s.z);
  }
`;

export const surface = {
  body:-1, // signature enamel
  rim:0,
  rubber:1,
  black:2,
  brass:3,
  signal:4,
  chrome:5,
  steel:6,
  interior:7,
  blade:8,
  edge:9,
} as const;

const pigments = [
  '#ded9cc','#303132','#232527','#ca9a48','#fa5e1b','#dedcda','#706f6a','#141516','#34363b','#595962',
];
export function rgb(value:string) {
  const color = new Color(value).convertLinearToSRGB();
  return new Vector3(color.r,color.g,color.b);
}
export const paints= [new Vector3(),...pigments.map(rgb)];

export function machined(shell:Vector3) {
  return new ShaderMaterial({
    side:DoubleSide,
    uniforms:{shell:{value:shell}, mark:{value:0}},
    defines:{METAL:1}, vertexShader,
    fragmentShader:studio+`
      varying vec4 ink;
      uniform vec3 shell;
      uniform float mark;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing ? 1. : -1.);
        vec3 v=normalize(V);
        vec3 r=reflect(-v,n);
        float k=ink.w;
        vec3 base=k<-.5 ? shell : ink.rgb;
        float metal=1., rough=.14;
        if(k<-.5){ metal=.66; rough=.20; }
        else if(k>.5 && k<1.5){metal=.11;rough=.39;}
        else if(k>1.5 && k<2.5){metal=.44;rough=.21;}
        else if(k>3.5 && k<4.5){metal=.21;rough=.15;}
        else if(k>4.5 && k<5.5){rough=.035;}
        else if(k>6.5){metal=.25;rough=.34;}
        float nearBlack=1.-smoothstep(.18,.71,dot(base,vec3(.3,.55,.15)));
        float view=sat(dot(v,n));
        float glancing=pow(1.-view,3.);
        float sun=sat(dot(n,normalize(vec3(-.52,.80,.57))));
        float floorLight=sat(dot(n,normalize(vec3(.45,-.6,.52))));
        float rightLight=sat(dot(n,normalize(vec3(.8,.62,-.5))));
        vec3 sky=mix(vec3(.32,.29,.25),vec3(.81,.85,.91),smoothstep(-.83,.88,r.y));
        float key=softbox(r,vec3(-.42,.61,.63),vec2(.56,.33),rough+.045);
        float flag=softbox(r,vec3(.69,.44,-.12),vec2(.18,.92),rough);
        float bounce=softbox(r,vec3(.11,-.79,-.57),vec2(1.2,.12),rough);
        float rim=softbox(r,vec3(-.74,-.06,-.56),vec2(.08,1.1),rough);
        float floorBar=softbox(r,vec3(-.11,-.38,.93),vec2(1.02,.075),rough+.1);
        float shade=sat(.94*key+.73*flag+.91*bounce+rim+.25*floorBar);
        float stripes=sin(length(P.xy)*524.+P.z*612.);
        float grain=speckle(gl_FragCoord.xy)-.5;
        vec3 matte=base*(.45+.55*sun+.11*floorLight+.11*rightLight);
        vec3 incident=sky*(.48+.38*sat(r.y+.22)+.15*sun);
        incident+=vec3(.51,.48,.45)*key+vec3(.48,.53,.6)*(rim+flag)+vec3(.49,.41,.32)*bounce;
        vec3 color=mix(matte,base*incident,metal*.86);
        color+=vec3(1.,.99,.95)*shade*(.065+.095*metal)*(1.-rough)*(1.-.31*nearBlack);
        color+=sky*glancing*(.16+.22*metal);
        if(k>6.5 && k<7.5) color*=.39;
        if(k>7.5){
          float cut=.81+.29*sin(atan(P.y,P.x)*9.+6.*length(P.xy));
          color*=cut+.36;
        }
        color+=(.028+.019*metal)*grain+.015*stripes*metal;
        color=mix(color,vec3(1.,.62,.23),mark*(.04+.38*glancing));
        gl_FragColor=vec4(max(color,vec3(.004)),1.);
      }
    `,
  });
}

export function coatedGlass(radius:number, rear:boolean) {
  return new ShaderMaterial({
    transparent:true, depthWrite:false, side:DoubleSide, forceSinglePass:true,
    uniforms:{rim:{value:radius}, back:{value:rear?1:0}, focus:{value:0}, pupil:{value:1}},
    vertexShader,
    fragmentShader:studio+`
      uniform float rim,back,focus,pupil;
      varying vec3 eyeAxis;
      float glow(float distance,float size){
        float t=distance/size;
        return exp(-t*t);
      }
      void main(){
        vec2 p=P.xy/rim;
        float radial=length(p);
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(V);
        vec3 r=reflect(-v,n);
        float graze=1.-sat(dot(n,v));
        float iris=smoothstep(.26,.99,radial);
        float arc=.5+.31*sin(radial*8.+dot(v,r)*5.)+.19*sin(r.y*6.3+p.x*1.7);
        vec3 tint=mix(vec3(.014,.59,.68),vec3(.42,.11,.83),smoothstep(.2,.75,arc));
        tint=mix(tint,vec3(.96,.36,.08),smoothstep(.56,.93,r.x)*sat(.71-r.y));
        vec3 body=mix(vec3(.012,.028,.057),tint,.035+.13*iris+.055*arc);
        float left=softbox(r,vec3(-.62,.62,.68),vec2(.8,.185),.046);
        float high=softbox(r,vec3(.02,.93,.45),vec2(1.3,.052),.03);
        float right=softbox(r,vec3(.85,.15,-.27),vec2(.058,.98),.032);
        float down=softbox(r,vec3(.73,-.6,.45),vec2(.54,.22),.22);
        float sliver=softbox(r,vec3(-.16,-.75,.38),vec2(.56,.039),.022);
        float rimLight=glow(radial-.93,.062);
        vec3 reflection=vec3(.44,.86,.96)*(left*.46+high*.59+right*.51);
        reflection+=vec3(1.,.39,.08)*(down*.34+sliver*.47);
        reflection+=rimLight*(tint*.37+.08);
        // Ghosts and concentric reflections move across the internal faces with the viewpoint.
        vec2 q=p-.24*eyeAxis.xy;
        float inside=length(q);
        float band=glow(inside-.72,.063)*.48+glow(inside-.5,.027)*.24+glow(inside-.67,.005)*.23;
        reflection+=band*vec3(.08,.46,.91)*sat(q.y-q.x);
        reflection+=vec3(.96,.31,.3)*glow(inside-.58,.079)*sat(q.x-q.y)*.39;
        reflection+=vec3(.06,.48,.79)*glow(inside-.3,.06)*sat(q.x+q.y)*.75;
        vec2 hotspot=q+vec2(.19,-.29)+eyeAxis.xy*.15;
        reflection+=vec3(.94,.56,.25)*glow(length(hotspot),.15)*.37;
        reflection+=vec3(.91,.83,.77)*glow(length(hotspot),.023);
        vec2 ghost=q*.85+vec2(-.31,.34);
        reflection+=vec3(.07,.55,.64)*glow(length(ghost),.056);
        // A lateral look through a convex front element sees a displaced entrance pupil.
        // Remove the virtual image as the front group separates to reveal the actual blades.
        float slope=length(eyeAxis.xy);
        float refracted=focus*smoothstep(.12,.5,slope);
        float leaf=fract(atan(q.y,q.x)*1.4323945-(1.17-pupil*.73)*pow(max(0.,1.-inside),2.)*1.43);
        float shade=.20+.038*sin(leaf*6.283)+.046*leaf-.083*glow(leaf,.024);
        float window=1.-smoothstep(.754,.766,inside);
        float opening=1.-smoothstep(.728,.739,inside/max(.063,pupil));
        vec3 irisTone=vec3(.79,.84,.9)*shade+vec3(.02,.035,.048);
        irisTone=mix(irisTone,vec3(.011,.026,.048)+vec3(.01,.05,.09)*inside,opening);
        irisTone*=.59+.41*window;
        float edge=glow(inside-.792,.014)+glow(inside-.845,.007)*.7;
        body=mix(body,mix(body*.55,irisTone,window)+tint*edge*.36,refracted*.9);
        reflection*=.52+.48*smoothstep(.02,.5,slope);
        reflection+=vec3(.33,.88,.72)*glow(inside-.61,.057)*sat(-q.y+.3*q.x)*.21;
        float density=max(max(reflection.r,reflection.g),reflection.b);
        float alpha=.26+.05*back+.37*iris+.17*pow(graze,1.3)+density+.5*refracted;
        gl_FragColor=vec4(body+reflection,sat(alpha));
      }
    `,
  });
}
