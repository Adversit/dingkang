import { manuscript, listChapters } from '../edition-book.mjs';

export const shelf = [
  { id:'whale', title:'九楼的鲸', genre:'城市奇幻', length:6, color:'#137489', ink:'#102634', file:'whale.md' },
  { id:'snow', title:'十七秒的雪', genre:'科幻', length:5, color:'#46698b', ink:'#0c2242', file:'snow.md' },
  { id:'scale', title:'木头秤', genre:'乡土悬疑', length:7, color:'#a64c2c', ink:'#3e201c', file:'scale.md' },
];

export function locate(search) {
  const query = new URLSearchParams(search);
  const id = query.get('book');
  const chapter = Number(query.get('chapter') || 1);
  const book = id ? shelf.find(entry=>entry.id===id) : shelf[0];
  if (!book) return null;
  return {book,index: Number.isInteger(chapter) && chapter>0 && chapter<=book.length ? chapter-1 : 0};
}

export function readStory(entry,text) {
  const {title,groups}=manuscript({name:'',local:true,scenes:[{title:'',body:text,current:true}]});
  const chapters=listChapters(groups,true);
  if (title!==entry.title || chapters.length!==entry.length || !text.startsWith('# '+title+'\n')) {
    throw new Error('没有读到完整的作品，请重新打开。');
  }
  return {...entry,source:text,title,author:'AI 创作',chapters,
    count:chapters.reduce((sum,ch)=>sum+ch.paragraphs.join('').replace(/\s/gu,'').length,0)};
}

export async function loadStory(entry,signal) {
  if (!shelf.includes(entry)) throw new Error('未收录的作品。');
  const response=await fetch(new URL(entry.file,import.meta.url),{signal});
  if (!response.ok) throw new Error('未能加载这篇小说，请检查网络。');
  const text=(await response.text()).replace(/\r\n?/g,'\n');
  return readStory(entry,text);
}
