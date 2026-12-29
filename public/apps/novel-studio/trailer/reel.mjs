import {box, dot, halo, spark, stroke, wash} from '../stories/ink.mjs';
import {makeScene} from '../stories/plates.mjs';
import {fitLines, timeline, cueAt} from './project.mjs';
import {clamp, smooth} from './optics.mjs';
import {ninthFloor} from './tide.mjs';
import {globe} from './globe.mjs';
import {loupe} from './loupe.mjs';

const productions={
  whale:{shot:ninthFloor, sky:'#041630', glow:'#52decf', focus:0},
  snow:{shot:globe, sky:'#091733', glow:'#adf4ff', focus:210},
  scale:{shot:loupe, sky:'#28111a', glow:'#ffd471', focus:125},
};
const cream='#fff8e4',gold='#ffda86';
const serif='"Songti SC","Noto Serif CJK SC",SimSun,"Source Han Serif SC",serif';
const brush='STKaiti,KaiTi,"Kaiti SC",'+serif;

export function dimensions(format){
  return format==='wide'?[1280,720]:[720,1280];
}

function edge(c,w,h,color){
  const shade=c.createRadialGradient(w/2,h*.44,w*.24,w/2,h*.42,Math.hypot(w,h)*.57);
  shade.addColorStop(0,color+'00');shade.addColorStop(.62,color+'0c');shade.addColorStop(1,color+'ab');
  box(c,0,0,w,h,shade);
}

function rule(c,y,len){
  c.save();c.translate(0,y);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const ink=c.createLinearGradient(0,0,len,0);
    ink.addColorStop(0,gold);ink.addColorStop(1,gold+'1c');
    stroke(c,'M16 0H'+len,ink,1.8);
    dot(c,17,0,2.5,gold);c.restore();
  }
  spark(c,0,0,8,gold);c.restore();
}

// All text is drawn in the 720p composition. Preview, delivery and cover
// share line breaks even when the monitor canvas is half the final size.
function layout(c,text,face,bold,size,width,spacing,rows){
  let lines,step;
  do{
    const font=bold+' '+size+'px '+face;
    c.font=font;
    c.letterSpacing=spacing+'px';
    const required=c.measureText(text).width;
    if(size>24&&required>width*rows*1.04){
      size=Math.max(24,Math.floor(size*width*rows/required));
      continue;
    }
    lines=fitLines(text,width,s=>c.measureText(s).width);
    step=Math.round(1.36*size);
    if(lines.length<=rows||size<=24)return {font,lines,spacing,step};
    size-=2;
  }while(true);
}

function lettering(c,layout,x,y,width,color){
  c.save();c.font=layout.font;c.letterSpacing=layout.spacing+'px';
  c.textAlign='center';c.fillStyle=color;c.textBaseline='middle';
  c.shadowColor='#031224ee';c.shadowBlur=8;c.shadowOffsetY=2.5;
  layout.lines.forEach((line,i)=>{
    const top=y+(i-(layout.lines.length-1)*.5)*layout.step;
    c.fillText(line,x,top,width);
  });
  c.restore();
}

function subtitles(c,w,h,ink,words,tall,alpha){
  const pos=tall ? .808:.865;
  const y=h*pos-Math.max(0,words.lines.length-1)*words.step*.32;
  const top=y-(words.lines.length*.5)*words.step;
  box(c,0,top-137,w,h-top+137,wash(c,top-137,h,ink+'00',ink+'d4',ink+'fa'));
  c.globalAlpha=alpha;
  lettering(c,words,w/2,y+6*(1-alpha),w*.88,cream);
  c.save();c.translate(w/2,0);
  rule(c,y+words.lines.length*words.step*.5+(tall?36:16),tall?111:91);
  c.restore();c.globalAlpha=1;
}

function titleCard(c,w,h,ink,title,byline,tall,amount){
  c.save();c.globalAlpha=amount;
  if(tall){
    box(c,0,0,w,h*.48,wash(c,0,h*.48,ink+'f9',ink+'97',ink+'00'));
    box(c,0,h*.66,w,h*.34,wash(c,h*.66,h,ink+'00',ink+'de',ink));
    lettering(c,title,w/2,h*.158+18*(1-amount),w*.9,cream);
    if(byline.lines.length){
      c.translate(w/2,h*.845);
      rule(c,-54,167);
      lettering(c,byline,0,10,w*.84,gold);
    }
  }else{
    const shade=c.createLinearGradient(w*.29,0,w,0);
    shade.addColorStop(0,ink+'00');shade.addColorStop(.44,ink+'e8');shade.addColorStop(.76,ink);
    box(c,0,0,w,h,shade);
    c.translate(w*.761+35*(1-amount),h*.5);
    lettering(c,title,0,byline.lines.length?-55:0,w*.408,cream);
    if(byline.lines.length){
      const base=.5*title.lines.length*title.step-25;
      rule(c,base,158);lettering(c,byline,0,base+63,w*.38,gold);
    }
  }
  c.restore();
}

