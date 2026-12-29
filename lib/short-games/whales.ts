import type {WhaleView} from './types';

const tau=2*Math.PI;
const dapple=[
  [32,4,1.9],[27,7,1],[25,1,1.4],[19,6,1.4],[16,1,1.7],[11,4,1.1],
  [6,-2,1.8],[-1,1,1],[-5,-4,1.6],[-8,0,1.9],[-13,1,1],[-16,-3,1.2],
];

// A little baleen whale seen through the surface. The trunk narrows into a
// hinged tail stock, with independently rowing pectorals and water caustics.
export function drawWhale(c:CanvasRenderingContext2D,{x,y,angle,scale,time,waiting}:WhaleView) {
  const phase=2.8*time+x*.004;
  const stroke=Math.sin(phase),dip=Math.cos(phase);
  function shape(path:string,ink:string|CanvasGradient) {
    c.fillStyle=ink;c.fill(new Path2D(path));
  }
  function dot(px:number,py:number,r:number,ink:string) {
    c.fillStyle=ink;c.beginPath();c.arc(px,py,r,0,tau);c.fill();
  }
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(scale,scale);
  c.globalAlpha=waiting ? .93 : .96;
  c.fillStyle='#041a5245';
  c.beginPath();c.ellipse(0,5,53,18,0,0,tau);c.fill();
  const back=c.createLinearGradient(0,-16,0,19);
  back.addColorStop(0,'#a3fff4');
  back.addColorStop(.18,'#34c8cf');
  back.addColorStop(.60,'#2674a3');
  back.addColorStop(.85,'#274978');
  back.addColorStop(1,'#122645');
  c.save();
  c.translate(-17,0);
  c.scale(.97+.08*dip,1);
  c.rotate(.11*stroke);
  shape('M 5 -10 Q -14 -5 -28 -3 L -28 3 Q -14 5 5 10 Z',back);
  c.translate(-27,0);
  c.rotate(.15*stroke);
  c.scale(1,.84+.13*dip);
  shape('M 0 0 C -2 -6 -7 -15 -20 -17 Q -18 -8 -11 0 Q -18 8 -20 17 C -7 15 -2 6 0 0 Z','#b2fff4');
  shape('M 2 0 Q -6 -13 -18 -14 Q -16 -6 -9 0 Q -16 6 -18 15 Q -6 12 2 0Z',back);
  c.restore();

  for(const dir of [-1,1]){
    c.save();
    c.translate(10,dir*9);c.scale(1,dir);
    c.rotate(.2*stroke);
    shape('M -8 -4 Q -6 11 -28 22 C -20 25 -3 23 7 4 Z','#92efed');
    shape('M -7 -5 Q -6 10 -25 21 Q -6 20 7 2 Z','#175788');
    c.strokeStyle='#4cacd4';c.lineWidth=1.4;
    c.beginPath();c.moveTo(-1,4);c.quadraticCurveTo(-8,15,-20,18);c.stroke();
    c.restore();
  }
  const form=new Path2D('M -33 -5 C -14 -10 -1 -18 17 -18 C 34 -18 48 -12 50 -1 C 51 11 32 19 15 18 C -3 18 -17 9 -33 5 Z');
  c.fillStyle=back;c.fill(form);
  c.save();c.clip(form);
  c.strokeStyle='#a7f8f446';c.lineWidth=1.2;
  for(let i=-4;i<=5;i++){
    const u=i*13+7*Math.sin(time*.75+3*i);
    c.beginPath();c.moveTo(u,-20);c.bezierCurveTo(u+14,-12,u-10,6,u+9,18);c.stroke();
  }
  c.strokeStyle='#f3ffff46';c.lineWidth=1;
  c.beginPath();c.moveTo(-11,-8);c.quadraticCurveTo(26,-16,47,-4);c.stroke();
  c.restore();
  shape('M 10 12 Q 38 13 50 -1 C 49 17 23 21 10 16 Q 4 14 1 11 Z','#bcf8e6');
  shape('M 9 10 Q -4 9 -7 1 Q 0 4 12 5 Z','#256694');
  shape('M -6 0 Q -8 -5 -16 -7 Q -14 0 -19 4 Z','#247097');
  c.strokeStyle='#66dcee';c.lineWidth=1.8;
  c.beginPath();c.moveTo(6,-15);c.quadraticCurveTo(38,-19,47,-6);c.stroke();

  for(const [u,v,r] of dapple)dot(u,v,r,'#c8fff79e');
  dot(28,-6,3.4,'#073353');dot(28,6,3.3,'#06305b');
  for(const v of [-6,6])dot(29,v-1,1.15,'#f1ffeb');
  if(!waiting){
    for(let i=0;i<6;i++){
      const f=(time*.8+i/6)%1;
      c.globalAlpha=(1-f)*.86;
      const dir=i%2?1:-1;
      dot(-10-44*f,dir*(11+f*10+3*Math.sin(i+time)),(1+f)*1.6,'#c7fffc');
    }
  }
  c.restore();
}
