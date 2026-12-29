import * as T from 'three';
import {clamp,ease,turn,TAU} from './forms.mjs';

const skin=0xffc190,blush=0xed785f,coffee=0x3c1b24,honey=0xffb527,ivory=0xffedbd;
const red=0xe43826,berry=0x801529,navy=0x1f334b,sea=0x18777b,leather=0x8a4029;
const sides=[-1,1];

export function traveller(parent,kit,style='kid'){
  const root=new T.Group();
  parent.add(root);
  const {shape:s,beam,joint}=kit;
  const elder=style==='dyer',singer=style==='singer',npc=elder||singer;
  const hair=elder?0x595467:coffee,shirt=elder?0x1e5c9b:singer?sea:red;
  const edge=elder?0x153556:singer?0x154551:berry,pants=elder?0x1d294b:singer?coffee:navy;
  const accent=elder?ivory:singer?honey:0x37b798;
  const hips=joint(root,0,.502,0,()=>{
    s('sphere',pants,0,.011,0,.37,.214,.27);
  });
  const chest=joint(hips,0,.044,0,()=>{
    s('cushion',shirt,0,.195,0,.39,.362,.295);
    s('skirt',shirt,0,.106,0,.482,.31,.355);
    s('skirt',edge,0,-.012,0,.477,.068,.358);
    s('skirt',honey,0,.014,0,.474,.015,.354);
    s('rod',skin,0,.4,0,.205,.142,.195);
    s('sphere',edge,0,.349,0,.396,.142,.324);
    s('sphere',accent,0,.386,-.018,.431,.12,.362);
    beam(0xffda6b,[-.159,.373,.093],[.056,.227,.153],.024);
    for(let i=0;i<3;i++){
      s('cushion',ivory,.085,.247-i*.07,.163,.077,.013,.018);
      s('pip',honey,.111,.247-i*.07,.166,.029);
    }
    if(npc){
      s('cushion',elder?0xdae7dc:0xefe5bd,0,.097,.172,.365,.42,.045);
      s('cushion',edge,0,.066,.191,.349,.163,.035);
      for(let i=-2;i<=2;i++){
        s('box',ivory,i*.059,.08,.211,.036,.036,.01,0,0,Math.PI/4);
      }
      beam(ivory,[-.13,.281,.158],[-.086,.382,.11],.031);
      beam(ivory,[.13,.281,.158],[.086,.382,.11],.031);
    }else{
      // Cross-body leather strap, satchel flap, brass clasp and bamboo scroll.
      beam(leather,[-.137,.357,.129],[.184,-.004,.146],.064,.067,'box');
      beam(leather,[-.177,.342,.074],[-.129,.341,.148],.063,.061,'box');
      beam(leather,[-.176,.37,.09],[-.164,.361,-.159],.057,.057,'box');
      beam(leather,[-.15,.347,-.148],[.13,.161,-.182],.068,.036,'box');
      s('cushion',0x582627,.053,.116,-.198,.388,.311,.157,.02,0,-.13);
      s('cushion',0xba5a2d,.055,.13,-.217,.36,.297,.154,.02,0,-.13);
      s('cushion',0xf5953b,.065,.173,-.26,.38,.191,.108,.1,0,-.13);
      for(const side of sides){
        s('sphere',honey,.065+side*.14,.17-side*.016,-.319,.023,.023,.012);
        s('cushion',0xffc36b,.05+side*.1,.068-side*.013,-.292,.06,.008,.01,0,0,-.13);
      }
      s('cushion',leather,.06,.119,-.322,.073,.115,.03,0,0,-.13);
      s('sphere',honey,.057,.104,-.338,.058,.059,.018);
      s('sphere',ivory,.051,.114,-.346,.022,.018,.01);
      s('rod',0xffdf9f,.07,.303,-.21,.071,.428,.07,0,0,1.44);
      for(const side of sides)s('rod',berry,.07+side*.148,.303-side*.021,-.21,.077,.028,.077,0,0,1.44);
    }
  });
  const head=joint(chest,0,.666,.002,()=>{
    const w=elder?.59:.65;
    s('face',skin,0,.008,.035,w,.582,.58);
    s('face',hair,0,.089,-.047,w+.056,.651,.617);
    // Layered locks wrap around the skull rather than turning with the camera.
    for(let i=-3;i<=3;i++){
      const angle=i*.317,sign=i>0?1:-1;
      s('sphere',i%2?hair:elder?0x72697a:0x4c2527,Math.sin(angle)*.257,.208-.037*Math.abs(i),
        -.017+Math.cos(angle)*.287,.16,.307-.018*Math.abs(i),.131,.46,angle,sign*.51);
    }
    for(const side of sides){
      s('sphere',skin,side*(w/2-.005),-.034,.036,.105,.144,.078);
      s('sphere',blush,side*(w/2+.002),-.03,.069,.058,.081,.027);
      s('sphere',hair,side*(w/2-.046),.025,.137,.094,.213,.114,.16,side*.3,side*.26);
      s('sphere',blush,side*.187,-.088,.247,.09,.044,.023,.21,side*.69);
      s('cushion',hair,side*.12,.077,.294,.101,.02,.025,-.18,side*.4,side*(npc?.04:.14));
      if(npc)s('pip',honey,side*(w/2+.018),-.116,.066,.05);
    }
    s('pip',0xf59b78,0,-.07,.319,.047,.041,.034);
    for(const side of sides)beam(0x994543,[0,-.136,.292],[side*.048,-.122,.293],.013);
    if(elder){
      s('sphere',hair,.009,.276,-.285,.294,.309,.329);
      s('sphere',0x99a4ae,-.08,.285,-.304,.16,.248,.256);
      beam(honey,[-.2,.36,-.26],[.25,.23,-.238],.028);
      s('sphere',red,-.2,.36,-.26,.076);
      return;
    }
    if(singer){
      s('skirt',0x26304a,0,.286,-.025,.79,.213,.752);
      s('band',red,0,.206,-.025,.817,.072,.817);
      s('band',0x26304a,0,.17,-.025,.827,.036,.825);
      s('sphere',0x283146,0,.355,-.03,.559,.226,.509);
      s('sphere',red,0,.462,-.03,.101);
      return;
    }
    // Indigo headband, topknot and a tiny five-petal jujube blossom.
    s('sphere',0x251a25,0,.088,-.216,.589,.49,.355);
    s('sphere',hair,-.015,.357,-.19,.302,.305,.27,.1,0,.1);
    s('sphere',0x60292c,-.071,.415,-.214,.15,.167,.205);
    s('rod',berry,-.014,.306,-.17,.274,.062,.232,.32);
    s('rod',red,-.014,.33,-.181,.285,.043,.235,.32);
    s('band',0x104558,0,.177,-.042,.793,.115,.856,-.065);
    s('band',sea,0,.176,-.042,.798,.086,.865,-.065);
    s('band',honey,0,.143,-.042,.799,.018,.868,-.065);
    for(let j=0;j<5;j++){
      const p=j*TAU/5;
      s('pip',ivory,.329+.022*Math.cos(p),.148+.071*Math.sin(p),.195-.066*Math.cos(p),.099,.093,.087);
    }
    s('pip',honey,.354,.149,.203,.089);
    for(let i=-2;i<=2;i++){
      const angle=i*.28;
      s('cushion',ivory,.392*Math.sin(angle),.148,-.044-.426*Math.cos(angle),
        .033,.033,.012,0,-angle,Math.PI/4);
    }
  });
  const eyes=joint(head,0,-.01,0,()=>{
    for(const side of sides){
      const x=side*.115;
      s('sphere',coffee,x,0,.307,.079,.119,.052,0,side*.307);
      s('sphere',0x271a23,x,-.014,.319,.066,.092,.034,0,side*.307);
      s('pip',0xffffff,x-.009,.02,.341,.021);
      s('pip',0xffc077,x+.011,-.037,.334,.014);
      if(elder){
        s('ring',0x603f2b,x,-.01,.341,.227,.217,.119,0,side*.24);
        beam(0x6a4629,[side*.217,-.005,.313],[side*.306,.005,.079],.019);
        s('rod',0x6a4629,0,-.02,.361,.014,.054,.014,0,0,Math.PI/2);
      }
    }
  });
  const ribbon=npc?null:joint(chest,-.166,.372,-.131,()=>{
    s('sphere',0x31957e,0,-.017,-.017,.105,.091,.097);
    beam(accent,[0,-.015,-.046],[-.123,-.26,-.157],.113,.023,'box');
    beam(ivory,[-.111,-.212,-.13],[-.119,-.227,-.14],.113,.03,'box');
    beam(0x1e7984,[0,-.024,-.03],[.033,-.196,-.148],.076,.025,'box');
  });
  const bell=npc?null:joint(hips,.211,.167,-.185,()=>{
    beam(berry,[0,0,0],[.051,-.127,-.017],.032);
    s('sphere',honey,.06,-.16,-.016,.13,.142,.122);
    s('rod',0xffcc42,.06,-.197,-.016,.139,.035,.135);
    s('pip',leather,.06,-.227,-.016,.052);
  });
  const lantern=npc?null:joint(chest,-.157,.174,-.294,()=>{
    beam(0x7f221c,[0,.039,0],[-.109,-.083,-.018],.02);
    s('rod',0xffc954,-.114,-.144,-.021,.138,.164,.138);
    for(const sign of sides)s('rod',0xab2d14,-.114,-.144+sign*.083,-.021,.146,.033,.145);
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      s('rod',0xb32912,-.114+.068*Math.sin(a),-.144,-.021+.068*Math.cos(a),.013,.159,.013);
    }
    s('skirt',0xec4221,-.114,-.278,-.021,.054,.109,.054);
  });
  const limbs=sides.map(side=>{
    const arm=joint(chest,side*.193,.309,.001,()=>{
      s('sphere',shirt,0,-.081,0,.18,.285,.187);
      s('rod',shirt,0,-.151,0,.165,.155,.173);
      s('rod',edge,0,-.225,0,.171,.047,.177);
      s('rod',ivory,0,-.197,0,.171,.015,.178);
    });
    const wrist=joint(arm,0,-.213,0,()=>{
      s('sphere',skin,0,-.082,0,.122,.22,.135);
      s('cushion',skin,0,-.165,.008,.13,.138,.136,-.12);
      s('pip',skin,-side*.011,-.157,.066,.087,.104,.085);
      s('rod',edge,0,-.061,0,.135,.067,.139);
      s('rod',honey,0,-.081,0,.137,.022,.141);
    });
    const thigh=joint(hips,side*.103,0,0,()=>{
      s('sphere',pants,0,-.112,0,.191,.345,.229);
      s('sphere',pants,0,-.197,.011,.185,.168,.21);
    });
    const shin=joint(thigh,0,-.207,0,()=>{
      s('rod',sea,0,-.098,0,.138,.191,.147);
      s('rod',pants,0,-.047,0,.161,.059,.17);
      s('rod',ivory,0,-.084,0,.159,.022,.151);
      s('rod',edge,0,-.153,0,.156,.058,.157);
      s('cushion',npc?0x433034:0x5a2d29,0,-.201,.036,.167,.115,.275);
      s('cushion',npc?0x947065:0xffbc5f,0,-.244,.038,.17,.05,.277);
      s('cushion',ivory,0,-.187,.132,.135,.065,.07);
    });
    return {side,arm,wrist,thigh,shin};
  });

  const offset=elder?1.13:singer?2.79:0;
  let stride=0,effort=0,toss=0;
  function pose({angle,time,dt,speed=0,jump=0,wave=0,shake=0,quiet=false,hasBell=true,lit=false,look=0}){
    const t=quiet?0:time+offset;
    const phase=stride+=speed*dt*TAU/2.05;
    const factor=quiet?1:ease(14,dt);
    effort+=(clamp(speed/4.15)-effort)*factor;
    toss+=(wave-toss)*factor;
    if(dt)root.rotation.y+=turn(root.rotation.y,Math.PI-angle)*ease(17,dt);
    else root.rotation.y=Math.PI-angle;
    const swing=Math.sin(phase)*effort;
    const breath=Math.sin(t*2.6);
    const flight=clamp(jump*3);
    hips.position.y=.50+breath*.008-(.5+.5*Math.cos(phase*2))*.025*effort+.025*effort;
    hips.rotation.y=.17*swing;
    chest.rotation.z=-.041*swing-.07*toss+.026*breath+shake*.116;
    chest.rotation.y=-.36*swing;
    chest.rotation.x=.038+.115*effort-.12*flight;
    head.rotation.y=-.43*chest.rotation.y+.11*Math.sin(t*1.23)*(1-effort)+look;
    head.rotation.z=-.43*chest.rotation.z+.052*Math.sin(t*1.57)-.166*toss;
    head.rotation.x=-.04-.088*effort+.042*breath-.134*flight;
    eyes.scale.y=quiet?1:1-.93*Math.max(0,1-Math.abs((t%3.8)-2.65)/.092);
    if(ribbon){
      ribbon.rotation.x=.21+.37*effort+.146*Math.sin(t*5.2)+swing*.1;
      ribbon.rotation.y=.19*Math.sin(t*4.5);
    }
    if(lantern){
      lantern.visible=lit;
      lantern.rotation.z=.14*Math.cos(t*3.2)+.38*swing;
      lantern.rotation.x=.29*swing-.02;
    }
    if(bell){
      bell.visible=hasBell;
      bell.rotation.x=.44*swing+shake*.86;
      bell.rotation.z=.13+.18*Math.sin(t*3)+.27*effort;
    }
    for(const {side,arm,wrist,thigh,shin} of limbs){
      const step=side*swing;
      const greeting=side===1&&!quiet?toss:0;
      arm.rotation.x=step*.83-.16*flight-greeting*.82;
      arm.rotation.z=side*(.205+.086*effort+.026*breath+flight*.99+greeting*(1.86+.23*Math.sin(t*14)));
      wrist.rotation.x=-.19-.79*effort-.65*greeting;
      const bend=Math.max(0,side*Math.cos(phase))*.91*effort+.16+flight*(side===1?.49:.96);
      thigh.rotation.x=-.87*step-.55*bend-flight*(side===1?.56:-.27);
      shin.rotation.x=bend;
      thigh.rotation.z=side*.044;
    }
  }
  pose({angle:npc?Math.PI:0,time:0,dt:0});
  return {root,pose,head};
}