function cross(c,w,h,offset,ink,glow,reverse){
  if(Math.abs(offset)>.31)return;
  c.save();
  if(reverse){c.translate(w,0);c.scale(-1,1);}
  const v=offset/.31;
  c.translate(w*.5+v*w*1.42,h*.5);c.rotate(.24);
  c.globalAlpha=.98*(1-smooth(Math.abs(v)*.96));
  const length=w*.92;
  box(c,-length,-h,length*2,h*2,ink);
  const light=c.createLinearGradient(-length,0,length,0);
  light.addColorStop(0,glow+'45');light.addColorStop(.14,glow+'05');light.addColorStop(.86,glow+'08');light.addColorStop(1,glow+'71');
  box(c,-length,-h,length*2,h*2,light);
  const span=.43*Math.min(w,h);
  dot(c,0,0,span,halo(c,0,0,span,glow+'86',glow+'00'));
  c.save();c.rotate(-.24+.6*v);
  for(const sign of [-1,1]){
    c.scale(sign,1);
    stroke(c,'M32 0 Q62 -6 173 0 L32 0',gold,2);
  }
  spark(c,0,0,24+18*(1-Math.abs(v)),cream);
  c.restore();
  for(const s of [-1,1]){
    box(c,s*length,-h,4,h*2,gold);
    box(c,s*(length-19),-h,1,h*2,gold);
  }
  c.restore();
}

export function art(template,quality=1){
  const {shot,sky,glow,focus}=productions[template];
  const scene=makeScene(template,quality);
  const detail=shot(quality);
  return {scene,detail,sky,glow,focus,template};
}

export function reel(project,artwork){
  if(artwork.template!==project.template)throw new Error('分镜与片场不一致。');
  const {scene,detail,sky,glow,focus}=artwork;
  const tall=project.format==='tall';
  const [w,h]=dimensions(project.format);
  const cues=timeline(project);
  const chapter=(project.source?.chapter||1)-1;
  const textArea=tall ? .85:.81;
  const tool=document.createElement('canvas').getContext('2d');
  const titles=layout(tool,project.title,brush,700,tall?107:93,w*(tall ? .91:.404),5,project.title.length>8?2:1);
  const credit=layout(tool,project.author.trim(),serif,500,tall?36:30,w*(tall ? .84:.38),3,2);
  const words=project.lines.map(line=>layout(tool,line,serif,700,tall?45:43,w*textArea,1,tall?3:2));

  function paint(c,time,{poster=false,subtitle=true}={}){
    const seconds=project.seconds;
    const t=clamp(time/seconds)*seconds;
    const frame=cueAt(cues,t);
    const cue=cues[frame];
    const u=clamp((t-cue.start)/(cue.end-cue.start));
    const title=poster?1:smooth((t-cues[3].start)/.55);
    const far=frame>=2;
    const through=(t-cues[2].start)/(seconds-cues[2].start);
    c.save();
    c.setTransform(c.canvas.width/w,0,0,c.canvas.height/h,0,0);
    c.lineCap='round';c.lineJoin='round';
    box(c,0,0,w,h,sky);
    c.save();
    if(frame===1&&!poster){
      c.translate(w/2,h*(tall ? .45:.422));
      const k=(tall?1.02:.812)*(.91+smooth(u)*.142);
      c.scale(k,k);c.rotate(.045*Math.sin(Math.PI*u));
      detail(c,t,u);
    }else{
      const p=poster ? .5:far?smooth(through):smooth(u);
      const depth=poster?0:far?1-p:p;
      const shift=tall?0:focus;
      const pan=poster?0:(far?1:-1)*(.9-1.8*p);
      const cover=tall?0:title;
      const slide=w*cover*(project.template==='snow' ? .117:.049);
      c.translate(-slide,-shift);
      const phase=poster?2.8:t;
      scene(c,w+slide,h+shift,{
        t:phase,x:pan,y:.67*Math.sin(phase*.49),chapter,
        zoom:(tall?1:1.025)+(tall ? .093:.139)*depth,
        pulse:!poster&&far ? .42*Math.sin(Math.PI*clamp(through)):0,
      });
    }
    c.restore();
    edge(c,w,h,sky);
    if(poster||frame===3)titleCard(c,w,h,sky,titles,credit,tall,title);
    else if(subtitle)subtitles(c,w,h,sky,words[frame],tall,
      (frame===0?1:smooth(u*10))*smooth((cue.end-t)/.23));
    if(!poster){
      cross(c,w,h,t-cues[1].start,sky,glow,false);
      cross(c,w,h,t-cues[2].start,sky,glow,true);
    }
    c.restore();
  }
  return {paint,cues,w,h};
}
