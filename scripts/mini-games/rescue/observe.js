// Browser-only observer outside every deliverable. All drawing, decoding and games run unmodified.
(() => {
  let seed=window.checkSeed;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const C=CanvasRenderingContext2D.prototype;
  const screen=window.report={labels:[],cards:[],sounds:[],notes:0,mixes:[],events:[],frames:0};
  const point=(c,x,y) => {
    const m=c.getTransform(), b=c.canvas.getBoundingClientRect();
    return {x:b.x+(x*m.a+m.e)*b.width/c.canvas.width,y:b.y+(y*m.d+m.f)*b.height/c.canvas.height};
  };
  const oldText=C.fillText;
  C.fillText=function(text,x,y,...args){
    if(this.canvas.isConnected){
      if(['星屿大营救','挑战成功','本局结束'].includes(text)){
        screen.labels=[];screen.cards=[];screen.frames++;
      }
      screen.labels.push({text,...point(this,x,y)});
    }
    return oldText.call(this,text,x,y,...args);
  };
  const oldClip=C.clip;
  C.clip=function(...args){
    if(this.canvas.isConnected){
      const at=point(this,0,0);
      screen.board={...at,unit:point(this,1,0).x-at.x};
    }
    return oldClip.call(this,...args);
  };
  const oldDraw=C.drawImage;
  C.drawImage=function(img,...args){
    if(this.canvas.isConnected)screen.cards.push(args[0]);
    return oldDraw.call(this,img,...args);
  };
  if(window.checkBroken && window.checkKind==='offline'){
    window.AudioContext=undefined;
    const descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
    Object.defineProperty(HTMLImageElement.prototype,'src',{...descriptor,set(v){
      if(!v.startsWith('data:image/webp'))descriptor.set.call(this,v);
    }});
  }else{
    const osc=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){
      if(this.context.state==='running')screen.notes++;
      return osc.call(this,...args);
    };
    const play=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer)screen.mixes.push([this.buffer.duration,this.buffer.numberOfChannels,this.buffer.sampleRate]);
      return play.call(this,...args);
    };
  }
})();
