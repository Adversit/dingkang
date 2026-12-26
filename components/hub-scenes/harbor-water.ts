// Coordinates in the original 2172 × 724 panorama, before the frame crops it.
export function isHarborWater(x:number, y:number) {
  if (x>1780 || (x>1430 && x<1665 && y>558 && y<664)) return false;
  if (x<775) return y>350;
  if (x<827) return y>390;
  return y>525;
}

export function skiffPosition(time:number, aspect:number) {
  const portrait=aspect<1.5;
  const phase=time*.16;
  return {
    x:(portrait?1002:830)+(portrait?68:165)*Math.sin(phase),
    y:(portrait?544:557)+6*Math.cos(phase)+1.6*Math.sin(time*2.3),
    speed:Math.cos(phase),
  };
}

export function waveRings(seconds:number, pressed:boolean) {
  const rings=[];
  for(let i=0;i<(pressed?3:1);i++){
    const age=(seconds-i*.18)/(pressed?1.55:1);
    if(age<0 || age>=1)continue;
    rings.push({
      radius:10+(pressed?164:83)*Math.sqrt(age),
      opacity:(pressed ? .72 : .45)*(1-age),
    });
  }
  return rings;
}

export const beacon={x:878,y:331};

export type HarborTap={x:number;y:number;time:number};

// A rotating lamp projects an ellipse on the water. Its far pass fades into mist.
export function beamTarget(time:number,tap?:HarborTap) {
  const phase=time*.42;
  const depth=Math.sin(phase);
  const x=beacon.x+640*Math.cos(phase);
  const y=beacon.y+225*depth;
  const intensity=.45+.39*depth;
  if(!tap)return {x,y,intensity};
  const age=time-tap.time;
  if(age<=0 || age>=1.8)return {x,y,intensity};
  const t=Math.min(1,age/.28,(1.8-age)/.8);
  const weight=t*t*(3-2*t);
  return {x:x+(tap.x-x)*weight,y:y+(tap.y-y)*weight,intensity:intensity+(1-intensity)*weight};
}
