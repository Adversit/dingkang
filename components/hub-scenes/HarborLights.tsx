'use client';

import {useEffect, useRef} from 'react';
import {beacon, beamTarget, isHarborWater, skiffPosition, waveRings, type HarborTap} from './harbor-water';

const windows = [[1142,435,29],[1364,330,65],[1445,440,34],[1675,469,65],[1766,230,90],[1923,243,52]];
const reflections = [[1144,497,96,9],[1346,519,179,27],[1446,518,62,12],[1698,513,140,24]];

export default function HarborLights({showBeacon=false}:{showBeacon?:boolean}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const stage=canvas?.closest<HTMLElement>('.harbor-stage');
    const ctx=canvas?.getContext('2d');
    if(!ctx || !canvas || !stage)return;
    let aspect=1, frame=0, last=0, time=0, visible=false;
    let focusX=-1000, focusY=-1000;
    let tap:HarborTap|undefined;
    const ripples:(HarborTap & {pressed:boolean})[]=[];
    const leave=()=>{focusX=focusY=-1000;};
    const locate=(event:PointerEvent)=>{
      if(event.target instanceof Element && event.target.closest('button,[role="search"]'))return leave();
      const rect=canvas.getBoundingClientRect();
      focusX=(event.clientX-rect.left)*2172/rect.width;
      focusY=(event.clientY-rect.top)*724/rect.height;
      const pressed=event.type==='pointerdown';
      if(!isHarborWater(focusX,focusY))return;
      if(!pressed && ripples.length && time-ripples[ripples.length-1].time<.16)return;
      const pulse={x:focusX,y:focusY,time,pressed};
      if(pressed && showBeacon)tap=pulse;
      ripples.push(pulse);
    };
    const resize=new ResizeObserver(()=>{
      aspect=stage.clientWidth/stage.clientHeight;
      const ratio=Math.min(1.5,window.devicePixelRatio);
      canvas.width=canvas.clientWidth*ratio;
      canvas.height=canvas.clientHeight*ratio;
      ctx.setTransform(canvas.width/2172,0,0,canvas.height/724,0,0);
      ctx.globalCompositeOperation='lighter';
    });
    resize.observe(stage);

    const glow=(x:number,y:number,r:number,alpha:number,color='255,176,76')=>{
      const light=ctx.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,'rgba('+color+','+alpha+')');
      light.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=light;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    };
    const shimmer=(x:number,y:number,h:number,w:number,intensity:number,color:string)=>{
      for(let i=0;i<26;i++){
        const t=(i+time*2)%26/26;
        const wave=Math.sin(i*29+x+time*3);
        const length=(1.4+wave)*w*(1+t);
        const alpha=intensity*Math.sin(t*Math.PI)*(.6+.4*Math.cos(i*5+time*4));
        ctx.fillStyle='rgba('+color+','+alpha+')';
        ctx.fillRect(x-length/2+w*Math.cos(i*16+time)*.65,y+t*h,length,1.8);
      }
    };
    const shine=()=>{
      const target=beamTarget(time,tap);
      const dx=target.x-beacon.x,dy=target.y-beacon.y;
      const length=Math.hypot(dx,dy);
      ctx.save();
      ctx.translate(beacon.x,beacon.y);
      ctx.rotate(Math.atan2(dy,dx));
      const beam=ctx.createLinearGradient(0,0,length,0);
      beam.addColorStop(0,'#fff4ce');
      beam.addColorStop(.44,'#ffda9059');
      beam.addColorStop(1,'#ffda9000');
      ctx.fillStyle=beam;
      // Feather the outer edge of the beam without a full-canvas blur.
      for(let i=0;i<6;i++){
        ctx.globalAlpha=target.intensity*.18;
        const spread=length*(.04+i*.02);
        ctx.beginPath();
        ctx.moveTo(0,-5);
        ctx.lineTo(length,-spread);
        ctx.lineTo(length,spread);
        ctx.lineTo(0,5);
        ctx.fill();
      }
      ctx.restore();
      glow(beacon.x,beacon.y,70,target.intensity*.66,'255,204,123');
      shimmer(beacon.x,485,151,15,target.intensity*.88,'255,211,143');
      if(isHarborWater(target.x,target.y)){
        shimmer(target.x,target.y-18,38,23,target.intensity*.62,'255,216,139');
      }
    };
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw);
      if(now-last<32)return;
      time+=Math.min((now-last)*.001,.08);
      last=now;
      ctx.clearRect(0,0,2172,724);

      // Two low banks of mist in front of the distant ridge.
      ctx.save();
      ctx.scale(1,.09);
      glow(720+190*Math.sin(time*.12),324/.09,440,.17,'140,203,233');
      glow(1080+135*Math.cos(time*.19),227/.09,336,.13,'169,214,235');
      ctx.restore();
      for(const [x,y,r] of windows){
        const near=Math.max(0,1-Math.hypot(focusX-x,focusY-y)/280);
        const warmth=.24+.15*Math.sin(x+time*1.65)+near*.64;
        glow(x,y,r,warmth);
        glow(x,y,10,warmth,'255,230,162');
      }
      shimmer(1285,522,186,42,.29,'137,212,255');
      for(const [x,y,h,w] of reflections){
        const near=Math.max(0,1-Math.abs(focusX-x)/280);
        shimmer(x,y,h,w,.46+near*.5,'255,198,118');
      }

      if(showBeacon)shine();

      // The bow pushes two wakes away from the lantern as the skiff turns.
      const {x,y,speed}=skiffPosition(time,aspect);
      ctx.save();
      ctx.translate(x,y);
      for(const side of [-1,1]){
        for(let i=0;i<15;i++){
          const t=(i+time*5)%15/15;
          ctx.fillStyle='rgba(170,229,240,'+(.6*(1-t)*Math.abs(speed))+')';
          ctx.fillRect(-speed*(25+t*146),side*(2+t*12)+Math.sin(i*29+time)*2,7+12*t,1.6);
        }
      }
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='#020d14';
      ctx.beginPath();
      ctx.moveTo(-48,-13);
      ctx.quadraticCurveTo(0,-4,48,-13);
      ctx.lineTo(31,0);
      ctx.lineTo(-30,0);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-20,-24,38,15);
      ctx.fillRect(-25,-26,48,3);
      ctx.fillRect(25,-33,2,24);
      ctx.fillRect(26,-33,11,2);
      ctx.globalCompositeOperation='lighter';
      glow(0,-16,60,.42);
      glow(35,-25,20,.7);
      ctx.fillStyle='#ffdda0';
      ctx.fillRect(32,-28,6,8);
      for(const pane of [-16,-5,6])ctx.fillRect(pane,-21,8,10);
      ctx.fillRect(-29,-8,60,1);
      shimmer(0,0,70,11,.92,'255,187,88');
      ctx.restore();

      while(ripples.length&&time-ripples[0].time>1.91)ripples.shift();
      for(const pulse of ripples){
        const seconds=time-pulse.time;
        if(pulse.pressed && seconds<.5)glow(pulse.x,pulse.y,36,.5-seconds,'145,226,255');
        for(const {radius,opacity} of waveRings(seconds,pulse.pressed)){
          ctx.strokeStyle='rgba(174,237,255,'+opacity+')';
          ctx.lineWidth=pulse.pressed?2.6:1.9;
          ctx.beginPath();
          ctx.ellipse(pulse.x,pulse.y,radius,radius*.18,0,0,Math.PI*2);
          ctx.stroke();
        }
      }
    };
    const sync=()=>{
      cancelAnimationFrame(frame);
      if(visible&&!document.hidden)frame=requestAnimationFrame(draw);
    };
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    observer.observe(stage);
    stage.addEventListener('pointermove',locate);
    stage.addEventListener('pointerdown',locate);
    stage.addEventListener('pointerleave',leave);
    stage.addEventListener('pointercancel',leave);
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      stage.removeEventListener('pointermove',locate);
      stage.removeEventListener('pointerdown',locate);
      stage.removeEventListener('pointerleave',leave);
      stage.removeEventListener('pointercancel',leave);
      document.removeEventListener('visibilitychange',sync);
    };
  },[showBeacon]);
  return <canvas ref={ref} className="harbor-lights"/>;
}
