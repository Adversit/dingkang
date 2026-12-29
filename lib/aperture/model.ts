import {
  CircleGeometry, Group, Mesh, Vector3, type Material, type MeshBasicMaterial,
} from 'three';
import {coatedGlass, machined, rgb, surface as finish} from './finishes';
import {dialPitch, nameplate, scaleBand, witnessAngle} from './engraving';
import {compile, lug, mill, paint, stud, turned} from './machining';
import {finishes} from './recipe';
import type {View} from './pose';
import {iris} from './iris';

const {body,rim,rubber,black,brass,signal,chrome,steel,interior}=finish;

function glass(radius:number,sag:number,height:number,rear=false) {
  const profile:[number,number][]=[];
  for(let i=0;i<=33;i++) {
    const t=1-i/33;
    profile.push([radius*t,sag*(1-t*t)]);
  }
  const mesh=new Mesh(turned(profile),coatedGlass(radius,rear));
  mesh.position.z=height;
  mesh.rotation.x=rear ? Math.PI : 0;
  mesh.renderOrder=rear ? 1 : 2;
  return mesh;
}

type Batch = ReturnType<typeof compile>;
function front({ring,add,screws}:Batch) {
  ring(body,1.21,.822,-.248,.201,.025);
  ring(black,1.213,1.179,-.234,-.214);
  ring(steel,1.216,1.181,-.202,-.191);
  ring(brass,1.22,1.16,-.18,-.142);
  ring(black,1.221,1.19,-.116,-.059);
  add(mill(1.23,-.114,-.061,168,.008),steel);
  ring(chrome,1.214,1.19,.166,.202);
  ring(black,1.177,1.116,.175,.24,.01);
  ring(rim,1.193,1.18,.194,.243,.005);
  ring(body,1.179,1.135,.223,.247,.006);
  ring(steel,1.132,1.121,.237,.244);
  ring(black,1.119,.884,.209,.222);
  // Recess the engraved face against the front rim.
  ring(interior,.936,.865,.221,.238);
  for(let i=0;i<7;i++) {
    const r=.909-.013*i;
    ring(i===1?chrome:i===4?steel:black,r,r-.014,.149-i*.018,.237-i*.022,.004);
  }
  ring(interior,.873,.81,-.245,.13);
  ring(black,.842,.809,.043,.188,.011);
  for(let i=0;i<4;i++) ring(black,.832,.788,-.209+i*.06,-.188+i*.06,.005);
  ring(steel,1.142,.842,-.25,-.219);
  screws(1.056,-.254,5,.34,true);
  add(stud(1.21,witnessAngle,-.003,.04),signal);
}

function focus({ring,add,screws}:Batch) {
  ring(black,1.184,.73,-.364,.364);
  ring(steel,1.197,1.13,.295,.36);
  ring(chrome,1.202,1.164,.314,.349);
  ring(black,1.211,1.145,.208,.302);
  ring(body,1.25,1.142,.172,.29,.018);
  ring(rubber,1.254,1.15,-.134,.235);
  add(mill(1.286,-.133,.232,164,.029),rubber);
  ring(black,1.25,1.164,-.156,-.116);
  ring(chrome,1.231,1.171,-.181,-.149);
  ring(black,1.224,1.158,-.352,-.173);
  ring(steel,1.134,.778,.335,.368);
  ring(interior,1.102,.735,-.368,-.29);
  ring(brass,.894,.801,-.374,-.335);
  screws(1.045,.369,4,.51);
  for(let i=0;i<9;i++) ring(i%3===0?black:interior,.744,.708,-.32+i*.077,-.292+i*.077);
}

function diaphragm({ring,add,screws}:Batch) {
  ring(black,1.185,.744,-.18,.18,.012);
  ring(steel,1.199,1.112,.029,.157);
  ring(black,1.204,1.142,.017,.17);
  ring(chrome,1.212,1.166,-.003,.022);
  ring(black,1.215,1.113,-.174,-.005);
  ring(steel,1.202,1.13,-.181,-.15);
  ring(brass,1.105,.899,.145,.188);
  ring(black,1.01,.79,.175,.191);
  ring(steel,.801,.747,.174,.187);
  ring(brass,1.135,.81,-.185,-.148);
  screws(1.136,.184,3,0);
  for(let i=0;i<9;i++) add(stud(.925,i*2*Math.PI/9,.192,.023),chrome);
}

