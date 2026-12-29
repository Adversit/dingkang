import { shelf, locate, loadStory } from './stories/catalog.mjs';
import { musicPlayer } from './stories/score.mjs';
import { makeEpub } from './edition-book.mjs';

const byId=id=>document.getElementById(id);
const root=document.documentElement;
const section=byId('chapter'),contents=byId('contents'),menu=byId('menu');
const pages=document.querySelector('.paging');
const vertical=matchMedia('(max-width:800px) and (min-height:516px), (max-width:659px), (max-aspect-ratio:10/11)');
const dark=matchMedia('(prefers-color-scheme:dark)');
const music=musicPlayer();
let current,story,index=0,loading,stage,sound=false,size=0,notice,download;
root.toggleAttribute('data-dark',dark.matches);
const element=tag=>document.createElement(tag);

function href(book,n=0) {
  const url=new URL('shelf.html',location.href);
  url.searchParams.set('book',book.id);
  if(n) url.searchParams.set('chapter',n+1);
  return url;
}
function message(text) {
  const chip=byId('toast');
  chip.textContent=text;
  chip.hidden=false;
  clearTimeout(notice);
  notice=setTimeout(()=>{chip.hidden=true;},2900);
}
function show(panel,heading) {
  byId('menu-heading').textContent=heading;
  for(const el of menu.querySelectorAll('nav,section')) el.hidden=el.id!==panel;
  menu.showModal();
}
async function playback() {
  byId('music').setAttribute('aria-pressed',String(sound));
  if(!sound) return music.stop();
  try {
    await music.play(current.id);
  } catch {
    sound=false;
    music.stop();
    byId('music').setAttribute('aria-pressed','false');
    message('当前无法播放配乐，可以继续阅读。');
  }
}
byId('music').onclick=()=>{sound=!sound; void playback();};
byId('plate').addEventListener('click',()=>music.chime());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) music.pause();
  else if(sound) void playback();
});

function updateProgress() {
  if(!story) return;
  const y=vertical.matches
    ? window.innerHeight-section.getBoundingClientRect().top
    : contents.scrollTop+contents.clientHeight-section.offsetTop+contents.offsetTop;
  const read=Math.min(1,Math.max(0,y/Math.max(1,section.offsetHeight)));
  byId('progress').style.setProperty('--read',String((index+read)/story.length));
}
window.addEventListener('scroll',updateProgress,{passive:true});
contents.addEventListener('scroll',updateProgress,{passive:true});
new ResizeObserver(updateProgress).observe(section);

function turn(n,initial=false) {
  index=n;
  const ch=story.chapters[n];
  byId('trailer').href='trailer.html?book='+story.id+'&chapter='+(n+1);
  byId('trailer').hidden=false;
  byId('by').textContent=story.genre+' · '+story.count.toLocaleString('zh-CN')+' 字 · AI 创作';
  const heading=element('h2');
  const label=element('span');
  const [number,...title]=ch.title.split(/\s+/u);
  label.textContent=number;
  heading.append(label,title.join(' '));
  const body=document.createDocumentFragment();
  body.append(heading);
  for(const line of ch.paragraphs) {
    const paragraph=element('p');
    paragraph.textContent=line;
    body.append(paragraph);
  }
  section.replaceChildren(body);
  byId('previous').hidden=n===0;
  byId('next').textContent=n===story.length-1?'读下一本　→':'下一章　→';
  byId('position').textContent=(n+1)+' / '+story.length;
  byId('status').hidden=true;
  pages.hidden=false;
  for(const button of byId('controls').querySelectorAll('button')) button.disabled=false;
  document.title=story.title+' · '+ch.title;
  section.setAttribute('aria-label',ch.title);
  contents.scrollTop=0;
  if (initial) {
    window.scrollTo(0,0);
  } else {
    section.focus({preventScroll:true});
    if (vertical.matches) section.scrollIntoView({block:'start'});
    stage?.page(n);
    music.chime();
  }
  section.classList.remove('reveal');
  updateProgress();
  section.classList.add('reveal');
}

function go(n) {
  if(!story || n<0 || n>=story.length) return;
  if(menu.open) menu.close();
  if(index!==n) history.pushState(null,'',href(current,n));
  turn(n);
}

function trouble(text) {
  byId('status').hidden=false;
  byId('status').querySelector('p').textContent=text;
  byId('retry').hidden=false;
}

