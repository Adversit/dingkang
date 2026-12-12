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
