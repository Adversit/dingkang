// One model unit is 10 cm. The lid clears the tray before it tips back.
export const carton = {width:2.16, height:.49, lid:2.24, wall:.028, skirt:.19, top:.046};
export const scaleInMetres = .1;
export const capTime = 1.88;

export function ease(a:number, b:number, t:number) {
  const f = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return f*f*(3-2*f);
}

export function lidPose(t:number) {
  const lift = ease(1.9,3.42,t);
  const sweep = ease(2.65,4.39,t);
  const turn = ease(2.8,4.31,t);
  const seat = ease(4.33,5,t);
  return {
    x: .42*sweep,
    y: .519+1.37*lift-.742*seat,
    z: -1.75*sweep,
    pitch: 1.37*turn,
    yaw: .19*turn,
  };
}

export function giftView(t:number, portrait:boolean) {
  const shift=ease(2.1,5.72,t);
  const reveal=ease(.08,1.88,t);
  const glide=ease(1.89,4.24,t);
  const settle=ease(4.24,7.88,t);
  const rise=ease(2.28,3.51,t)*(1-ease(4.31,5.65,t));
  return {
    u:portrait ? .5 : .5+.183*shift, v:portrait ? .5-.085*shift : .495,
    theta:-.51*(1-reveal)+.57*glide-.135*settle,
    angle:.43+.925*reveal-.8*glide-.055*settle,
    height:1.39+1.75*reveal+1.4*ease(1.93,3.4,t)-.36*settle+.77*rise,
    target:[.2*(1-reveal)+.29*shift,.5+.64*glide-.21*settle+.143*rise,.27*(1-reveal)-.36*shift] as const,
  };
}

// For the sample, reveal first, then lift the cover clear before separating the layers.
export function layerPose(progress:number) {
  if(progress<=1)return {cap:lidPose(1.9+progress*3.1),fruit:0,cups:0};
  const open=lidPose(5);
  const lift=ease(1,1.39,progress);
  const home=1-ease(1.23,1.90,progress);
  return {
    cap:{x:open.x*home,y:open.y+(2.59-open.y)*lift,z:open.z*home,pitch:open.pitch*home,yaw:open.yaw*home},
    fruit:1.31*ease(1.18,1.89,progress),cups:.60*ease(1.30,2,progress)
  };
}
