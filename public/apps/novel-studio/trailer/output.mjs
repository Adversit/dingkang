import {capability,deliver} from './deliver.mjs';
import {dimensions} from './reel.mjs';
import {stem} from './project.mjs';

export function outputPanel(panel,disableMusic,saved){
  const find=s=>panel.querySelector(s);
  const choices=find('#choices'),progress=find('progress'),error=find('[role=alert]');
  const result=find('#result'),again=find('#again'),share=find('#share'),silent=find('#silent');
  const video=Array.from(panel.querySelectorAll('[data-file=mp4],[data-file=zip]'));
  let check,project,artwork,job,file;
  const clear=()=>{
    if(again.hasAttribute('href'))URL.revokeObjectURL(again.href);
    again.removeAttribute('href');
    result.hidden=true;file=null;
  };
  function busy(active){
    choices.hidden=active;
    find('#encoding').hidden=!active;
    if(active){
      if(!video[0].disabled)error.textContent='';
      progress.value=0;
      find('#action').textContent='正在准备文件…';
      find('#cancel').focus();
    }
  }
  async function options(){
    const ticket=check={};
    clear();busy(false);
    const [width,height]=dimensions(project.format);
    find('#name').textContent=project.title;
    find('#summary').textContent=width+' × '+height+'　'+project.seconds+' 秒　'+(project.music?'含配乐':'静音');
    for(const button of video)button.disabled=true;
    error.textContent='';silent.hidden=true;
    try{
      const why=await capability(width,height,project.music);
      if(ticket!==check)return;
      if(why){
        error.textContent=why;
        silent.hidden=!(project.music&&why.includes('AAC'));
      }else{
        for(const button of video)button.disabled=false;
      }
    }catch{
      if(ticket!==check)return;
      error.textContent='视频组件没有载入。请检查网络后重新打开此面板，封面和工程仍可下载。';
    }
  }
  silent.addEventListener('click',()=>{
    disableMusic();
    project={...project,music:false};
    void options();
  });
  choices.addEventListener('click',async event=>{
    const button=event.target.closest('[data-file]');
    if(!button||job)return;
    const ext=button.dataset.file;
    const task=job=new AbortController();
    clear();busy(true);
    const label=ext==='zip'?'打包':'导出';
    try{
      const blob=await deliver(project,artwork,ext,task.signal,ratio=>{
        progress.value=ratio;
        find('#action').textContent=label+'中 · '+Math.round(100*ratio)+'%';
      });
      task.signal.throwIfAborted();
      const name=stem(project)+'.'+ext;
      file=new File([blob],name,{type:blob.type});
      again.href=URL.createObjectURL(blob);again.download=name;
      again.textContent='再次下载 '+name;
      result.hidden=false;
      share.hidden=!navigator.canShare?.({files:[file]});
      again.click();
      if(['json','zip'].includes(ext))saved();
    }catch(e){
      if(task.signal.aborted)return;
      error.textContent=e.name==='NotSupportedError'?e.message:
        '生成失败。'+(e instanceof TypeError?'请检查视频组件后重试。':e.message);
      if(project.music&&error.textContent.includes('配乐'))silent.hidden=false;
    }finally{
      if(job===task){
        job=null;busy(false);
        (result.hidden?button:again).focus();
      }
    }
  });
  share.addEventListener('click',async()=>{
    try{await navigator.share({files:[file]});}
    catch(e){if(e.name!=='AbortError')error.textContent='分享没有完成，请用下载的文件分享。';}
  });
  function stop(){
    job?.abort();job=null;busy(false);
  }
  find('#cancel').addEventListener('click',()=>{
    stop();
    error.textContent='已取消，可以重新选择格式。';
    choices.querySelector('button:enabled')?.focus();
  });
  panel.addEventListener('close',()=>{
    check=null;stop();clear();
  });
  return (current,scene)=>{
    project=structuredClone(current);artwork=scene;
    panel.showModal();void options();
  };
}
