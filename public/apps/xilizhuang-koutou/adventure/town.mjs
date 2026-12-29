import * as T from 'three';
import {TAU,random} from './forms.mjs';
import {stage,well,altitude,houses,stalls,gates,walls} from './land.mjs';

const brick=0x865c4c,beam=0x7e311e,red=0xd73821,garnet=0x86211b,slate=0x2b4554,ochre=0xda8827;
const timber=0x804326,wood=0xb5632f,ink=0x482623,cream=0xffe4af;
const sides=[-1,1],quarter=Math.PI/2;
const palette=[
  {wall:0xffe7be,plinth:0x998777,wood:0x804229,frames:0x633523,roof:0x42505e},
  {wall:0xe8934f,plinth:0x886046,wood:0x973826,frames:0x6f2c1c,roof:0x443c46},
  {wall:0xf8dbaa,plinth:0x8e7668,wood:0x296863,frames:0x1f4748,roof:0x274656},
];

function textMaterial(words,vertical){
  const canvas=document.createElement('canvas');
  canvas.width=vertical?138:128*words.length+108;
  canvas.height=vertical?words.length*125+102:173;
  const c=canvas.getContext('2d');
  c.fillStyle=vertical?'#a12617':'#54241e';c.fillRect(0,0,canvas.width,canvas.height);
  c.strokeStyle='#e4aa55';c.lineWidth=6;c.strokeRect(5,5,canvas.width-10,canvas.height-10);
  c.strokeStyle='#e0ad71';c.lineWidth=2;c.strokeRect(15,15,canvas.width-30,canvas.height-30);
  c.textBaseline='middle';c.textAlign='center';
  c.font='bold 99px "STKaiti","KaiTi","FangSong","Songti SC",serif';
  c.shadowColor='#280d08';c.shadowBlur=3;c.shadowOffsetY=4;
  c.fillStyle='#ffe992';
  for(const [i,ch] of [...words].entries())c.fillText(ch,vertical?69:119+i*128,vertical?118+i*125:92);
  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=4;texture.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map:texture});
}