async function select(locationData) {
  if(menu.open) menu.close();
  byId('toast').hidden=true;
  loading?.abort();
  loading=new AbortController();
  const {signal}=loading;
  if(story && locationData?.book===current) {
    turn(locationData.index);
    return;
  }
  const {book,index:n}=locationData || {book:shelf[0],index:0};
  current=book;
  story=null;
  byId('trailer').hidden=true;
  index=n;
  byId('name').textContent=book.title;
  byId('by').textContent=book.genre+' · '+book.length+' 章 · AI 创作';
  byId('position').textContent='';
  byId('progress').style.setProperty('--read','0');
  root.style.setProperty('--cover',book.ink);
  root.style.setProperty('--book-color',book.color);
  document.querySelector('meta[name=theme-color]').content=book.ink;
  document.title=book.title+' · 短篇书架';
  for(const link of byId('shelf').children) {
    if(locationData && link.dataset.id===book.id) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  byId('status').hidden=false;
  byId('status').querySelector('p').textContent='正在打开作品…';
  byId('retry').hidden=true;
  for(const name of ['index','share','download']) byId(name).disabled=true;
  section.replaceChildren();
  pages.hidden=true;
  window.scrollTo(0,0);
  contents.scrollTop=0;
  if(sound) void playback();
  stage?.book(book.id);
  if(!locationData) return trouble('书架里没有这本书，请选择另一篇。');
  try {
    const result=await loadStory(book,signal);
    if(signal.aborted) return;
    story=result;
    turn(n,true);
    if(n) stage?.page(n);
  } catch(error) {
    if(signal.aborted) return;
    trouble(error instanceof TypeError ? '网络中断，请重试。' : error.message);
  }
}

function choose(book) {
  const data={book,index:0};
  history.pushState(null,'',href(book));
  void select(data);
}
for(const book of shelf) {
  const link=element('a');
  link.href=href(book);
  link.dataset.id=book.id;
  const genre=element('small');
  genre.textContent=book.genre;
  link.append(book.title,genre);
  link.onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
    choose(book);
  };
  byId('shelf').append(link);
}
byId('retry').onclick=()=>locate(location.search) ? select(locate(location.search)) : choose(shelf[0]);
byId('previous').onclick=()=>go(index-1);
byId('next').onclick=()=>{
  if(index+1<story.length) go(index+1);
  else choose(shelf[(shelf.indexOf(current)+1)%shelf.length]);
};
byId('index').onclick=()=>{
  const list=byId('chapters');
  list.replaceChildren();
  story.chapters.forEach(({title},n)=>{
    const link=element('button');
    link.textContent=title;
    if(index===n) link.setAttribute('aria-current','location');
    link.onclick=()=>go(n);
    list.append(link);
  });
  show('chapters',story.title);
  list.children[index].scrollIntoView({block:'nearest'});
};
window.addEventListener('keydown',event=>{
  if(!story||menu.open||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey||event.defaultPrevented) return;
  if(event.key==='ArrowLeft' || event.key==='ArrowRight') {
    event.preventDefault();
    go(index+(event.key==='ArrowLeft'?-1:1));
  }
});
history.scrollRestoration='manual';
window.addEventListener('popstate',()=>select(locate(location.search)));

function format() {
  byId('lights').textContent=root.hasAttribute('data-dark')?'切换日间阅读':'切换夜读';
  byId('type-size').textContent=size+' px';
  byId('smaller').disabled=size<=16;
  byId('larger').disabled=size>=30;
}

function resize(delta) {
  // Keep the same paragraph under the toolbar after a large type change.
  const top=byId('controls').getBoundingClientRect().bottom;
  const anchor=[...section.children].find(item=>item.getBoundingClientRect().bottom>=top);
  const before=anchor?.getBoundingClientRect().top;
  size=Math.min(30,Math.max(16,size+delta));
  root.style.setProperty('--type-size',size+'px');
  if(anchor){
    const shift=anchor.getBoundingClientRect().top-before;
    if(vertical.matches) window.scrollBy(0,shift);
    else contents.scrollTop+=shift;
  }
  format();
}

byId('format').onclick=()=>{
  size=parseInt(getComputedStyle(section).fontSize,10);
  format();
  show('settings','阅读设置');
};
byId('larger').onclick=()=>resize(2);
byId('smaller').onclick=()=>resize(-2);
byId('lights').onclick=()=>{
  root.toggleAttribute('data-dark');
  format();
};
byId('share').onclick=async()=>{
  const url=href(current,index).href;
  try {
    await navigator.clipboard.writeText(url);
    message('已复制本章链接');
  } catch {
    byId('link').value=url;
    show('manual','分享本章');
    byId('link').select();
  }
};

const exporting=active=>{
  byId('epub').disabled=byId('jacket').disabled=active;
};

menu.onclose=()=>{
  download=null;
  exporting(false);
};
byId('download').onclick=()=>{
  byId('export-status').textContent='';
  show('files',story.title);
};

function downloadAs(file,name) {
  const link=element('a');
  link.href=URL.createObjectURL(file);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1600);
  byId('export-status').textContent='已请求下载 '+name;
}

byId('original').onclick=()=>{
  downloadAs(new Blob([story.source],{type:'text/markdown;charset=utf-8'}),story.title+'.md');
};

// A single raster supplies both downloads. Repainting independently on a GPU
// can produce slightly different antialiasing, especially in the fine grain.
async function coverOf(book) {
  if(book.cover) return book.cover;
  const { paintBook, makeScene }=await import('./stories/plates.mjs');
  const canvas=element('canvas');
  canvas.width=1200; canvas.height=1800;
  paintBook(canvas,book,makeScene(book.id,1.35));
  const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
  if(!image || image.type!=='image/jpeg') throw new Error('无法制作封面，可先下载原稿。');
  book.cover=image;
  return image;
}

async function save(coverOnly) {
  if(download || !story) return;
  const token=download={};
  const book=story;
  const status=byId('export-status');
  exporting(true);
  status.textContent='正在本机排版…';
  try {
    const image=await coverOf(book);
    if(!menu.open || token!==download) return;
    const file = coverOnly ? image : new Blob([makeEpub({
      ...book, cover:new Uint8Array(await image.arrayBuffer()),
    },window.fflate)],{type:'application/epub+zip'});
    if(!menu.open || token!==download) return;
    downloadAs(file,book.title+(coverOnly?'.jpg':'.epub'));
  } catch(error) {
    if(token===download) status.textContent=error instanceof TypeError?'制书工具加载失败，请先下载原稿。':error.message;
  } finally {
    if(token===download) {
      exporting(false);
      download=null;
    }
  }
}
byId('epub').onclick=()=>save(false);
byId('jacket').onclick=()=>save(true);

void select(locate(location.search));
import('./stories/stage.mjs').then(({picture})=>{
  stage=picture(byId('plate'),byId('pause'));
  stage.book(current.id);
  if(index) stage.page(index);
}).catch(()=>{
  byId('plate').hidden=byId('pause').hidden=true;
  message('插画未能打开，仍可阅读正文。');
});
