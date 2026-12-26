import type {Clip} from './project';

export const samplePath='/samples/shanli.html';
export const bookID='shanli-sheet-v1';
const slot='<script type="application/json" id="'+bookID+'"></script>';

// The only interpolation in the book is the studio's JSON, in an inert data block.
export function fillSample(html:string,draft:string) {
  if(!html.includes(slot))throw Error('样册模板不匹配，请刷新后重试。');
  const data=draft.replaceAll('&','\\u0026').replaceAll('<','\\u003c').replaceAll('>','\\u003e');
  return html.replace(slot,()=>slot.replace('</script>',()=>data+'</script>'));
}

export function sampleEvent(source:MessageEvent,frame:Window|null,colors:readonly (readonly [string,string])[]){
  if(!frame||source.source!==frame||source.origin!=='null')return;
  const info=source.data;
  if(!info||info.book!==bookID)return;
  if(info.type==='exit'||info.type==='ready'||info.type==='error')return {type:info.type} as {type:'exit'|'ready'|'error'};
  if(info.type==='ink'&&colors.some(([,value])=>info.ink===value)){
    return {type:'ink' as const,ink:info.ink as Clip['accent']};
  }
}
