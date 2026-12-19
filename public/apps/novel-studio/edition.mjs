import { manuscript, listChapters, bookDetails, fileStem, makeEpub } from './edition-book.mjs';
import { paintCover } from './edition-cover.mjs';

function download(blob,filename) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=filename;
  try { link.click(); }
  finally { setTimeout(()=>URL.revokeObjectURL(link.href),1000); }
}

function element(tag,text) {
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}

export async function openEdition(source) {
  const book=manuscript(source);
  const river=new Image();
  river.src=new URL('./river.svg',import.meta.url).href;
  const painted=await river.decode().then(()=>true,()=>false);
  if (document.querySelector('.nv-edition[open]')) return;
  const dialog=document.querySelector('#nv-edition-template').content.firstElementChild.cloneNode(true);
  const find=selector=>dialog.querySelector(selector);
  const action=name=>find('[data-ed="'+name+'"]');
  const title=find('[name=title]'), author=find('[name=author]'), split=find('[name=split]');
  const canvas=find('canvas'), display=find('.ed-display'), reader=find('.ed-reader');
  const directory=find('.ed-contents'), message=find('.ed-message'), frame=find('.ed-body');
  const chaptersSelected=book.groups.map(group=>group.parts.map(()=>source.local || group.current));
  let chapters, page=null, details, saving=false, listScroll=0, returnTo=null;
  title.value=book.title;
  author.value=book.author;
  dialog.dataset.style=painted?'ferry':'swallows';
  find('[data-style=ferry]').disabled=!painted;
  split.parentElement.hidden=!book.groups.some(({parts,whole})=>
    parts.length>1 || parts[0].title!==whole.title || parts[0].paragraphs.length!==whole.paragraphs.length);
  if (!source.local) {
    const origin=find('.ed-origin');
    origin.hidden=false;
    origin.textContent=(source.conflict?'保存待确认。':'')+'当前章取自本页，其他章取自最近载入的正文。';
  }

  // Remember the individual checks across split/merge. A merged chapter is
  // included only if every part had been checked.
  function selected({group,part}) {
    return split.checked ? chaptersSelected[group][part] : chaptersSelected[group].every(Boolean);
  }

  function list() {
    directory.replaceChildren();
    chapters=listChapters(book.groups,split.checked);
    chapters.forEach((chapter,index)=>{
      const row=document.createElement('li');
      const label=document.createElement('label');
      const check=document.createElement('input');
      check.type='checkbox';
      check.value=index;
      check.setAttribute('aria-label','收录 '+chapter.title);
      label.append(check);
      const button=document.createElement('button');
      button.type='button';
      button.dataset.chapter=index;
      button.setAttribute('aria-label','试读 '+chapter.title);
      button.append(element('span',chapter.title));
      if (!source.local && chapter.current) button.append(element('small','当前'));
      const count=chapter.paragraphs.reduce((sum,p)=>sum+Array.from(p.replace(/\s/g,'')).length,0);
      chapter.count=count;
      button.append(element('small',count.toLocaleString('zh-CN')+' 字'));
      row.append(label,button);
      directory.append(row);
    });
    action('select').hidden=chapters.length<2;
  }

  function status(text,problem=false) {
    message.textContent=text;
    message.classList.toggle('ed-error',problem);
  }

  function refresh(included) {
    const count=included.reduce((sum,ch)=>sum+ch.count,0);
    find('.ed-count').textContent='已选 '+included.length+' 章 · '+count.toLocaleString('zh-CN')+' 字';
    action('select').textContent=included.length===chapters.length?'取消全选':'全选';
    chapters.forEach((chapter,index)=>{
      const row=directory.children[index];
      row.querySelector('input').checked=selected(chapter);
      row.querySelector('button').disabled=!selected(chapter);
      row.classList.toggle('ed-active',page===chapter);
    });
    display.querySelectorAll('button').forEach(btn=>btn.disabled=!included.length);
    updateDownloads();
  }

  function updateDownloads() {
    const hasContent=chapters.some(selected);
    action('epub').disabled=saving || !details || !hasContent;
    action('jpeg').disabled=saving || !details;
    if (!details) return;
    if (!hasContent) status('请在目录中勾选要收录的章节。',true);
    else if (!painted) status('烟渡插画未能加载，可使用星轨或燕归。');
    else status('');
  }

  function turn(chapter,focus=true) {
    const included=chapters.filter(selected);
    const changed=chapter!==page;
    if (!page && chapter) {
      listScroll=frame.scrollTop;
      returnTo=document.activeElement;
    }
    page=chapter;
    display.hidden=!!chapter;
    reader.hidden=!chapter;
    dialog.classList.toggle('ed-reading',!!chapter);
    if (chapter) {
      const position=included.indexOf(chapter);
      const article=find('article');
      if (changed) {
        const heading=element('h3',chapter.title);
        heading.id='ed-chapter';
        const body=document.createDocumentFragment();
        body.append(heading);
        for (const line of chapter.paragraphs) body.append(element('p',line));
        article.replaceChildren(body);
        article.scrollTop=0;
      }
      action('prev').disabled=position===0;
      action('next').disabled=position===included.length-1;
      find('.ed-folio').textContent=(position+1)+' / '+included.length;
      if (focus) article.focus({preventScroll:true});
    } else if (changed) {
      frame.scrollTop=listScroll;
      if (focus) returnTo?.focus({preventScroll:true});
    }
    refresh(included);
  }

  function showJacket() {
    dialog.querySelectorAll('button[data-style]').forEach(btn=>
      btn.setAttribute('aria-pressed',String(btn.dataset.style===dialog.dataset.style)));
    try {
      details=bookDetails(title.value,author.value);
      paintCover(canvas,details,dialog.dataset.style,river);
    } catch (error) {
      details=null;
      status(error.message,true);
    }
    if (page) turn(null,false);
    else updateDownloads();
  }

  async function save(ext) {
    if (saving || !details) return;
    saving=true;
    find('fieldset').disabled=true;
    updateDownloads();
    status('正在装帧…');
    const name=fileStem(details.title);
    try {
      const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
      if (!image || image.type!=='image/jpeg') throw new Error('封面未能保存，请切换装帧后重试。');
      let file=image;
      if (ext==='epub') {
        const cover=new Uint8Array(await image.arrayBuffer());
        if (!dialog.open) return;
        const bytes=makeEpub({...details,chapters:chapters.filter(selected),cover},window.fflate);
        file=new Blob([bytes],{type:'application/epub+zip'});
      }
      if (!dialog.open) return;
      download(file,name+'.'+ext);
      status(ext==='epub'?'已请求下载，请用电子书阅读器打开。':'已请求下载 1200 × 1800 封面。');
    } catch (error) {
      status(error.message,true);
    } finally {
      saving=false;
      find('fieldset').disabled=false;
      action('epub').disabled=!chapters.some(selected);
      action('jpeg').disabled=false;
    }
  }

  title.addEventListener('input',showJacket);
  author.addEventListener('input',showJacket);
  split.addEventListener('change',()=>{ list(); turn(null,false); });
  directory.addEventListener('change',event=>{
    const {group,part}=chapters[Number(event.target.value)];
    if (split.checked) chaptersSelected[group][part]=event.target.checked;
    else chaptersSelected[group].fill(event.target.checked);
    turn(page && selected(page) ? page : null,false);
  });
  dialog.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.dataset.style) {
      dialog.dataset.style=btn.dataset.style;
      showJacket();
    } else if (btn.dataset.chapter!==undefined) {
      turn(chapters[Number(btn.dataset.chapter)]);
    } else {
      const included=chapters.filter(selected);
      const position=included.indexOf(page);
      switch (btn.dataset.ed) {
        case 'close': dialog.close(); break;
        case 'select':
          chaptersSelected.forEach(group=>group.fill(included.length!==chapters.length));
          turn(null,false);
          break;
        case 'read': turn(included[0]); break;
        case 'back': turn(null); break;
        case 'next': turn(included[position+1]); break;
        case 'prev': turn(included[position-1]); break;
        case 'jpeg': void save('jpg'); break;
        case 'epub': void save('epub'); break;
      }
    }
  });
  reader.addEventListener('keydown',event=>{
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      action(event.key==='ArrowLeft'?'prev':'next').click();
    }
  });
  dialog.addEventListener('close',()=>{
    canvas.width=0;
    dialog.remove();
    document.querySelector('[data-nv-act=edition]')?.focus({preventScroll:true});
  },{once:true});
  document.body.append(dialog);
  list();
  refresh(chapters.filter(selected));
  showJacket();
  dialog.showModal();
}
