/** Horizontal travel in stage widths. Angle and angular velocity use radians and seconds. */
export class OrbitSpin {
  angle=0;
  speed=0;
  pointer:number|null=null;
  private x=0;
  private time=0;

  start(id:number,x:number,time:number) {
    this.pointer=id;
    this.speed=0;
    this.x=x;
    this.time=time;
  }

  move(id:number,x:number,time:number,width:number) {
    if(this.pointer!==id||!width)return;
    const turn=(x-this.x)/width*Math.PI*1.5;
    this.angle+=turn;
    this.speed=Math.max(-6,Math.min(6,turn*1000/Math.max(8,time-this.time)));
    this.x=x;
    this.time=time;
  }

  end(id:number,time:number) {
    if(this.pointer!==id)return;
    this.pointer=null;
    if(time-this.time>90)this.speed=0;
  }

  cancel() {
    this.pointer=null;
    this.speed=0;
  }

  advance(seconds:number) {
    if(this.pointer!==null||!this.speed)return;
    // Integrate the exponential exactly so low refresh rates travel the same distance.
    const decay=Math.exp(-3.8*seconds);
    this.angle+=this.speed*(1-decay)/3.8;
    this.speed*=decay;
    if(Math.abs(this.speed)<.001)this.speed=0;
  }
}
