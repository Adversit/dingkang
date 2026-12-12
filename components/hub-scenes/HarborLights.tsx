'use client';

import {useEffect, useRef} from 'react';

// Light positions use the harbor artwork's native coordinate system.
const windows = [[1142,435,22],[1364,330,52],[1445,440,30],[1675,469,72],[1766,230,95],[1923,243,42]];
const reflections = [[1144,497,85,9],[1346,519,179,27],[1446,518,90,12],[1678,506,119,29]];

export default function HarborLights() {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const stage=canvas?.parentElement;
    const ctx=canvas?.getContext('2d');
    if(!ctx || !canvas || !stage)return;
    let scale=1, left=0, top=0, frame=0, last=0, time=0, visible=false;
    let focusX=-1000, focusY=-1000;
    const ripples:{x:number;y:number;t:number}[]=[];
    const locate=(event:PointerEvent)=>{
      const rect=canvas.getBoundingClientRect();
      focusX=(event.clientX-rect.left-left)/scale;
      focusY=(event.clientY-rect.top-top)/scale;
      const water=focusY>(focusX<800?375:540);
      if(water && (event.type==='pointerdown'||!ripples.length||time-ripples[ripples.length-1].t>.18)){
        ripples.push({x:focusX,y:focusY,t:time});
      }
    };
    const leave=()=>{focusX=focusY=-1000;};
    const resize=new ResizeObserver(()=>{
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const ratio=Math.min(1.5,window.devicePixelRatio);
      canvas.width=w*ratio;
      canvas.height=h*ratio;
      scale=Math.max(w/2172,h/724);
      const [x,y]=getComputedStyle(stage).backgroundPosition.split(' ').map(v=>parseFloat(v)/100);
      left=(w-2172*scale)*x;
      top=(h-724*scale)*y;
      ctx.setTransform(ratio*scale,0,0,ratio*scale,ratio*left,ratio*top);
      ctx.globalCompositeOperation='lighter';
    });
    resize.observe(canvas);
    const glow=(x:number,y:number,r:number,alpha:number)=>{
      const light=ctx.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,'rgba(255,192,99,'+alpha+')');
      light.addColorStop(1,'rgba(244,168,65,0)');
      ctx.fillStyle=light;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    };
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw);
      if(now-last<32)return;
      time+=Math.min((now-last)*.001,.08);
      last=now;
      ctx.clearRect(0,0,2172,724);
      for(const [x,y,r] of windows){
        const near=Math.max(0,1-Math.hypot(focusX-x,focusY-y)/330);
        glow(x,y,r,.16+.09*Math.sin(x+time*1.5)+near*.55);
      }
      for(const [x,y,h,w] of reflections){
        const near=Math.max(0,1-Math.abs(focusX-x)/320);
        for(let i=0;i<20;i++){
          const t=(i+time*2)%20/20;
          const wave=Math.sin(i*29+x+time*3);
          const length=(1.4+wave)*w*(1+t);
          const alpha=(.26+near*.45)*Math.sin(t*Math.PI)*(.65+.35*Math.cos(i*5+time*4));
          ctx.fillStyle='rgba(255,198,118,'+alpha+')';
          ctx.fillRect(x-length/2+w*Math.cos(i*16+time)*.5,y+t*h,length,1.8);
        }
      }
      // Lantern skiff and spreading wake across the open water.
      const x=698+158*Math.cos(time*.092),y=547+14*Math.sin(time*.092)+Math.sin(time*2)*1.4;
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle='#040d12';
      ctx.beginPath();
      ctx.moveTo(x-34,y-9);
      ctx.quadraticCurveTo(x,y-2,x+33,y-8);
      ctx.lineTo(x+20,y);
      ctx.lineTo(x-23,y);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x-10,y-18,22,12);
      ctx.fillRect(x-14,y-19,30,3);
      ctx.globalCompositeOperation='lighter';
      glow(x,y-12,42,.4);
      ctx.fillStyle='#ffe8b8';
      ctx.fillRect(x-7,y-15,6,6);
      ctx.fillRect(x+2,y-15,6,6);
      ctx.fillRect(x-19,y-6,33,1);
      for(let i=0;i<9;i++){
        const w=2+Math.sin(i*7+time*2)**2*19;
        ctx.fillStyle='rgba(255,203,129,'+(.7-i*.07)+')';
        ctx.fillRect(x-w/2,y+4+i*4,w,1.7);
      }
      while(ripples.length&&time-ripples[0].t>1.4)ripples.shift();
      for(const pulse of [...ripples,{x,y,t:time-time%1.4}]){
        const age=(time-pulse.t)/1.4;
        ctx.strokeStyle='rgba(195,241,225,'+(.48*(1-age))+')';
        ctx.lineWidth=1.6;
        ctx.beginPath();
        ctx.ellipse(pulse.x,pulse.y,16+age*110,2+age*25,0,0,Math.PI*2);
        ctx.stroke();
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
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      stage.removeEventListener('pointermove',locate);
      stage.removeEventListener('pointerdown',locate);
      stage.removeEventListener('pointerleave',leave);
      document.removeEventListener('visibilitychange',sync);
    };
  },[]);
  return <canvas aria-hidden="true" ref={ref} className="harbor-lights"/>;
}
