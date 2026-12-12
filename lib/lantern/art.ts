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
  function harbor(t:number,chapter:number){
    const pal=skies[chapter];
    rect(-400,-400,1200,561,0,gradient(0,164,...pal.slice(0,3)));
    const sunX=111+sin(t*.12)*8;
    for(let i=3;i>=0;i--)disk(sunX,108,24+i*10,i?'rgba(255,239,172,.12)':'#fff4bd');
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
    rect(266,137,12,10,1,'#ffe2bc');poly([262,137,271,129,282,137],'#d95649');
    rect(268,140,4,4,1,'#ffb14b');
    for(let i=0;i<3;i++){
      const x=155+i*16+sin(t*.19)*28,y=86+sin(i+t*.66)*5+i*6;
      line([x-5,y-2+cos(t*2+i),x,y+1,x+5,y-2+cos(t*2+i)],'#334b65',1.5);
    }
    const x=71+cos(t*.14)*34,y=175+sin(t*1.83)*1.6;
    poly([x-16,y,x+16,y,x+10,y+5,x-10,y+5],'#412e39');
    poly([x-1,y-22,x-1,y-2,x-13,y-2],'#fff7da');poly([x+1,y-17,x+1,y-2,x+13,y-2],'#ffbb7b');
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
    rect(-45,-33,90,86,21,'rgba(5,17,36,.45)');
    rect(-45,-40,90,88,20,gradient(-40,89,'#ddb180','#8b6045','#584039'));
    rect(-45,-43,90,85,19,lit?'#998849':'#226852');
    rect(-45,-46,90,84,18,cell.fixed?'#b1c8bb':lit?'#faf1af':'#b9e9a0');
    rect(-45,-43,90,80,17,cell.fixed?gradient(-45,80,'#8cabab','#638497'):lit?gradient(-45,80,'#addd79','#64b570'):gradient(-45,80,'#79c997','#41967b'));
    for(let j=0;j<6;j++)disk((j%2?1:-1)*(25+(j*13)%11),-30+(j*17)%51,1.9,'rgba(255,252,191,.52)');
    c.translate(0,-4);c.rotate(rotation);
    for(const [col,w] of [['#174e61',26],['#286785',20],[lit?'#ffcf62':'#80c1d1',14],[lit?'#fff6b9':'#a1d6d8',6]] as const){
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
      if(lit)disk(0,0,25,'rgba(255,226,97,.35)');
      disk(0,0,19,'#163953');disk(0,0,15,lit?'#e1902e':'#415167');
      poly([0,-13,10,0,0,13,-10,0],lit?'#fffdc4':'#ffce73');
      if(!lit)poly([0,-8,5,0,0,8,-5,0],'#3a5875');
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