export function buildTown(kit){
  const {shape:s,beam:stick,at,glow}=kit,rnd=random(9134);
  const writing=new Map();
  function sign(words,x,y,z,w,h){
    const key=words+(w<h?'v':'h');
    if(!writing.has(key))writing.set(key,textMaterial(words,w<h));
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),writing.get(key));
    sign.position.set(x,y,z);kit.place(sign);
  }
  function lantern(x,y,z,k,cloth=red){
    at(x,y,z,0,()=>{
      s('rod',ink,0,.341,0,.025,.38,.025);
      s('rod',garnet,0,0,0,.43,.491,.43);
      glow(()=>{
        s('sphere',cloth,0,0,0,.619,.665,.619);
        s('rod',0xff8337,0,0,0,.637,.152,.637);
        s('sphere',0xffbe4d,-.121,.081,.276,.05,.095,.043);
      });
      for(const side of sides){
        s('rod',garnet,0,.289*side,0,.398,.075,.398);
        s('rod',0xffbb40,0,.261*side,0,.466,.032,.466);
      }
      s('rod',0xf9a223,0,-.377,0,.061,.18,.062);
      s('skirt',0xf34e21,0,-.538,0,.137,.247,.145);
    },k);
  }
  function roof(w,d,y,pitch,shade=slate,grand=false){
    const tilt=Math.atan2(pitch,d*.5),panel=Math.hypot(d/2,pitch);
    const edge=grand?0xb73e1a:0x6f3525;
    for(const side of sides){
      const z=d*.25*side;
      s('box',shade,0,y+pitch/2,z,w,.224,panel,side*tilt);
      s('box',edge,0,y-.108,d*.5*side,w-.07,.209,.14);
      s('box',grand?0xf3bb43:0xe6c283,0,y-.18,d*.5*side,w-.03,.051,.161);
      for(let j=0,n=Math.ceil(w/.274);j<=n;j++){
        const x=w*(j/n-.5);
        s('rod',j%3===0?0x415763:0x273a47,x,y+pitch*.5+.121,z,.104,panel+.235,.104,quarter+side*tilt);
        if(side===1||grand)s('box',0x392825,x,y-.206,side*d*.5,.088,.089,.2);
      }
      s('box',0x273139,w*.5*side,y+pitch+.181,0,.39,.36,.322,0,0,side*.32);
      s('sphere',grand?0xef9937:0x53616b,w*.5*side,y+pitch+.414,0,.211);
      for(const end of sides){
        stick(0x293139,[w*.421*end,y+.114,d*.5*side],[w*.526*end,y+.331,d*.507*side],.165);
      }
    }
    s('box',0x283946,0,y+pitch+.152,0,w+.26,.29,.291);
    s('rod',0x4f6571,0,y+pitch+.325,0,.17,w+.48,.186,0,0,quarter);
  }
  function windowPane(x,z,w,h,style){
    const center=1.61;
    s('box',style.frames,x,center,z,w+.2,h+.183,.133);
    glow(()=>s('box',0xffcb76,x,center,z+.066,w,h,.059));
    for(let i=0;i<=4;i++){
      s('box',style.wood,x+w*(i*.25-.5),center,z+.124,i%2?.044:.078,h+.061,.091);
    }
    for(const d of [-.5,-.23,.23,.5])s('box',style.wood,x,center+h*d,z+.13,w+.12,.061,.09);
    s('box',style.frames,x,center-h*.5-.126,z+.06,w+.39,.15,.387);
  }
  function doorway(style,z){
    s('box',0x4e2921,0,1.26,z,1.76,2.51,.154);
    for(const side of sides){
      s('box',style.wood,side*.392,1.236,z+.092,.761,2.32,.092);
      s('box',style.frames,side*.381,1.555,z+.141,.548,1.341,.027);
      s('box',red,side*.381,1.68,z+.162,.395,.395,.031,0,0,.7854);
      s('box',0xffdd66,side*.381,1.68,z+.195,.147,.148,.033,0,0,.7854);
      s('ring',0xd3923c,side*.15,1.12,z+.198,.138,.18,.17);
      s('box',style.frames,side*.91,1.39,z+.084,.162,2.78,.227);
      s('box',red,side*.899,1.53,z+.202,.15,1.942,.031);
      for(let j=0;j<5;j++)s('box',0xe9b865,side*.899,1.11+j*.219,z+.225,.071,.072,.02,0,0,.7854);
    }
    s('box',style.frames,0,2.53,z+.06,2.33,.205,.33);
    s('box',0xab9380,0,.116,z+.131,1.98,.232,.702);
  }

  for(const [x,z,w,d,t,style] of houses){
    const color=palette[style];
    const ground=altitude(x,z);
    at(x,ground,z,t*quarter,()=>{
      const y=3.08+rnd()*.365;
      s('box',color.wall,0,y/2-.136,0,w,y+.444,d);
      s('box',color.plinth,0,.186,0,w+.12,.812,d+.109);
      s('box',0x725046,0,.566,0,w+.175,.114,d+.164);
      for(const side of sides){
        s('box',color.frames,side*(w/2-.103),1.6,d/2,.166,3.46,.175);
        for(let i=0;i<4;i++){
          s('box',color.wall,side*(w/2-.067),y+.145+i*.228,0,.167,.246,d*(1-i*.224));
        }
        for(let i=0;i<7;i++){
          s('box',i%2?color.plinth:brick,side*(w/2-.021),.68+i*.178,(i%2?-.5:.5)*d*.826,.114,.131,.426);
        }
        s('box',color.frames,side*(w/2+.02),1.952,0,.11,.81,.97);
        s('box',0x263641,side*(w/2+.081),1.951,0,.04,.685,.812);
        for(let i=-1;i<2;i++)s('box',color.wood,side*(w/2+.123),1.95,i*.202,.053,.753,.047);
        windowPane(side*w*.302,d/2,Math.min(1.88,w*.205),1.264,color);
      }
      doorway(color,d/2);
      s('box',color.wood,0,y-.346,d/2+.02,w,.22,.135);
      roof(w+.91,d+.83,y,1.291,color.roof);
      if(style!==2)lantern(-1.37,y-.756,d/2+.42,.802);
      if(style===2){
        // Maize drying in pairs under the eaves.
        for(let i=0;i<5;i++){
          const a=-1.529-i*.25;
          s('rod',timber,a,y-.43,d/2+.32,.024,.853,.024);
          s('pip',i%2?0xffb521:0xe29219,a,y-.909,d/2+.32,.173,.567,.167,.17,0,Math.sin(i)*.169);
          s('point',cream,a,y-.618,d/2+.307,.157,.309,.112);
        }
      }
      if(z<-50)sign(style===0?'枣茶':style===1?'木作':'花布',.016,2.668,d/2+.21,1.428,.482);
    });
  }

  for(const [x,z,w,d] of walls){
    at(x,altitude(x,z),z,0,()=>{
      s('box',0xf4d9a3,0,.73,0,w,1.86,d);
      s('box',0xaa9182,0,.16,0,w+.029,.477,d+.045);
      s('box',slate,0,1.714,0,w+.25,.191,d+.38);
      for(let a=-w/2;a<=w/2;a+=.28)s('rod',0x30414e,a,1.81,0,.11,d+.42,.11,1.505);
    });
  }
  for(const [i,[x,z,width]] of gates.entries()){
    at(x,altitude(x,z),z,0,()=>{
      for(const side of sides){
        const u=width*.5*side;
        s('box',beam,u,2,0,.682,4.294,.713);
        for(const face of sides){
          s('box',garnet,u,1.971,face*.38,.422,2.831,.07);
          s('box',0x8a786b,u,.424,0,.905,.844,.89);
          s('box',0xc6b589,u,.779,0,.943,.127,1.041);
        }
        s('box',0x883224,u,3.601,0,.825,.522,.938);
        s('box',0xefaa4b,u,3.575,0,.854,.094,.962);
        for(let j=0;j<3;j++){
          s('box',j%2?0xc0481d:0x833a28,u,3.89+j*.19,0,1.14+.44*j,.18,1.08+.384*j);
        }
        stick(beam,[u,2.965,.11],[u-side*.993,3.745,.11],.207,.18,'box');
        lantern(u-side*.816,3.132,.483,1.03);
        if(i!==1)sign(side===1?'枣红山路暖':'歌起故人来',u,2.125,.442,.336,2.295);
      }
      s('box',garnet,0,4.016,0,width+.388,.756,.689);
      for(let j=-6;j<=6;j++){
        s('box',ochre,j*.309,4.198,.35,.127,.127,.051,0,0,.7854);
      }
      s('box',0xe5a045,0,3.664,0,width+.416,.061,.75);
      s('box',ink,0,3.996,.488,2.99,1.035,.224);
      sign(['西李庄','枣园','口头集'][i],0,3.996,.607,2.891,.941);
      at(0,3.98,-.382,Math.PI,()=>sign(['村口','回村','枣木桥'][i],0,0,0,2.223,.748));
      roof(width+2.62,2.77,4.471,.916,slate,true);
    });
  }

  // Indigo cloth on the rail by Aunt Lan. The same printed petals recur on the bridge.
  at(-3.83,0,-1.58,Math.PI/2,()=>{
    for(const side of sides)s('rod',timber,side*1.135,1.156,0,.085,2.43,.085);
    s('rod',wood,0,2.212,0,.091,2.62,.093,0,0,quarter);
    s('box',0x184c80,0,1.303,0,2.11,1.862,.071);
    for(let j=-2;j<=2;j++)for(let k=0;k<4;k++){
      const x=j*.39,y=.699+k*.397;
      for(const side of sides){
        s('box',0xffedc8,x,y,.039,.21,.21,.009,0,0,.7854);
        s('box',0x2c568e,x,y,.048,.141,.141,.012,0,0,.7854);
        s('box',0xffedc8,x+.157*side,y+.157,.049,.04,.041,.016);
      }
    }
    for(const y of [.419,2.156])s('box',0xffedc8,0,y,.046,2.069,.04,.01);
  });
  function line(from,to,n,lanterns=false){
    const sample=t=>from.map((a,i)=>a+t*(to[i]-a)-(i===1?4*t*(1-t)*.74:0));
    const cloth=[0xf7c547,0xd84023,0x226d83,0xed8b24,0xf4f2d5];
    for(let i=0;i<n;i++){
      const a=sample(i/n),b=sample((i+1)/n);
      stick(0x573320,a,b,.023);
      const [x,y,z]=sample((i+.5)/n);
      if(lanterns)lantern(x,y-.275,z,.633,cloth[i%3===0?3:1]);
      else{
        s('point',cloth[i%cloth.length],x,y-.231,z,.453,.548,.071,.025*Math.sin(i),.11,Math.PI+Math.sin(i)*.081);
      }
    }
  }
  line([-4.4,4.29,-3.4],[4.4,4.01,-2.59],13);
  line([-5.1,5.3,-9.45],[5.6,4.86,-9.49],12,true);
  line([-7.85,5.866,-55.623],[7.73,5.485,-54.65],18);
  line([-9.99,6.154,-61.643],[10.13,6.385,-61.46],17,true);

  // Food stalls, woven awnings, cloth rolls, fruit and lantern vendors.
  for(const [x,z,t,theme] of stalls){
    const awning=[red,0x1a7b79,0xef9d26][theme];
    at(x,altitude(x,z),z,t*quarter,()=>{
      s('box',timber,0,.415,0,3.23,.861,1.143);
      s('box',wood,0,.88,0,3.425,.157,1.261);
      for(const side of sides)s('box',ink,1.5*side,1.58,-.38,.112,3.16,.126);
      for(let i=-4;i<=4;i++){
        const hue=i%2?cream:awning;
        s('box',hue,i*.4,2.733,0,.404,.12,1.854,.283);
        s('box',hue,i*.4,2.296,.898,.401,.376,.065);
        s('sphere',hue,i*.4,2.126,.894,.392,.361,.064);
      }
      for(let j=-1;j<2;j++){
        if(theme===0){
          s('box',0xb48e56,j,.986,0,.927,.14,.964);
          for(let k=0;k<9;k++)s('pip',[0x9e1728,0xd13a16,0xffbe29][j+1],j+(k%3-1)*.24,
            1.172+(k===4?.149:0),Math.floor(k/3-1)*.236,.269,.293,.262,.14,rnd());
        }else if(theme===1){
          for(let k=0;k<3;k++)s('rod',[0x244d84,0x1b878d,0xc44127][k],j,1.11+k*.274,0,.254,.844,.251,.025,0,quarter);
        }else{
          lantern(j,1.831,.267,.771);
        }
      }
    });
  }
  at(well.x,0,well.z,0,()=>{
    s('rod',0x246369,0,.415,0,1.815,.131,1.813);
    for(let i=0;i<14;i++)for(let j=0;j<3;j++){
      const a=(i+j/2)*TAU/14;
      s('box',j===2?0xcdb28c:0x90745c,.862*Math.sin(a),.126+.239*j,.862*Math.cos(a),.421,.235,.277,0,a);
    }
    for(const side of sides)s('box',timber,side*.93,1.181,0,.144,2.391,.159);
    stick(wood,[-1.216,2.138,0],[1.216,2.138,0],.149);
    s('rod',0xdfb471,0,1.426,0,.035,1.37,.031);
    s('jar',wood,0,.92,0,.488,.513,.486);
  });
  at(stage.x,altitude(stage.x,stage.z),stage.z,0,()=>{
    s('box',brick,0,.317,0,stage.w,.634,stage.d);
    s('box',0xeac082,0,.68,0,stage.w+.219,.138,stage.d+.244);
    // The skirt is made of indigo print panels. Raised trim catches the footlights.
    s('box',0x0c3948,0,.317,2.767,stage.w,.565,.04);
    for(const y of [.058,.577])s('box',0xe59021,0,y,2.792,stage.w,.046,.035);
    for(let i=-5;i<=5;i++){
      const x=i*.905;
      s('box',0xf2c575,x,.32,2.818,.317,.317,.042,0,0,Math.PI/4);
      s('box',0x13525b,x,.32,2.844,.249,.249,.022,0,0,Math.PI/4);
      for(const side of sides){
        s('sphere',cream,x+side*.074,.32,2.863,.116,.057,.035);
        s('sphere',cream,x,.32+side*.074,2.863,.057,.116,.035);
        s('sphere',0xd37735,x+side*.303,.32,2.82,.082,.077,.033);
      }
      s('box',0xd5451c,x,.32,2.855,.083,.083,.043,0,0,Math.PI/4);
    }
    s('box',garnet,0,3,-2.55,stage.w,5,.376);
    for(let i=-12;i<=12;i++)s('rod',i%2?0xb51913:0x951e1f,i*.387,2.986,-2.299,.491,4.82,.494);
    for(const side of sides){
      for(const x of [3.53,4.73])s('rod',red,x*side,2.774,2.244,.333,5.53,.335);
      for(const x of [1.07,2.02,2.93])lantern(x*side,4.454,2.286,.996);
      s('box',0x853228,side*4.154,2.756,2.234,.999,4.83,.285);
      sign(side>0?'一声传十里':'满座听乡音',side*4.167,2.901,2.417,.61,3.734);
    }
    s('box',0x682927,0,5.35,2.211,10.7,.819,.498);
    sign('口头集',0,5.263,2.51,3.132,1.061);
    s('rod',0xf4ae42,0,3,-1.981,3.539,.175,3.539,quarter);
    s('rod',0xcd3824,0,3,-1.859,3.295,.169,3.295,quarter);
    for(let i=0;i<10;i++){
      const p=i*TAU/10;
      s('sphere',0xf0b457,Math.cos(p)*.898,3+Math.sin(p)*.898,-1.746,1.094,.417,.162,0,0,p);
    }
    s('sphere',0xf8d47f,0,3,-1.637,1.17,1.17,.205);
    roof(12.763,7.483,5.89,1.871,slate,true);
  });
}
