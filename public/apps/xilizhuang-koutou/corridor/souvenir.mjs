import {sandboxCode} from './souvenir-qr.mjs';
import {stampsInOrder,stampProgress} from './route.mjs';

const ink='#133d53', paper='#fff1cb', red='#ba3721', gold='#f9bd55', pine='#175459';
const script='"STXingkai","Xingkai SC","STKaiti","KaiTi","Kaiti SC",serif';
const type='"STZhongsong","Songti SC","Noto Serif CJK SC","SimSun",serif';
const tau=Math.PI*2;

// All coordinates belong to the printed artwork, independent of the map camera.
export function drawSouvenir(canvas,stamps){
  canvas.width=1080;
  canvas.height=1440;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  if(!c)throw new Error('无法创建纪念卡画布');
  c.save();
  c.lineCap=c.lineJoin='round';
  let seed=34177;
  function rand(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function gradient(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function shape(d,fill,stroke,w=1){
    const path=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(path);}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(path);}
  }
  function dot(x,y,r,color,ry=r,tilt=0){
    c.fillStyle=color;
    c.beginPath();c.ellipse(x,y,r,ry,tilt,0,tau);c.fill();
  }
  function ring(x,y,r,color,w){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
  }
  function rect(x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function at(x,y,s,angle,draw){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);draw();c.restore();
  }
  function text(str,x,y,size,color,font=type,align='center',weight=600){
    c.fillStyle=color;c.font=weight+' '+size+'px '+font;
    c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
  }
  function petals(x,y,r,color,center,n=5){
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      dot(x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58,r*.45,color,r*1.3/n,a);
    }
    dot(x,y,r*.25,center);
  }

  function sky(){
    rect(0,0,1080,940,gradient(0,590,'#a6d1ce','#f9edcb','#ffde9c','#e49a62'));
    dot(866,227,155,gradient(60,310,'#de5030','#fa8b42','#ffce68'));
    ring(866,227,163,'#fff0bf',2);
    for(let i=0;i<49;i++){
      const y=196+i*4;
      rect(718+rand()*85,y,rand()*188,.5+rand()*2,'#ffdf984a');
    }
    // Long cut-paper clouds, printed in several passes.
    for(const [x,y,s] of [[-88,74,.66],[404,52,.8],[872,113,.91],[-85,316,1.12],[367,335,.7],[807,368,1.2]]){
      at(x,y,s,0,()=>{
        shape('M-45 0H41Q59 -18 85 -10C90 -46 135 -48 149 -26Q183 -32 199 -10Q233 -15 251 0H343Z','#fff7d9');
        shape('M21 8H174M101 17H274M-17 24H90M292 17H326',null,'#ffefc2',4);
      });
    }
    for(const [x,y,s] of [[173,330,.44],[213,304,.63],[264,317,.38],[995,167,.46],[951,151,.33]]){
      at(x,y,s,-.12,()=>shape('M-27 -6Q-6 -9 0 0Q11 -14 28 -10Q10 -6 0 8Q-7 -2 -27 -6',ink));
    }
    at(53,152,1,-.043,()=>{
      const title='行唐乡路';
      for(let i=0;i<4;i++){
        const x=80+i*143,y=[0,7,-1,6][i];
        text(title[i],x+2,y+5,161,paper,script,'center',500);
        text(title[i],x,y,161,ink,script,'center',500);
      }
    });
    at(660,122,1,.03,()=>{
      shape('M-23 -42L22 -43L23 41L-22 42Z',red);
      shape('M-18 -37H18V36H-18Z',null,paper,1.6);
      text('河',0,-16,32,paper,script);text('北',0,17,32,paper,script);
    });
    text('西李庄村',79,264,46,ink,type,'left');
    text('口头镇',412,264,46,ink,type,'left');
    shape('M284 264H389L376 256',null,red,3);
    dot(284,264,6,red);
    if(stamps.has('touhu')){
      for(const [x,y,s,color] of [[758,114,.67,'#22665d'],[861,184,1,red],[978,100,.76,'#243d62']]){
        rect(x-2,0,4,y,ink);
        at(x,y,s,0,()=>{
          dot(0,0,54,paper,68);
          dot(0,0,50,color,64);
          shape('M-14 -59Q-64 0-14 59M14 -59Q64 0 14 59M0 -59V59',null,gold,3);
          for(const dy of [-63,54]){
            rect(-23,dy,46,10,ink);rect(-20,dy+4,40,2,gold);
          }
          dot(0,0,28,paper);
          petals(0,0,22,color,gold);
          rect(-2,63,4,25,ink);
          dot(0,79,8,red);
          shape('M-2 84L-9 119H9L2 84Z',color);
          rect(-7,113,14,3,gold);
        });
      }
    }
  }

  function hills(){
    const ranges=[
      [394,88,'#cf9068','#ffe998',0],[438,99,'#60928c','#edc57a',1.3],
      [490,87,'#397873','#acca90',2.1],[528,63,'#205d64','#79a37c',3.4],
    ];
    for(const [y,h,dark,lit,phase] of ranges){
      const points=[];
      let d='M-20 670';
      for(let x=-20;x<=1110;x+=9){
        const angle=x*.014+phase;
        const level=.39+.24*Math.cos(angle)+.11*Math.sin(angle*2.7)+.11*Math.cos(angle*6.2)+.09*rand();
        const top=y-h*level+35*Math.sin(x/328)+Math.floor(rand()*3)*3;
        d+='L'+x+' '+top;
        points.push([x,top]);
      }
      shape(d+'V670Z',gradient(y-h,y+200-(y-h),dark,'#ffe3a2'));
      c.save();c.clip(new Path2D(d+'V670Z'));
      for(const [x,top] of points){
        const depth=12+rand()*58;
        if(rand()>.49){
          c.globalAlpha=.16+rand()*.23;
          shape(`M${x} ${top-6}l-17 ${depth*.56} -29 ${depth*.6} 31 ${-depth*.35} 23 ${-depth*.85}Z`,lit);
        }
        c.globalAlpha=.2;
        for(let n=0;n<4;n++)dot(x+rand()*14,top+rand()*72,rand()*3,lit,1);
      }
      c.restore();
    }
    for(let i=0;i<90;i++){
      const x=rand()*1130-60,y=469+rand()*94;
      rect(x,y,rand()*140,rand()*2,'#ffedbb85');
    }
  }

  function tree(x,y,h,color,light){
    at(x,y,h/100,0,()=>{
      rect(-3,-61,6,65,'#594b32');
      for(let j=0;j<8;j++){
        const dx=(rand()-.5)*48,dy=-68+rand()*40;
        shape(`M0 -12L${dx} ${dy}`,null,'#56472e',2);
        dot(dx,dy,12+rand()*9,color,19+rand()*16);
        for(let i=0;i<8;i++)dot(dx+rand()*22-16,dy-rand()*26,rand()*4+1,light,2,-.4);
      }
    });
  }

  function house(x,y,s){
    at(x,y,s,0,()=>{
      const tile=rand()>.73?'#99472a':'#244857';
      shape('M-38 -2V-38H20L36 -21V0Z','#ffe8ad');
      shape('M13 0V-23L23 -38L37 -24V0Z','#c3874b');
      shape('M-47 -23L-31 -44L26 -46L11 -23ZM23 -45L43 -24H35Z',tile);
      shape('M-47 -23L11 -23M-32 -44L26 -46',null,'#ffc669',2);
      for(let i=0;i<8;i++)shape(`M${i*6-29} -42l-12 17`,null,'#f3b56766',1.7);
      rect(-18,-18,11,18,'#723b29');rect(-33,-16,9,10,ink);rect(-3,-16,9,10,ink);
      rect(21,-15,8,9,'#795231');
    });
  }
  function gate(){
    at(529,634,1.16,0,()=>{
      for(const dx of [-56,-29,29,56]){
        rect(dx-4,-59,8,61,'#973021');rect(dx-3,-54,2,47,'#f88140');rect(dx-6,-5,12,6,'#545444');
      }
      for(const side of [-1,1]){
        at(side*45,-43,.58,0,()=>{
          shape('M-47 -31Q-30 -19 -11 -43H11Q30 -19 47 -31L33 -15H-33Z',ink);
          rect(-30,-15,60,12,red);dot(1,12,10,'#f25524',14);rect(-1,26,2,8,gold);
        });
      }
      rect(-38,-82,76,35,'#9d3221');
      shape('M-53 -92Q-28 -82 -17 -110H17Q28 -82 53 -92L39 -76H-39Z',ink,paper,1.6);
      shape('M-51 -92Q0 -75 51 -92M-20 -110H20M-42 -52H42',null,gold,3);
      rect(-24,-75,48,20,ink);
      text('口头',0,-64,16,paper);
      for(const dx of [-22,22]){dot(dx,-37,6,'#ee4c20',8);rect(dx-1,-30,2,6,gold);}
    });
  }

  function farmland(){
    rect(0,554,1080,420,gradient(552,360,'#9baa65','#edb44d','#ce7a2b'));
    // Slivers of crops follow the turn of the road.
    for(let i=0;i<13;i++){
      const y=547+i*29;
      for(const side of [-1,1]){
        at(side===1?0:1080,y,1,0,()=>{
          c.scale(side,1);
          const dy=(rand()-.52)*92;
          const color=['#edbb52','#be722f','#a4a943','#e8a948','#407552','#c78a35'][Math.floor(rand()*6)];
          shape(`M0 -15Q290 ${dy} 595 -2V53Q312 ${dy+42} 0 49Z`,color);
          for(let j=0;j<6;j++){
            shape(`M0 ${-12+j*8} Q300 ${dy+8*j} 590 ${8*j}`,null,j%3?'#ffe39a85':'#633e264f',1+rand()*3);
          }
          for(let j=0;j<105;j++){
            const x=rand()*589;
            const top=dy*(x/590)*(1-x/590)*2;
            dot(x,top+rand()*24,rand()*6+1,rand()>.45?'#fff59d80':'#6838134d',1.4,rand()*.48);
          }
        });
      }
    }
    const road='M511 619C569 637 722 642 651 669C563 706 276 706 297 769C314 823 684 830 425 957L729 961C934 770 297 793 430 745C483 716 769 690 712 652C683 634 596 624 541 618Z';
    shape(road,'#ffde94','#856035',8);
    shape(road,null,'#ffedb9',4);
    shape('M526 621C587 639 745 646 670 669C524 715 218 733 404 780S777 842 571 946',null,'#f3b85f',5);
    shape('M353 752C419 711 648 706 693 666M388 802C553 839 730 855 528 943',null,'#fff5c9',5);
    c.save();c.clip(new Path2D(road));
    for(let j=0;j<1050;j++)dot(280+rand()*489,620+rand()*329,rand()*6,'#ad562537',1.2);
    c.restore();
    for(let i=0;i<37;i++){
      const x=rand()*1090;
      tree(x,568+rand()*22,25+rand()*57,pine,'#92af60');
    }
    for(let row=0;row<3;row++){
      for(let x=-10;x<1095;x+=36+row*14){
        if(x>448&&x<606)continue;
        const y=569+row*25+rand()*12;
        if(rand()<.25)tree(x,y,48+rand()*59,ink,'#c4a64e');
        else house(x,y,.59+row*.19);
      }
    }
    for(const [x,y,h] of [[388,615,129],[417,625,99],[634,607,98],[672,613,120],[151,676,169],[860,680,161],[950,657,209],[258,742,112],[802,747,97]]){
      tree(x,y,h,pine,'#96a249');
    }
    gate();
    house(116,679,1.6);house(210,652,1.28);house(937,675,1.42);
  }
  function rider(){
    // A bicycle on the last bend, with a basket lashed to its carrier.
    at(541,807,.94,.18,()=>{
      dot(12,41,95,'#95532854',10);
      for(const x of [-51,51]){
        ring(x,7,34,ink,6);ring(x,7,30,paper,2);
        for(let i=0;i<10;i++){
          const a=i*tau/10;
          shape(`M${x} 7l${Math.cos(a)*30} ${Math.sin(a)*30}`,null,'#764d30',1.4);
        }
      }
      shape('M-51 7L-19 -36L0 10L32 -34L-19 -36M-51 7L0 10M51 7L24 -56L35 -58M-70 -35H-24',null,ink,5);
      shape('M-77 -64L-36 -69L-38 -35H-71Z','#a3632d',ink,2);
      for(let i=0;i<4;i++)shape(`M-72 ${-58+i*7}l33 -3`,null,gold,2);
      for(let i=0;i<8;i++)dot(-72+rand()*32,-69+rand()*8,6,red);
      shape('M-18 -42L2 -35L-4 20M-15 -46L12 -48L16 -9',null,ink,13);
      shape('M-30 -41Q-38 -79 2 -98L12 -82L-10 -36Z','#c13a1c',ink,2);
      shape('M-3 -87L9 -64L30 -59',null,'#ef6932',10);
      dot(4,-105,13,ink,16);
      shape('M-19 -106Q0 -145 29 -107Z',gold,ink,2);
      shape('M-21 -106H32',null,ink,4);
      shape('M-1 -90Q-18 -94 -35 -87T-73 -89Q-44 -73 -25 -81T0 -83Z','#e04824');
    });
  }

  function kite(){
    shape('M815 337C762 392 574 370 495 444C394 535 571 618 560 755',null,'#71432c99',2);
    shape('M813 337C760 390 572 368 493 442C392 533 569 616 558 753',null,'#fff2c9',1.7);
    for(const [x,y,a] of [[632,390,-.24],[512,429,-.7],[463,519,.98],[525,612,1]]){
      at(x,y,1,a,()=>shape('M-1 0L-15 13L15 15L1 0L12 -12L-13 -16Z',red,paper,1.4));
    }
    at(812,318,.89,-.13,()=>{
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        shape('M69 132C164 165 32 221 137 279C67 220 178 169 78 124Z',side===1?red:ink,paper,1.7);
        shape('M63 125C156 159 17 189 62 235C35 185 170 163 74 120Z',gold);
        shape('M0 -30C66 -108 178 -67 268 -144Q266 -60 207 -7L228 -7Q179 42 118 32Q99 31 69 26Q59 68 99 147L0 88Z',ink,paper,6);
        shape('M25 -31Q87 -81 150 -77Q203 -79 255 -124Q233 -72 179 -43Q114 -49 58 -1Z',red,gold,3);
        shape('M60 -42Q162 -104 200 -80Q166 -50 144 -53Q94 -47 60 -28Z','#f69334');
        shape('M36 -30Q81 -49 104 -29Q124 -7 94 7Q64 15 61 -6Q63 -24 79 -19Q95 -13 80 -4',null,paper,5);
        for(let i=0;i<6;i++){
          at(111+i*16,17-i*i*2.55,1,-.36-i*.061,()=>{
            shape('M0 0Q4 -15 31 -7Q17 5 0 0',i%2?paper:'#7cc8bd');
          });
        }
        for(let i=0;i<9;i++)dot(108+i*12,-15-.34*i*i,3.5,gold);
        shape('M7 65Q37 46 57 29Q52 82 84 130Z',red,gold,3);
        shape('M32 69L54 58L68 106Z',paper);
        petals(135,-62,18,paper,gold);
        c.restore();
      }
      shape('M-40 -21Q-62 -75 -4 -89Q62 -80 40 -21Q49 32 0 92Q-49 35 -40 -21Z',red,paper,4);
      shape('M-31 -20Q-48 -69 -1 -80Q44 -69 31 -20L0 2Z',ink,gold,3);
      for(const sign of [-1,1]){
        dot(sign*18,-43,13,paper,16,.31*sign);dot(sign*16,-43,7,ink,11);dot(sign*14,-47,3,paper);
        shape(`M${sign*3} -55q${sign*16} -20 ${sign*32} -3`,null,gold,4);
      }
      shape('M-9 -27L0 -11L9 -27Z',gold);
      petals(0,25,27,paper,ink,7);dot(0,25,4,gold);
      shape('M-17 54L0 74L17 54L0 62Z',gold);
    });
  }

  function leaf(x,y,s,a,color){
    at(x,y,s,a,()=>{
      shape('M0 0C19 -24 55 -19 74 -3Q35 30 0 0Z',color);
      shape('M2 0Q32 -6 70 -3M27 -3L41 -12M37 -4L52 6M16 -2L32 8',null,'#fed77a99',1.5);
    });
  }
  function fruit(x,y,s,a){
    at(x,y,s,a,()=>{
      dot(1,1,19,'#83291d',29);
      dot(-2,-4,16,'#cf391f',24);
      dot(-6,-12,10,'#ec6424',13);
      dot(-8,-16,4,'#ffc66a',6);
      shape('M-8 -25Q0 -20 7 -26M0 -24Q4 -34 0 -43',null,'#5c4121',3);
    });
  }
  function flowers(x,y,s){
    at(x,y,s,0,()=>{
      for(let i=0;i<5;i++){
        const a=i*tau/5;
        at(0,0,1,a,()=>shape('M-6 4Q-10 -10 0 -25Q11 -8 6 4Z','#fff4ac','#bf782d',.8));
      }
      dot(0,0,9,'#ffba38');
      for(let i=0;i<5;i++)dot(5*Math.cos(i*tau/5),5*Math.sin(i*tau/5),1.7,'#ab581e');
    });
  }
  function orchard(){
    for(const side of [-1,1]){
      at(side===1?1080:0,904,side===1?1:.88,0,()=>{
        c.scale(side,1);
        for(let n=0;n<110;n++){
          const x=rand()*308,y=24-rand()*(287-.75*x);
          dot(-x,y,rand()*18+18,rand()>.5?pine:'#244f46',38);
        }
        shape('M13 -330Q-25 -160 -305 -140Q-119 -130 -42 -198Q-98 -76 -314 -42Q-34 -46 36 -237Z','#503b29');
        for(let i=0;i<37;i++){
          const x=rand()*316,y=48-rand()*(286-.51*x);
          leaf(-x,y,.55+rand()*.74,rand()*tau,[ink,'#27705c','#557f43','#86a53e'][i%4]);
        }
        for(const [x,y,s] of [[-63,-256,1.15],[-157,-181,.9],[-244,-120,.81],[-125,-60,1.24],[-312,-24,.75]]){
          leaf(x,y,1.04,3.6,'#477c47');leaf(x,y,.88,-.75,'#417744');
          fruit(x-9,y+20,s,.42);fruit(x+26,y+35,s*.87,-.25);
          flowers(x+24,y-26,s*.92);
          flowers(x-22,y-10,s*.59);
        }
      });
    }
  }
  function pictogram(id,paint,ground){
    const line=(path,w=5)=>shape(path,null,paint,w);
    switch(id){
      case 'kite':
        shape('M0 -34L33 -9L0 25L-33 -9Z',paint);
        shape('M0 -33V24M-33 -9H32',null,ground,4);
        line('M0 23Q4 36 23 25Q32 20 32 36M-31 -8L-33 9M31 -8L33 9',4);
        break;
      case 'pool':
        ring(0,0,31,paint,6);
        dot(0,0,23,paint);
        text('8',0,2,41,ground,'Georgia,serif','center',700);
        break;
      case 'ridge':
        line('M-37 23L-9 -18L16 23M7 6L20 -12L40 23ZM-9 -18V-36M-36 23H37');
        shape('M-7 -36H17L10 -29L17 -23H-7Z',paint);
        break;
      case 'guardian':
        line('M-20 -21Q-43 -38 -33 -5Q-37 14 -22 21L0 33L22 21Q38 16 33 -5Q43 -38 20 -21Q0 -32 -20 -21Z',4.5);
        for(const sign of [-1,1]){
          dot(sign*16,2,5,paint);
          line(`M${sign*6} -6l${sign*16} -6M0 13q${sign*8} 8 ${sign*16} 1`,4);
        }
        shape('M-8 6H8L0 15Z',paint);
        break;
      case 'cards':
        line('M-14 28L-28 31L-39 -22L-15 -27');
        at(10,0,1,.17,()=>{
          shape('M-22 -32H22V32H-22Z',paint);
          shape('M0 -19L13 0L0 19L-13 0Z',ground);
        });
        break;
      case 'indigo':
        petals(0,0,34,paint,ground,8);
        dot(0,0,4,paint);
        break;
      case 'echo':
        line('M-16 16V-22L25 -32V6',6);
        line('M-16 -11L25 -21',5);
        dot(-24,20,13,paint,10,-.3);dot(17,10,13,paint,10,-.3);
        break;
      case 'ferry':
        shape('M-40 7Q0 13 40 7L24 24H-23ZM-3 -36L-29 0H-3ZM3 -25L25 0H3Z',paint);
        line('M-30 32Q-18 28 -5 32T23 32',4);
        break;
    }
  }
  function stamp(id,label,x,y,tilt,lit){
    const paint=lit?paper:'#abcace';
    const face=lit?red:'#174962';
    at(x,y,1,tilt,()=>{
      dot(0,0,66,face);
      ring(0,0,65,lit?gold:'#84aeb4',lit?5:2);
      ring(0,0,52,paint,lit?3:1.8);
      for(let j=0;j<32;j++)dot(Math.cos(j*tau/32)*58.4,Math.sin(j*tau/32)*58.4,lit?2.8:1.7,paint);
      pictogram(id,paint,face);
      if(lit){
        dot(47,-43,20,gold);
        shape('M37 -43L45 -35L57 -51',null,ink,5);
      }
    });
    text(label,x,y+99,38,lit?paper:'#bdd5d4',type);
  }
  function batik(){
    const edge='M-20 870C214 789 324 962 554 900C808 831 865 945 1100 862';
    shape(edge+'V1450H-20Z',gradient(851,590,'#245272','#143e59','#12395a'));
    shape(edge,null,paper,6);
    c.save();
    c.translate(0,13);c.setLineDash([4,11]);shape(edge,null,'#f7e9bd',3);
    c.restore();
    const dye='#aaccc6';
    function print(x,y,r,a){
      at(x,y,r,a,()=>{
        petals(0,0,22,dye,ink,8);
        dot(0,0,3,dye);
        for(let i=0;i<8;i++){
          const angle=tau*i/8;
          dot(Math.cos(angle)*28,Math.sin(angle)*28,2,dye);
        }
      });
    }
    c.save();
    c.globalAlpha=.22;
    for(let row=0;row<8;row++){
      for(let i=0;i<15;i++){
        const x=27+i*76+row%2*38,y=950+row*59;
        if(row%2)print(x,y,.63,0);
        else{
          dot(x,y,3,dye);
          for(let k=0;k<4;k++)dot(x+Math.cos(k*tau/4)*14,y+Math.sin(k*tau/4)*14,6,dye,2,k*tau/4);
        }
      }
    }
    c.restore();
    for(let i=0;i<14;i++){
      const x=41+76.8*i;
      print(x,1392,.72,.3*i);
      if(i<13)at(x+38,1392,.9,0,()=>{
        shape('M-21 0Q0 -22 21 0Q0 22 -21 0',dye);dot(0,0,5,ink);
      });
    }
    for(let i=0;i<5;i++)print(63+i*52,892+i*i*1.7,.67,.1*i);
    print(719,923,.69,.4);
    print(651,924,.51,0);
    print(582,937,.41,.1);
    stampsInOrder.forEach(([id,label],i)=>{
      const earned=stamps.has(id);
      stamp(id,label,119+(i%4)*170,[994,1024,1033,1009,1220,1234,1243,1226][i],[-.18,.11,-.09,.14,.075,-.12,.05,-.08][i],earned);
    });
    text('乡路印记',805,960,37,paper,type);
    text(stampProgress(stamps),964,957,58,gold,'Cambria,serif');
    text('扫码游行唐',885,1352,36,paper,type);
  }

  function grain(){
    // Apply paper tooth once, before placing the code so every module stays solid.
    const image=c.getImageData(0,0,1080,1440);
    const pixels=image.data;
    let noise=269317;
    for(let i=0;i<pixels.length;i+=4){
      noise=Math.imul(noise,1664525)+1013904223|0;
      const value=((noise>>>24)+((noise>>>16)&255)-255)*.074;
      pixels[i]+=value;pixels[i+1]+=value;pixels[i+2]+=value;
    }
    c.putImageData(image,0,0);
  }

  sky();
  hills();
  farmland();
  rider();
  kite();
  orchard();
  batik();
  c.lineWidth=20;c.strokeStyle=paper;c.strokeRect(0,0,1080,1440);
  c.lineWidth=2;c.strokeStyle='#f7e9bf';c.strokeRect(19,19,1042,1402);
  grain();
  // A four-module quiet zone. Placement verified after mobile JPEG resampling.
  const step=8,side=(sandboxCode.length+8)*step;
  const x=721,y=996;
  rect(x,y,side,side,'#fff');
  sandboxCode.forEach((row,j)=>{
    for(let i=0;i<row.length;i++)if(row[i]==='1')rect(x+(i+4)*step,y+(j+4)*step,step,step,'#082334');
  });
  c.restore();
  return canvas;
}