function rear({ring,add,screws}:Batch) {
  ring(body,1.135,.653,-.278,.278,.022);
  ring(black,1.194,1.103,.123,.252);
  add(mill(1.211,.131,.253,148,.026),black);
  ring(chrome,1.176,1.125,.104,.13);
  ring(black,1.177,1.131,.077,.105);
  ring(brass,1.144,1.11,.022,.054);
  ring(body,1.154,1.13,-.172,.015);
  ring(black,1.158,1.121,-.215,-.147);
  ring(steel,1.11,.965,-.287,-.237);
  ring(interior,1.025,.589,.189,.286);
  ring(black,.942,.615,-.282,.216);
  ring(steel,.807,.613,.207,.291);
  ring(black,.776,.61,.271,.292);
  ring(brass,.924,.862,.27,.287);
  screws(1.064,.286,4,.17);
  for(let i=0;i<3;i++) ring(interior,.635,.589,.146-.049*i,.181-.049*i);
  add(stud(1.158,witnessAngle-.36,-.06,.048),signal);
  for(let i=0;i<3;i++) add(lug(1.153,.031,.135,.069,i*Math.PI*2/3+.3,-.07),steel);
}

function bayonet({ring,add,screws}:Batch) {
  ring(steel,1.086,.682,.048,.151);
  ring(chrome,1.105,.672,-.038,.089);
  ring(black,.971,.826,-.125,-.03);
  ring(chrome,.846,.675,-.154,-.019);
  ring(interior,.701,.589,-.168,.157);
  ring(steel,1.013,.979,-.059,-.026);
  ring(black,.93,.689,.128,.163);
  for(let i=0;i<3;i++) add(lug(.976,.159,.087,1.15,i*Math.PI*2/3-.48,-.107),chrome);
  screws(1.043,-.042,6,.125,true);
  add(lug(.805,.222,.074,1.335,1.492,-.172),black);
  for(let i=0;i<9;i++) add(stud(.704,.011+i*.138,-.207,.038),brass);
}

export function objective() {
  const shell=new Vector3();
  const root=new Group();
  const metals=Array.from({length:5},()=>machined(shell));
  const groups = [front,focus,diaphragm,rear,bayonet].map((build,index)=>{
    const group=new Group();
    const batch=compile(group,metals[index]);
    build(batch);
    batch.done();
    root.add(group);
    return group;
  });

  const blades=iris(metals[2]);
  const name=nameplate();
  const aperture=scaleBand('iris',1.216,.149,-.085);
  const distance=scaleBand('focus',1.226,.175,-.262);
  const witness=scaleBand('meter',1.206,.146,.091);
  const element=glass(.856,.103,.022);
  groups[0].add(element,name.mesh);
  groups[1].add(distance);
  groups[2].add(blades.mesh,witness,aperture);
  groups[3].add(glass(.613,.096,.141),glass(.63,.081,-.179,true));

  // A dark surface behind the rear element reflects the studio's unlit side.
  const flag=new CircleGeometry(.643,112);
  paint(flag,interior);
  groups[3].add(new Mesh(flag,metals[3]));

  let priorName='', priorFinish=-1;
  function set(pose:View) {
    if (priorName!==pose.name) {
      priorName=pose.name;
      name.write(priorName);
    }
    if (priorFinish!==pose.finish) {
      shell.copy(rgb(finishes[pose.finish].shell));
      priorFinish=pose.finish;
    }
    metals.forEach((material,i)=>{material.uniforms.mark.value=pose.part===i+1 ? pose.open : 0;});
    distance.rotation.z=-pose.focus*.224*5;
    aperture.rotation.z=-pose.stop*dialPitch;
    element.material.uniforms.focus.value=1-pose.open;
    element.material.uniforms.pupil.value=pose.iris;
    blades.set(pose.iris);
  }

  function dispose() {
    const materials = new Set<Material>();
    root.traverse(child=>{
      if (!(child instanceof Mesh)) return;
      child.geometry.dispose();
      materials.add(child.material);
    });
    materials.forEach(material=>{
      (material as MeshBasicMaterial).map?.dispose();
      material.dispose();
    });
    root.clear();
  }
  return {root,groups,set,dispose};
}
