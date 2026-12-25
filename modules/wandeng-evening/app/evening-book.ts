import {strToU8, zipSync} from 'three/addons/libs/fflate.module.js';
import {makeEpub} from '../../../public/apps/novel-studio/edition-book.mjs';
import type {Entry} from './letter-paper';

export type Chapter = Entry & {title:string};
export const limit=31;
export const samples: Chapter[]=[
  {date:'2026-09-01',title:'第一封空信',mood:'还平静',
    body:'邮差把信放在花盆底下。信封里没有纸，只有一枚压平的银杏叶。\n\n我一眼认出是外婆家门口的老树。小时候，我们把这样的叶子夹进字典，夹在“秋”那一页。'},
  {date:'2026-09-05',title:'去河边',mood:'很不错',
    body:'带着那片叶子沿河往北走，路上碰见一个捞月亮的小孩。\n\n他把网举给我看，里面跳着几颗水珠。“带一颗回家吧。”他说。我捧着空空的手，一直走到路灯亮起来。'},
  {date:'2026-09-12',title:'回信',mood:'说不清',
    body:'今天寄出回信。没有写字，在窗台上摘了一枝刚开的桂花，仔细压在两页纸之间。\n\n贴邮票的时候忽然想，外婆拆信的那一刻，屋子里会不会也有一小会儿，是我这里的秋天。'},
];

function checkText(value:string) {
  for (const char of value) {
    const code=char.codePointAt(0)!;
    if ((code<32&&code!==9&&code!==10&&code!==13)||(code>=0xd800&&code<=0xdfff)||code===0xfffe||code===0xffff) {
      throw Error('含电子书不支持的字符，请在原稿中修正。');
    }
  }
}

export function chapter({date,body,mood}:Entry, heading=''):Chapter {
  checkText(body);
  if (!body.trim()) throw Error('这一篇没有正文。');
  const lead=body.trim().split(/[。！？\n]/,1)[0].trim();
  const title=heading.trim()||Array.from(lead).slice(0,16).join('')||'未题名';
  return {date,body,mood,title};
}

export function arrange(pages:readonly Chapter[]) {
  return [...pages].sort((a,b)=>a.date.localeCompare(b.date));
}

export function addPages(existing:readonly Chapter[],incoming:readonly Chapter[]) {
  const pages=[...existing];
  let duplicates=0;
  for (const page of incoming) {
    if (pages.some(p=>p.date===page.date && p.mood===page.mood && p.body===page.body)) {
      duplicates++;
    } else {
      if (pages.length>=limit) throw Error('一本最多放 31 篇。请减少选择后再加入。');
      pages.push(page);
    }
  }
  return {pages,duplicates};
}

export function createEdition(title:string,pages:readonly Chapter[],withMood:boolean,cover:Uint8Array):Uint8Array {
  if (!title.trim()) throw Error('请填写书名。');
  if (!pages.length) throw Error('请至少加入一篇手账。');
  if (addPages([],pages).duplicates) throw Error('同一天有重复的手账，请移除重复篇目。');
  checkText(title);
  const chapters=arrange(pages).map(page=>{
    if (!page.body.trim()) throw Error('这一篇没有正文。');
    const heading=page.date+' · '+(page.title.trim()||'未题名');
    const paragraphs=page.body.replace(/\r\n?/g,'\n').split('\n');
    if (withMood&&page.mood) paragraphs.unshift('心情　'+page.mood);
    checkText(heading);
    checkText(paragraphs.join('\n'));
    return {title:heading,paragraphs};
  });
  return makeEpub({title:title.trim(),author:'',chapters,cover},{strToU8,zipSync});
}
