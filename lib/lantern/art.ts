import type {Cell} from './rules';

type Paint=string|CanvasGradient;
const TAU=Math.PI*2;
const {sin,cos}=Math;
const skies=[
  ['#537fbb','#ffbe92','#ffecbb','#417fa3','#113957','#102b46'],
  ['#227998','#83dfd7','#fff2bf','#2497a0','#0e495e','#092b45'],
  ['#141f4c','#72518d','#ef9e96','#484779','#202d5e','#0a1b34'],
  ['#452b71','#fc7a83','#ffdc9c','#b4548c','#452678','#201540'],
];

export function illustrator(c:CanvasRenderingContext2D){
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
    c.fillStyle=color;c.font=(bold?'bold ':'')+size+'px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.fillText(value,x,y,max);
  }
  function star(x:number,y:number,r:number,on:boolean){
    const p=[];
    for(let i=0;i<10;i++){
      const a=i*TAU/10-Math.PI/2,rad=(i%2?.51:1)*r;
      p.push(x+rad*cos(a),y+rad*sin(a));
    }
    poly(p,on?'#ffe292':'#42647a');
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
  function harbor(t:number,chapter:number,stage:number){
    const pal=skies[chapter];
    rect(-400,-400,1200,561,0,gradient(0,164,...pal.slice(0,3)));
    const sunX=111+sin(t*.12)*8;
    if(stage>=6){
      const veil=gradient(20,110,'rgba(42,255,225,0)','rgba(117,255,203,.67)','rgba(156,213,255,0)');
      for(let i=0;i<96;i++){
        const x=i*4,y=34+20*sin(i*.09+t*.5)+9*sin(i*.16);
        poly([x,y-55,x+5,y-55,x+31,y+75,x+27,y+75],veil);
      }
    }
    for(let i=3;i>=0;i--)disk(sunX,108,24+i*10,i?'rgba(255,239,172,.12)':'#fff4bd');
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
      const p=[-420,170];
      for(let x=-420;x<=800;x+=18){
        const altitude=sin(x*.029+i*2)*13+cos(i*3+x*.073)*5+sin(x*.157)*3;
        p.push(x,133+altitude+i*10);
      }
      poly([...p,800,170],['rgba(106,94,139,.29)','rgba(44,86,112,.39)','#39617a'][i]);
    }
    rect(-420,158,1220,1000,0,gradient(158,580,...pal.slice(3)));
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
    rect(-400,-400,1200,472,0,gradient(-15,87,'rgba(5,22,46,.55)','rgba(5,22,46,0)'));
  }

  function island(x:number,y:number,unit:number,cell:Cell,mask:number,lit:boolean,highlight:boolean,rotation:number,t:number){
    c.save();c.translate(x,y);c.scale(unit/100,unit/100);
    if(!mask){
      c.scale(1,.42);disk(0,5,22,'rgba(175,240,247,.09)');disk(0,6,17,'rgba(16,52,74,.5)');
      poly([-13,4,-5,-17,5,-11,11,5,1,13],'#466678');poly([-13,4,-5,-17,0,-1,1,13],'#708796');c.restore();return;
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
    if(lit){
      for(let i=0;i<4;i++){
        if(mask&(1<<i))disk(0,-(8+(t*25)%30),2.9,'#fff');
        c.rotate(Math.PI/2);
      }
    }
    c.rotate(-rotation);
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
  return {text,rect,line,disk,poly,star,harbor,island,lighthouse,gradient};
}
