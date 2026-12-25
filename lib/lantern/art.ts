import type {Cell} from './rules';

type Paint=string|CanvasGradient;
const TAU=Math.PI*2;
const {sin,cos}=Math;
const skies=[
  ['#537fbb','#ffbe92','#ffecbb','#417fa3','#113957','#102b46'],
  ['#227998','#83dfd7','#fff2bf','#2497a0','#0e495e','#092b45'],
  ['#141f4c','#72518d','#ef9e96','#484779','#202d5e','#0a1b34'],
  ['#452b71','#fc7a83','#ffdc9c','#b4548c','#452678','#201540'],
  ['#172857','#5c83b7','#ffd0b3','#186c8f','#16375d','#0a1c3f'],
];

export function illustrator(c:CanvasRenderingContext2D){
  let pixelScale=1;
  function setScale(value:number){pixelScale=value;}
  function gradient(y:number,h:number,...colors:string[]){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function rect(x:number,y:number,w:number,h:number,r:number,color:Paint){
    r=Math.min(w/2,h/2,r);
    c.beginPath();c.moveTo(x+r,y);
    c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
    c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
    c.fillStyle=color;c.fill();
  }
  function disk(x:number,y:number,r:number,color:Paint){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function poly(points:number[],color:Paint){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function line(points:number[],color:string,width:number){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();
  }
  function text(value:string,x:number,y:number,size=17,color='#fffbec',bold=false,align:CanvasTextAlign='center',max=374){
    const logical=Math.max(size,(size>=16?16:14)/pixelScale);
    c.fillStyle=color;c.font=(bold?'bold ':'')+logical+'px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.fillText(value,x,y,max);
  }
  function star(x:number,y:number,r:number,on:boolean){
    const p=[];
    for(let i=0;i<10;i++){
      const a=i*TAU/10-Math.PI/2,rad=(i%2?.51:1)*r;
      p.push(x+rad*cos(a),y+rad*sin(a));
    }
    poly(p,on?'#ffe292':'#78969e');
  }
  function lighthouse(x:number,y:number,scale:number,on:boolean,t:number){
    c.save();c.translate(x,y);c.scale(scale,scale);
    if(on){
      const swivel=cos(t*.68);
      poly([0,-42,swivel*162,-68,swivel*162,-22],'rgba(255,246,171,.21)');
      disk(0,-42,16,'rgba(255,223,122,.18)');
    }
    poly([-11,0,-6,-36,6,-36,11,0],'#fff1c9');
    for(const i of [0,1]){
      const h=i*16;
      poly([-7-h*.12,-31+h,7+h*.12,-31+h,8+h*.12,-24+h,-8-h*.12,-24+h],'#da6549');
    }
    poly([1,0,1,-36,6,-36,11,0],'rgba(62,38,52,.25)');
    rect(-10,-38,20,4,1,'#193b52');rect(-6,-48,12,10,1,on?'#ffef8d':'#32506a');
    if(on)disk(0,-43,3,'#fffde6');
    poly([-10,-48,0,-56,10,-48],'#b94338');line([0,-56,0,-60],'#263e52',1.4);
    rect(-2,-6,4,6,1,'#224155');c.restore();
  }
  function cottage(x:number,y:number,s:number){
    c.save();c.translate(x,y);c.scale(s,s);
    rect(-9,-12,18,13,1,'#fff0bc');
    poly([3,-12,9,-12,9,1,3,1],'#b67659');
    rect(4,-21,3,9,0,'#683a43');
    poly([-12,-11,-5,-21,3,-11],'#ff9971');
    poly([-5,-21,5,-21,13,-11,3,-11],'#b44243');
    rect(-6,-8,5,9,1,'#664659');rect(0,-9,5,5,1,'#ffc65d');
    disk(2,-7,6,'rgba(255,189,60,.28)');c.restore();
  }
  function village(t:number,stage:number){
    if(stage>=5){
      for(const x of [115,194]){
        rect(x,113,4,43,1,'#4d3f59');disk(x+2,112,2.6,'#fff5b3');
      }
      line([87,153,116,147,196,147,225,153],'#443955',3);
      for(let i=0;i<=10;i++){
        const x=117+8*i,y=113+23*sin(i*Math.PI/10);
        line([x,y,x,147],'#6b4b59',1);disk(x,y,2,'#fff6ae');
      }
    }
    if(stage>=4){
      const x=211+10*sin(t*.25),y=84+5*sin(t*.45);
      line([x-6,y+9,x,y+22,x+6,y+9],'#523643',1);
      rect(x-3,y+20,6,5,1,'#6e4244');
      disk(x,y,14,gradient(y-14,28,'#ffe59c','#f16760','#8d3553'));
      poly([x,y-14,x-7,y-6,x-7,y+4,x,y+14,x+7,y+4,x+7,y-6],'#ffe4a0');
      disk(x-7,y-7,3,'#fff3d0');
    }
    if(stage>=3){
      poly([0,166,21,142,58,137,98,145,118,166],'#314f66');
      for(const i of [0,1,2,3,4]){
        const x=11+i*18;
        cottage(x,153+sin(i*2)*6,.72+i*.1);
        for(let j=0;j<4;j++)rect(x-4+sin(i+j+t)*3,167+4*j,7,1.6,.8,'#ffc876');
      }
    }
    if(stage>=2){
      poly([212,161,220,125,232,125,239,161],'#ffe9ae');
      poly([228,161,226,125,232,125,239,161],'#b16d50');
      rect(220,150,6,11,3,'#5a4053');poly([215,126,226,115,237,126],'#a43748');
      c.save();c.translate(226,128);c.rotate(t*.5+.6);
      for(let i=0;i<4;i++){
        line([0,0,0,-23],'#513a4c',1.7);
        poly([0,-9,5,-7,6,-22,0,-23],'#fff5ce');c.rotate(TAU/4);
      }
      disk(0,0,3,'#833e43');c.restore();
    }
    if(stage>=1){
      for(let i=0;i<6;i++){
        const x=176+i*14;
        rect(x,160,4,16,1,'#56374a');rect(x,159,4,3,1,'#fcce90');
        if(i%2===0){
          line([x+2,163,x+2,152],'#492f40',1.8);
          disk(x+2,152,8,'rgba(255,190,80,.24)');disk(x+2,152,3,'#fff098');
          rect(x-3+sin(t+i)*3,179,11,1.6,1,'#ffd27e');
        }
      }
      rect(170,164,84,5,1,'#965248');rect(170,164,84,2,1,'#f1ae65');
    }
  }
  // The two shores have different silhouettes. Keep interactive channels on higher contrast than the scenery.
  function headland(edge:number,side:number,t:number,night:boolean){
    c.save();c.translate(side<0?0:390,0);c.scale(side,1);
    const span=edge-195;
    const village=side<0;
    const start=Math.max(34,span*(village?.16:.29));
    const coast=night?'#38385d':'#38647c';
    const top=[start,173];
    for(let x=start+6;x<=span+36;x+=14){
      const y=165-Math.min(46,(x-start)*.39)-11*sin(x*.035+side)-9*sin(x*.103);
      top.push(x,y);
    }
    poly([...top,span+36,173],coast);
    const left=start+(village?40:16);
    for(let i=0;i<(village?14:29);i++){
      const x=left+((i*.38197)%1)*Math.max(76,span-left);
      const y=158-Math.min(31,(x-left)*.22),w=(village?4:6)+i%6;
      const color=i%3?(night?'#252745':'#234955'):(night?'#2b355b':'#2d5861');
      poly([x-w,y+9,x,y-12-w*2.8,x+w,y+9],color);
      poly([x-w*.72,y-3,x,y-25-w*2,x+w*.72,y-3],color);
    }
    const rocks=[start,187,start+16,179,start+48,172,start+59,163,start+96,165,start+129,146,
      start+175,150,start+203,136,span+55,138,span+55,183];
    poly(rocks,night?'#262541':'#143e51');
    poly([start+36,177,start+59,163,start+96,165,start+129,146,start+195,150,start+128,157,start+102,171],
      night?'#495070':'#40776e');
    if(village){
      for(let i=0;i<7;i++)cottage(start+62+i*23,162-i%3*6-Math.min(i*2.2,14),.69+i%3*.2);
      line([start+5,183,start+57,183,start+104,176],'#603f44',4);
      for(let i=0;i<4;i++){
        const x=start+15+i*21,y=i===3?180:183;
        rect(x,y-14,3,19,1,'#473440');
        disk(x+1,y-14,8,'rgba(255,184,83,.19)');
        disk(x+1,y-14,2.4,'#ffe39c');
        rect(x-4+sin(t+i)*3,y+18,9,1.4,.7,'#ffc470');
      }
    }else{
      const x=start+56,y=163;
      line([x,y,x,y-43],'#473440',2);
      poly([x,y-43,x-19+sin(t*2)*3,y-41,x-12,y-37,x-19,y-33,x,y-33],'#f47b56');
      for(let i=0;i<4;i++)poly([start+i*36,190-i*2,start+i*36+9,184-i*2,start+i*36+21,190-i*2],'#1c394c');
    }
    for(let i=0;i<32;i++){
      const x=start+31+(i*39.8%161)+sin(t+i)*4;
      rect(x,184+i*13.7%41,3+i%12,1.5,1,village&&i%3?'rgba(255,206,126,.57)':'rgba(199,247,246,.31)');
    }
    c.restore();
  }
  function reef(half:number,bottom:number,t:number,night:boolean){
    const width=Math.min(half-181,280);
    const near=night?'#091834':'#082238';
    const far=night?'#151f42':'#0c3649';
    for(const side of [-1,1]){
      c.save();c.translate(195+half*side,bottom);c.scale(-side,1);
      // Sea grass bends at the tip, anchored in the dark rock in the foreground.
      for(let i=0;i<15;i++){
        const x=(i*.618%1)*width*.81;
        const height=(width-x*.78)*(.3+.47*(.5+.5*sin(i*13+side)));
        const sway=height*(.18*sin(i*3.1+t*.48)+.11);
        const tip=x+sway;
        poly([x-6,0,x-9,-height*.27,tip-6,-height*.73,tip,-height,tip+4,-height*.56,x+7,-height*.23,x+12,0],
          i%2?far:near);
        if(i%3===1&&width>95){
          const u=(t*.12+i*.233)%1;
          const x1=x+42+sin(i+t*.7)*6;
          disk(x1,-height*(1+u),4.5-u*3,'rgba(161,232,232,.13)');
          disk(x1-1,-height*(1+u)-1,1.1,'rgba(201,252,240,.32)');
        }
      }
      poly([-6,-width*.42,width*.17,-width*.32,width*.3,-width*.14,width*.58,-width*.19,width,0,-6,4],near);
      if(width>84){
        c.save();
        const base=side===1?.49:.58;
        c.translate(width*(.6+sin(t*.09+side)*.18),-bottom*base+sin(t*.43)*6);
        for(let i=0;i<6;i++){
          const x=sin(i*5+side)*width*.22,y=i*11-25+cos(t*.46+i)*5;
          const r=3.1+sin(i+side)*1.4;
          const color=night?'rgba(140,170,223,.26)':'rgba(132,218,225,.29)';
          const tail=x-(3.7+.6*sin(i+t*2.3))*r;
          poly([tail,y-r,x-r*2.1,y,x-r*.5,y-r,x+r,y-r*.56,x+r*2,y,x+r,y+r*.6,x-r*.5,y+r,x-r*2.1,y,tail,y+r],color);
          disk(x+r,y,r*.2,'rgba(255,239,167,.37)');
        }
        c.restore();
      }
      c.restore();
    }
  }
  function harbor(t:number,chapter:number,stage:number,half=280,bottom=760){
    const pal=skies[chapter];
    const left=195-half,right=195+half;
    rect(left,-400,half*2,561,0,gradient(0,164,...pal.slice(0,3)));
    const sunX=111+sin(t*.12)*8;
    if(stage>=6){
      const veil=gradient(20,110,'rgba(42,255,225,0)','rgba(117,255,203,.67)','rgba(156,213,255,0)');
      for(let i=0;i<96;i++){
        const x=i*4,y=34+20*sin(i*.09+t*.5)+9*sin(i*.16);
        poly([x,y-55,x+5,y-55,x+31,y+75,x+27,y+75],veil);
      }
    }
    const night=chapter>=2;
    for(let i=5;i>=0;i--)disk(sunX,105,25+i*9,i?'rgba(255,220,142,.105)':gradient(80,50,'#fffeda','#ffda8a'));
    if(night){
      disk(sunX+8,98,23,gradient(73,52,'#66558b','#be7b99'));
      for(let i=0;i<40;i++){
        const x=left+i*93.51%(half*2),y=7+i*71.9%99;
        disk(x,y,1+sin(i*33+t*.8)*.5,'rgba(255,250,210,.74)');
      }
    }
    for(let i=0;i<Math.floor(half/76);i++){
      const x=left+i*149+sin(t*.11+i)*11,y=90+sin(i*27)*20;
      poly([x-69,y,x-21,y-4,x-1,y-9,x+19,y-9,x+46,y-3,x+82,y-2,x+46,y+2,x-63,y+3],night?'rgba(254,177,177,.2)':'rgba(255,239,196,.26)');
    }
    for(let i=0;i<5;i++){
      const x=19+i*86+sin(t*.13+i)*9,y=76+sin(i*9)*21;
      poly([x-44,y,x-21,y-2,x-11,y-8,x+3,y-10,x+18,y-3,x+48,y],'rgba(255,244,216,.37)');
    }
    for(let i=0;i<22;i++){
      const x=(i*87.81+t*1.4)%510-64,y=58+i*73%70;
      if(chapter>=2)disk(x,y,1.25,'#fff7d4');
      else rect(x,y,9+(i%7)*5,1.6,1,'rgba(255,255,255,.43)');
    }
    for(let i=0;i<3;i++){
      const p=[left-6,170];
      for(let x=left-6;x<=right+18;x+=18){
        const altitude=sin(x*.029+i*2)*13+cos(i*3+x*.073)*5+sin(x*.157)*3;
        p.push(x,133+altitude+i*10);
      }
      poly([...p,right+18,170],['rgba(106,94,139,.29)','rgba(44,86,112,.39)','#39617a'][i]);
    }
    rect(left,158,half*2,bottom,0,gradient(158,580,...pal.slice(3)));
    if(half>279){
      for(const side of [-1,1])headland(half,side,t,night);
      for(let i=0;i<Math.ceil(half*.19);i++){
        const wing=(half-195)*((i*.41421356)%1);
        const x=(i%2?-wing:390+wing)+sin(i*7+t*.35)*7;
        const y=203+(i*.6180339%1)*(bottom-201);
        rect(x,y,5+i%23,1.3,.65,'rgba(183,245,250,.15)');
        if(i%9===1&&y<425)disk(x-2,y+1,1.5,'rgba(255,232,148,.49)');
      }
    }
    reef(half,bottom,t,night);
    const rays=gradient(158,407,'rgba(201,255,249,.12)','rgba(137,237,255,0)');
    for(let i=0;i<5;i++){
      const x=i*99-21+7*sin(t*.33+i);
      poly([x,158,x+10,158,x-56,565,x-144,565],rays);
    }
    for(let i=0;i<135;i++){
      const x=((i*97.51+sin(i+t*.55)*7)%565)-70;
      const y=161+(i*83.47)%597;
      rect(x,y,4+i%23,1.3,1,'rgba(190,246,250,.16)');
    }
    for(let i=0;i<14;i++)rect(sunX-28+sin(i*8+t)*10,161+i*2.8,62-i*3,1.35,.6,'rgba(255,235,177,.52)');
    poly([205,167,230,154,256,150,276,139,305,140,331,154,358,158,369,167],'#173a50');
    poly([229,154,255,149,279,139,305,140,328,152,292,146,281,149],'#699271');
    for(const x of [253,261,310,317,328,336]) {
      const y=150+Math.abs(x-288)*.18;
      poly([x-7,y,x,y-22-(x%13),x+7,y],'#214b50');
    }
    lighthouse(288,143,1.21,true,t);
    cottage(269,148,.89);
    village(t,stage);
    for(let i=0;i<5;i++){
      const x=313+i*13;
      rect(x-7,164-i%2*4,20,2,1,'rgba(252,241,188,.51)');
      rect(x-6+sin(i+t)*3,169+i*3,14,1,1,'rgba(135,224,228,.73)');
    }
    for(let i=0;i<3;i++){
      const x=155+i*16+sin(t*.19)*28,y=86+sin(i+t*.66)*5+i*6;
      line([x-5,y-2+cos(t*2+i),x,y+1,x+5,y-2+cos(t*2+i)],'#334b65',1.5);
    }
    const x=103+cos(t*.14)*41,y=175+sin(t*1.83)*1.6;
    for(let i=0;i<4;i++)rect(x-18+sin(t+i*2)*5,y+5+i*2.8,36-i*6,1.5,1,'rgba(255,209,136,.5)');
    poly([x-19,y,x+19,y,x+12,y+6,x-12,y+6],'#5e3740');
    line([x-18,y,x+18,y],'#e49c5f',2);
    line([x,y,x,y-31],'#593642',1.6);
    poly([x,y-31,x+12,y-29,x,y-25],'#ed5b49');
    poly([x-2,y-27,x-2,y-3,x-16,y-3],'#fff7da');poly([x+2,y-20,x+2,y-3,x+14,y-3],'#ffbb7b');
    poly([x-2,y-11,x-2,y-3,x-16,y-3],'#f7d293');
    rect(left,-400,half*2,472,0,gradient(-15,87,'rgba(5,22,46,.62)','rgba(5,22,46,0)'));
  }

  // Long, faint silhouettes below the board leave the brighter surface channels readable.
  function pod(cx:number,cy:number,t:number){
    for(let i=0;i<2;i++){
      c.save();
      const side=i?1:-1;
      c.translate(cx+side*(62+31*sin(t*.21)),cy+side*(88+6*sin(t*.36+i)));
      c.scale(i?-.83:1,i?.83:1);
      c.rotate(.2*sin(t*.25+i)-.24);
      const fin=sin(t*.88+i)*7;
      poly([-66,fin,-89,fin+15,-76,fin,-87,fin-16,-67,fin-9,-57,fin-4,
        -21,-12,-3,-18,14,-18,29,-15,42,-10,52,-6,55,0,52,6,42,11,
        29,15,10,18,-14,13,-49,6,-58,fin+4],'rgba(4,28,55,.23)');
      for(const d of [-1,1]){
        poly([14,d*13,-6,d*28,-30,d*(36+fin*.5),-17,d*22,-6,d*12],'rgba(3,29,55,.21)');
        const y=d*20+4*sin(t+.3*i);
        line([44,y*.7,32,y*.95,13,y,-2,y*.88],'rgba(187,248,255,.13)',1.4);
      }
      for(let j=0;j<6;j++){
        const u=(j/6+t*.13)%1;
        const x=-42-40*u,y=-6+sin(j*9+t)*8-18*u;
        disk(x,y,2+u*1.8,'rgba(177,238,255,.11)');
        disk(x+1,y-1,.9,'rgba(219,253,255,.36)');
      }
      c.restore();
    }
  }
  // Two little pilots. Mirror the silhouette between banks, keeping the eye oriented towards the crossing.
  function whale(x:number,y:number,scale:number,right:boolean,lit:boolean,t:number){
    c.save();c.translate(x,y);c.scale(right?-scale:scale,scale);
    const lift=sin(t*2.3+(right?1:0));
    c.translate(0,lift*2);
    c.rotate(-.09+lift*.055);
    const crest=right?'#f1c2ff':'#b8ffff',fin=right?'#7358b2':'#117795';
    const body=gradient(-18,33,crest,right?'#b18ae8':'#42cadd',fin);
    const spray=lit?'#fff6ad':'#a8e8fc';
    const y1=-31+sin(3*t)*2;
    line([6,-14,4,-24,-1,y1,-7,y1-1],spray,2);
    line([6,-15,9,-22,13,-25,17,-24],spray,2);
    disk(-9,y1,2.7,spray);disk(19,-22,2,spray);disk(9,y1-5,2,spray);
    poly([-7,-7,-22,0,-29,-5,-31,-14,-36,-19,-36,-8,-47,-12,-44,-5,-33,0,-26,9,-11,15],body);
    poly([-29,-4,-35,-8,-46,-11,-41,-6,-34,-4],crest);
    poly([-21,4,-18,-6,-13,-13,-5,-17,6,-18,16,-16,23,-11,28,-4,29,3,26,10,19,15,8,18,-3,18,-15,14],body);
    poly([-25,6,-11,10,4,11,18,9,28,4,26,11,17,17,7,19,-4,18,-15,14],lit?'#fff7cf':'#e2fbfe');
    line([5,11,18,9,27,5],fin,1.5);
    for(let k=0;k<3;k++)line([9+k*4,12-k,8+k*4,16-k],'#99bdce',1);
    line([-13,-10,-5,-14,6,-15,12,-14],crest,2.2);
    poly([-7,6,-4,12,-6,18,-15,23,-19,22,-15,16,-14,9],fin);
    line([-7,11,-10,17,-16,21],crest,1.4);
    for(let i=0;i<3;i++)disk(-17+5*i,1-2*i,1.6,crest);
    disk(15,.4,4.6,'#102c4e');disk(16,-1.3,1.7,'#fff');
    line([6,5,10,5],'#ffae9b',2.9);
    if(lit)star(-6,-6,6,true);
    c.restore();
  }
  function tide(ax:number,ay:number,bx:number,by:number,unit:number,lit:boolean,phase:number){
    // Bend early into the open sea. A wide vertical crossing never hides a neighbouring outlet.
    const arc=(u:number)=>{
      const p=2*u-1;
      return {x:(ax+bx)/2+(bx-ax)*(.12*p+.2*p**3),
        y:ay+(by-ay)*(.5-.5*cos(Math.PI*u))-sin(Math.PI*u)*unit*.34};
    };
    const path=[];
    for(let i=0;i<=36;i++){
      const {x,y}=arc(i/36);
      path.push(x,y);
      if(!lit&&i%2===0)disk(x,y,i%4===0?2.5:1.5,'#b8efff');
    }
    if(!lit)return;
    line(path,'rgba(253,162,106,.3)',13);
    line(path,'#ffb755',5);
    line(path,'#fff7b2',2.3);
    for(let j=0;j<3;j++){
      const {x,y}=arc((phase+j/3)%1);
      disk(x,y,10,'rgba(255,234,127,.27)');star(x,y,j?4.2:7,true);
      disk(x,y,1.9,'#fff');
    }
  }
  function island(x:number,y:number,unit:number,cell:Cell,mask:number,lit:boolean,highlight:boolean,rotation:number,t:number){
    c.save();c.translate(x,y);c.scale(unit/100,unit/100);
    if(!mask){
      const seed=x*3+y;
      c.scale(.88+.16*sin(seed),.4+.06*cos(seed));
      disk(0,5,22+sin(seed+t)*2,'rgba(175,240,247,.11)');disk(0,6,17,'rgba(16,52,74,.5)');
      poly([-13,4,-5,-17,5,-11,11,5,1,13],'#456074');poly([-13,4,-5,-17,0,-1,1,13],'#719298');
      line([-18,13,-7,15,7,14],'rgba(178,242,240,.34)',2.1);
      c.restore();return;
    }
    if(highlight){
      const n=sin(t*5)*2;
      rect(-49-n,-51-n,98+2*n,104+2*n,23,'#fff08c');
    }
    // Cut cliffs face the player. The rim catches light from the upper left.
    rect(-43,-32,90,86,21,'rgba(3,19,40,.57)');
    rect(-45,-37,90,85,18,gradient(24,25,'#bb7450','#673d44'));
    poly([-45,20,-29,34,-22,48,-34,46,-44,37],'#e59759');
    poly([-29,34,-14,35,-11,44,-22,48],'#a65443');
    poly([-11,36,13,36,7,48,-6,46],'#d28d57');
    poly([14,35,35,32,24,46,17,48],'#a1654c');
    poly([30,36,45,19,44,36,37,44,25,48],'#563a48');
    rect(-45,-41,90,81,17,lit?'#93713d':'#185459');
    rect(-45,-46,90,82,17,cell.fixed?'#d8e0cc':lit?'#fff6a8':'#c1f8b5');
    rect(-44,-43,88,78,16,cell.fixed?gradient(-43,78,'#a9c0bc','#58819a'):lit?gradient(-43,78,'#dfeb77','#72c36b','#3b996b'):gradient(-43,78,'#91dda0','#49b587','#17807c'));
    poly([30,-42,43,-29,43,21,30,34,14,34,35,16,38,-29],'rgba(0,52,68,.18)');
    for(const side of [-1,1]){
      const u=side*28,v=-side*24-4;
      disk(u+2,v+4,7,'rgba(17,65,73,.4)');
      disk(u,v,7,lit?'#7eaf46':'#298065');
      disk(u-1,v-2,5,lit?'#fff095':'#afe079');
      disk(u+6,v+5,3.5,lit?'#ffc258':'#66b669');
      disk(u-7,v+6,2,'#fff3c6');
    }
    if(!cell.fixed){
      line([-32,25,-26,21,-24,27,-20,24],lit?'#c5ed82':'#8fdfa2',2.8);
      disk(-27,20,2.8,'#ff987e');disk(-21,24,2,'#fff4a4');
    }
    c.translate(0,-4);c.rotate(rotation);
    for(const [col,w] of [[lit?'#ab713a':'#154e61',28],[lit?'#f99c34':'#207395',21],[lit?'#ffcf62':'#57c4d9',15],[lit?'#fff6b9':'#a5e9eb',6]] as const){
      for(let i=0;i<4;i++){
        if(mask&(1<<i))line([0,0,0,-(rotation?35:43)],col,w);
        c.rotate(Math.PI/2);
      }
    }
    c.rotate(-rotation);
    if(cell.whale!==undefined){
      disk(0,0,33,lit?'#fff0a4':'#c7edf6');
      disk(0,0,30,gradient(-30,60,'#0d3852','#205574','#72dfe1'));
      whale(0,1,.84,cell.whale%5===1,lit,t);
      c.restore();return;
    }
    if(cell.lamp){
      if(lit){
        disk(0,0,29+2*sin(t*3),'rgba(255,226,97,.36)');
        disk(0,0,24,'rgba(255,243,128,.45)');
        for(let i=0;i<4;i++)star(cos(i*1.57+t)*27,sin(i*1.57+t)*27,3.5,true);
      }
      disk(0,3,20,'#123b52');disk(0,-1,19,gradient(-20,38,'#fff0a1','#c88744','#774446'));
      disk(0,-1,16,lit?'#ec8e22':'#274558');
      poly([0,-17,13,-1,0,14,-13,-1],lit?'#fffbad':'#ffce73');
      if(lit){
        poly([0,-17,0,0,-13,-1],'#fff');
        poly([0,0,13,-1,0,14],'#ffbd36');
        disk(0,-2,5,'#fffde6');
      }else poly([0,-11,8,-1,0,9,-8,-1],'#29445f');
    }
    if(cell.fixed&&mask!==15){
      disk(-27,-23,11,'#244050');line([-27,-30,-27,-17,-33,-22],'#eaf9fa',2.6);
      line([-27,-17,-21,-22],'#eaf9fa',2.6);line([-31,-26,-23,-26],'#eaf9fa',2.6);
    }
    if(cell.pair!==undefined){
      disk(26,22,14,'#953e6f');
      for(let i=-2;i<=2;i++)line([26,28,26+i*4,15+Math.abs(i)*2],'#ffe3d1',3);
    }
    c.restore();
  }
  // Draw only reciprocal edges. A single flowing highlight crosses the gap between both tiles.
  function flow(ax:number,ay:number,bx:number,by:number,unit:number,lit:boolean,phase:number){
    const dx=bx-ax,dy=by-ay;
    const bridge=[ax+dx*.32,ay+dy*.32,ax+dx*.68,ay+dy*.68];
    line(bridge,lit?'#fca63d':'#267b9a',unit*.204);
    line(bridge,lit?'#ffda76':'#58c8dc',unit*.146);
    line(bridge,lit?'#ffefae':'#adedef',unit*.068);
    if(lit){
      const p=.23+.54*phase;
      const x=ax+dx*p,y=ay+dy*p;
      disk(x,y,unit*.09,'rgba(255,251,153,.42)');
      line([x-dx*.076,y-dy*.076,x,y],'#fffde1',unit*.067);
      disk(x,y,unit*.044,'white');
    }
  }
  function guide(x:number,y:number,unit:number,t:number,first:boolean){
    const tip=y-unit*(first?.43:.32)+sin(t*5)*2;
    if(first){
      const h=tip-38;
      rect(x-47,h+2,94,31,14,'#1b3a59');
      rect(x-47,h,94,31,14,gradient(h,31,'#fff6be','#ffd574'));
      text('点这里',x+9,h+16,16,'#15344a',true);
      const a=x-28,b=h+16;
      c.beginPath();c.arc(a,b,7,.16*Math.PI,1.86*Math.PI);
      c.strokeStyle='#194963';c.lineWidth=2;c.stroke();
      poly([a+8,b-1,a+1,b-4,a+8,b-9],'#194963');
    }
    poly([x-9,tip-10,x+9,tip-10,x,tip+2],first?'#ffd574':'#ffffdd');
  }
  function burst(x:number,y:number,r:number,age:number){
    c.save();
    c.globalAlpha=1-age;
    for(let i=0;i<8;i++){
      const a=Math.PI*i/4,l=r*(.48+age*.3);
      line([x+l*cos(a),y+l*sin(a),x+(l+6)*cos(a),y+(l+6)*sin(a)],'#ffed99',2.4);
    }
    c.restore();
  }
  return {setScale,text,rect,line,disk,poly,star,harbor,island,lighthouse,gradient,flow,guide,burst,tide,whale,pod};
}
