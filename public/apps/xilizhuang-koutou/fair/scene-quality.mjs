// A full-quality idle frame can be ~40 ms. Insist on a sustained deficit.
// A zero delta marks the first frame after a pause or background transition.
export function samplePace() {
  let slow=0;
  return dt=>{
    if(slow<10)slow=dt===0?0:Math.max(0,slow+(dt>.052?1:-2));
    return slow>=10;
  };
}

export function sceneRatio(width,height,dpr,compact) {
  if(compact)return Math.min(dpr*.76,.96,Math.sqrt(384000/(width*height)));
  return Math.min(dpr,width<700?1.65:1.48,Math.sqrt(2160000/(width*height)));
}
