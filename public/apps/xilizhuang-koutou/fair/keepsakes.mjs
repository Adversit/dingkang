import * as T from 'three';
import {encounters} from './encounters.mjs';
import {paintLandscape} from './encounter-art.mjs';
import {paintedPlane} from './houses.mjs';
import {instancer} from './models.mjs';
import {surface} from './prints.mjs';

// One model per completed visit. All coordinates below are relative to the villager.
function tea({post,blob}) {
  post('#714733',0,.27,0,.29,.54,.29);
  post('#73442c',0,.52,0,.56,.13,.56);
  post('#bc7745',0,.595,0,.54,.027,.54);
  for(const x of [-.23,.23]){
    post('#e7e3c3',x,.64,.05,.166,.054,.166);
    post('#364f87',x,.674,.05,.105,.036,.105);
    blob('#edf3e7',x,.734,.05,.15,.112,.15);
    post('#fff4dc',x,.78,.05,.15,.067,.15);
    post('#ac5526',x,.815,.05,.132,.012,.132);
    blob('#761f0e',x+.04,.831,.07,.058,.032,.031,.2,0,.1);
  }
}
function board({box,post,blob}) {
  for(const x of [-.46,.46])box('#7b4425',x,.265,0,.14,.53,.55);
  box('#c37f43',0,.54,0,1.19,.12,.67);
  const flat=Math.PI/2;
  post('#e7ab45',0,.704,.074,.101,1.07,.101,0,0,flat);
  for(const end of [-1,1]){
    post('#712915',end*.52,.704,.074,.093,.171,.093,0,0,flat);
    post('#9a4820',end*.391,.704,.074,.103,.039,.103,0,0,flat);
    blob('#ffd987',end*.22,.818,-.15,.125,.06,.086);
  }
}
function basket({post,blob,beam}) {
  post('#724022',0,.2,0,.419,.4,.419);
  for(let h=0;h<4;h++)post('#d69445',0,.097+h*.083,0,.42+h*.008,.054,.42+h*.008);
  for(const x of [-.39,.39])beam('#a85522',[x,.31,0],[x*.8,.67,0],.034);
  beam('#a85522',[-.31,.67,0],[.31,.67,0],.034);
  for(let i=0;i<6;i++){
    blob(i%2?'#b54127':'#832e2d',i%3*.194-.193,i===5?.52:.421,i<3?.135:-.11,.124,.123,.203,.5,i*.7,.25);
  }
}
function easel({box,beam},group) {
  for(const x of [-.5,.5])beam('#915730',[x,0,.12],[0,1.52,0],.047);
  beam('#874927',[0,0,-.5],[0,1.52,0],.05);
  box('#aa6033',0,.923,.107,1.47,.944,.082);
  box('#6e4328',0,.474,.15,1.59,.065,.21);
  const print=surface(480,300);
  print.getContext('2d').drawImage(paintLandscape(),0,0,print.width,print.height);
  const art=paintedPlane(print,1.36,.85,true);
  art.position.set(0,.924,.153);
  group.add(art);
}

const display={
  village:[tea,-1,.09,.31],
  orchard:[board,1.03,.05,-.32],
  market:[basket,1.03,.71,-.11],
  lake:[easel,-1.28,-.041,.36],
};
export function keepsakes(scene,locals,tags){
  let installed=0;
  return function placeGifts(mask){
    if(mask===installed)return;
    for(const [place,{bit}] of Object.entries(encounters)){
      if(!(mask&bit)||installed&bit)continue;
      const [build,x,z,yaw]=display[place];
      const group=new T.Group(),parts=instancer(group);
      build(parts,group);
      parts.finish();
      group.position.copy(locals[place].body.position);
      group.position.x+=x;group.position.z+=z;
      group.rotation.y=yaw;
      scene.add(group);
      tags.push({kind:'meet',object:group,place});
      installed|=bit;
    }
  };
}
