import {createPlan} from '../fair/geo-plan.mjs';
import {token} from './goods.mjs';

export function paperRide(canvas,world,path,layers) {
  const map=createPlan(canvas,world,layers.buildings,layers.cover,layers.terrain?.elevation);
  const c=canvas.getContext('2d'),icons=[0,1,2].map(token);
  const wheel=new Path2D('M-12 -3a6 6 0 1 1 0 12a6 6 0 1 1 0 -12M12 -3a6 6 0 1 1 0 12a6 6 0 1 1 0 -12M-12 3l6-11h13L0 3H-12M0 3l-8-15m20 15-7-16h5');
  return {
    draw({line,m,overview,pair,stop,side=0,lens},format) {
      const {x,z,yaw}=line.pose(m);
      const width=format?.width??canvas.clientWidth,height=format?.height??canvas.clientHeight;
      if(!width||!height)return;
      const mpp=(lens?120+lens.high*17:overview?850:240)/Math.min(width,height);
      map.draw({x,z,mpp,width,height});
      c.save();c.scale(canvas.width/width,canvas.height/height);
      c.translate(width/2,height/2);
      c.fillStyle='#144b42';c.strokeStyle='#fff5d0';c.lineWidth=3;
      c.beginPath();c.arc(0,0,25,0,Math.PI*2);c.fill();c.stroke();
      c.lineWidth=2;c.lineCap='round';c.stroke(wheel);
      c.save();c.rotate(-yaw);
      c.beginPath();c.moveTo(-7,28);c.lineTo(0,38);c.lineTo(7,28);
      c.fillStyle='#ffce45';c.fill();c.restore();
      if(pair&&stop!==undefined) {
        const end=path.locate(stop);
        const limit=width/2-66;
        const xx=Math.max(-limit,Math.min(limit,(end.x-x)/mpp)),zz=(end.z-z)/mpp;
        const above=zz>=0?Math.max(56,zz):Math.min(-56,zz);
        for(let i=0;i<2;i++){
          if(side&&i!==(side>0?1:0))continue;
          c.drawImage(icons[pair[i]],xx+70*i-56,above-21,42,42);
        }
      }
      c.restore();
    },
    dispose(){map.dispose();},
  };
}
