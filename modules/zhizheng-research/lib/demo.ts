import {emptyState, type ResearchState, type SourceFile} from './domain';
import {blankCard, sourceSignature} from './study';
import notes from './reading-notes.json';

const updatedAt = '2026-12-19T05:36:00.000Z';

export const demoFiles:SourceFile[] = notes.map(item => ({
  id:item.stem, project_id:'demo', name:item.file, hash:item.hash, kind:'pdf',
  size:item.size, pages:2, status:'text', created_at:updatedAt,
}));

/** The two documents are original design proposals. They make no claim of published research. */
export function demoState():ResearchState {
  const state=emptyState('两种保存，一份原稿');
  state.isDemo=true;
  state.topic='断网与多人编辑时，怎样保留作者的原稿？';
  state.researchType='产品设计';
  state.scope='比较本机保存与云端合并的时机、异常处理和复核方法。';
  state.papers=notes.map(item=>({
    id:item.stem,title:item.title,authors:'知证',year:'2026',source:'原创设计说明 v1.0',
    doi:'',verified:false,abstract:item.summary,fileId:item.stem,readStatus:'fulltext',updatedAt,
  }));
  state.evidence=notes.map(item=>({
    id:'passage-'+item.stem,paperId:item.stem,fileId:item.stem,fileHash:item.hash,
    page:2,printedPage:'',section:item.section,quote:item.quote,note:item.note,
    kind:'fact',dimension:'method',selector:item.selector,version:1,updatedAt,
    publishedAt:'2026-12-19',cutoff:'',period:'',currency:'',unit:'',
  }));
  state.readingCards=notes.map(item=>({
    ...blankCard(item.stem),status:'reading',summary:item.principle,problem:item.summary,
    method:item.quote,limitations:item.exception,questions:item.question,
    topics:['原稿保护','版本管理'],lastPage:2,updatedAt,
  }));
  const ids=state.papers.map(paper=>paper.id);
  const signature=sourceSignature(state,ids);
  state.relations=[{
    id:'local-and-shared',sourceSignature:signature,fromPaperId:ids[0],toPaperId:ids[1],
    type:'related',note:'保存本机草稿是处理版本冲突时保留双方修改的前提。',
    evidenceIds:state.evidence.map(entry=>entry.id),updatedAt,
  }];
  state.syntheses=[{
    id:'saving',title:'断网与协作时的原稿保护',paperIds:ids,origin:'manual',
    sourceSignature:signature,updatedAt,
    body:[
      '## 作者看到“保存成功”时，文字在哪里？',
      '本机写入、服务端确认是两个不同的时刻。先保留手边的原稿，重新联网后才能处理双方修改。',
      ...notes.map(item=>'### 《'+item.title+'》 · v1.0 第 2 页\n\n> '+item.quote+'\n\n'+item.note),
      '## 再检查一次',
      '用两个窗口同时修改一章文字。让其中一个窗口断网，等另一个窗口保存后再恢复网络，核对两边的原稿是否都能找回。',
    ].join('\n\n'),
  }];
  return state;
}
