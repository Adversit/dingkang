// Map the documented subset to real Chrome events, Canvas 2D, images and audio.
(() => {
  const canvas=document.querySelector('canvas');
  const active=new Set(), hooks={};
  const c=canvas.getContext('2d');
  c.roundRect=c.ellipse=c.setLineDash=undefined;
  const image=window.Image;
  window.Path2D=window.Image=undefined;
  const api={
    createCanvas:()=>canvas,
    createImage:()=>window.checkBroken?{}:new image(),
    getSystemInfoSync:()=>({
      windowWidth:innerWidth,windowHeight:innerHeight,pixelRatio:devicePixelRatio,
      safeArea:{top:32,bottom:innerHeight-14},
    }),
    getMenuButtonBoundingClientRect:()=>({bottom:51}),
    createInnerAudioContext(){
      if(window.checkBroken)throw Error('missing audio');
      const a=new Audio();
      active.add(a);
      function detached(){return !active.has(a);}
      return {
        set src(file){a.src=file;},set loop(v){a.loop=v;},
        onEnded(cb){a.onended=cb;}, onError(cb){a.onerror=cb;}, onPlay(cb){a.onplay=cb;},
        play(){
          const file=a.src.split('/').pop();
          a.play().then(()=>{
            if(!detached())window.report.sounds.push({file,duration:a.duration});
          }).catch(error=>{if(!detached())window.report.events.push(String(error));});
        },
        destroy(){a.onended=a.onerror=a.onplay=null;a.pause();active.delete(a);a.removeAttribute('src');a.load();},
      };
    },
    onHide(cb){hooks.hide=cb;},onShow(cb){hooks.show=cb;},
    onWindowResize(cb){window.addEventListener('resize',cb);},
  };
  for(const name of ['Start','Move','End','Cancel']) {
    api['onTouch'+name]=cb=>canvas.addEventListener('touch'+name.toLowerCase(),e=>{
      if(e.cancelable)e.preventDefault();
      cb({touches:[...e.touches],changedTouches:[...e.changedTouches]});
    },{passive:false});
  }
  window.live=()=>[...active].filter(a=>!a.paused).length;
  window.hooks=hooks;
  window[window.checkKind==='douyin'?'tt':'ks']=api;
})();
