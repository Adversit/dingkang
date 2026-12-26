const cream='#fff7e3';
const ochre='#ffc064';

// Take a fresh WebGL frame and read it before the browser recycles its buffer.
export function landscape(canvas,land,metres,evening){
  const portrait=land.height>land.width;
  const width=portrait?900:1440;
  const height=Math.round(land.height*width/land.width);
  const inset=portrait?28:35;
  const scale=portrait?1:1.22;
  const caption=Math.round(scale*176);
  canvas.width=width+inset*2;canvas.height=height+inset*2+caption;
  const c=canvas.getContext('2d',{alpha:false});
  if(!c)throw Error('此设备无法打开画板，请用系统截屏。');
  c.fillStyle=evening?'#192d47':'#124441';
  c.fillRect(0,0,canvas.width,canvas.height);
  c.fillStyle=cream;c.fillRect(inset-2,inset-2,width+4,height+4);
  c.drawImage(land,inset,inset,width,height);
  const y=inset+height;
  c.translate(inset,y);c.scale(scale,scale);
  const w=width/scale;
  c.fillStyle=cream;c.font='bold 55px STKaiti,KaiTi,SimSun,serif';
  c.fillText('西李庄村到口头镇',0,81);
  c.fillStyle=ochre;c.font='bold 34px system-ui,sans-serif';
  c.textAlign='right';c.fillText((metres/1000).toFixed(2)+' km',w,80);
  c.textAlign='left';c.font='27px system-ui,sans-serif';
  c.fillText('河北 · 行唐   /   '+(evening?'暮色':'晨光')+'   /   游戏示意，路线非导航',0,131);
  c.fillStyle=cream;c.font='23px system-ui,sans-serif';
  c.fillText('© OpenStreetMap contributors  ·  ODbL 1.0',0,174);
  c.textAlign='right';c.fillText('dingkang.vercel.app',w,174);
}

export function album(dialog,signal){
  const anchor=dialog.querySelector('a'),preview=dialog.querySelector('img');
  const message=dialog.querySelector('p'),title=dialog.querySelector('h2');
  const makeFilm=dialog.querySelector('[data-film]');
  const canFilm=window.frameElement?.dataset.tripFilm==='true';
  let active,url,reel;
  makeFilm.addEventListener('click',()=>{
    if(reel)window.parent.postMessage(reel,location.origin);
  },{signal});
  function release(){
    active=null;reel=null;makeFilm.hidden=true;
    if(url)URL.revokeObjectURL(url);
    url=null;
    preview.hidden=anchor.hidden=true;
    preview.removeAttribute('src');
    anchor.removeAttribute('href');
  }
  dialog.addEventListener('close',release,{signal});
  signal.addEventListener('abort',release,{once:true});

  return async function show(name,draw,kind){
    if(dialog.open||signal.aborted)return;
    const canvas=active=document.createElement('canvas');
    message.textContent='正在准备图片…';
    title.textContent=name;
    dialog.showModal();
    try{
      await draw(canvas);
      if(active!==canvas)return;
      const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(active!==canvas)return;
      if(!file)throw Error('此设备无法保存图片，请用系统截屏。');
      preview.src=anchor.href=url=URL.createObjectURL(file);
      preview.alt=name;
      anchor.download=name+'.png';
      anchor.hidden=preview.hidden=false;
      if(canFilm&&file.size<=8*1024*1024){
        reel={type:'hub:trip-film',kind,image:file};
        makeFilm.hidden=false;
      }
      message.textContent=matchMedia('(pointer: coarse)').matches?'也可以长按图片保存':'';
    }catch(error){
      if(active===canvas)message.textContent='图片未生成，关闭后可重试。';
      if(!signal.aborted)console.warn('纪念图未能生成',error);
    }
  };
}
