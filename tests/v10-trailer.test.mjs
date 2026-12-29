import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {books} from '../lib/astra/launch.ts';
import {readStory, shelf} from '../public/apps/novel-studio/stories/catalog.mjs';
import {
  fromStory, fromText, address, parseProject, toSrt, stem, validate,
  timeline, cueAt, publicLink, excerpt, readLocal, fitLines,
} from '../public/apps/novel-studio/trailer/project.mjs';

const stories=await Promise.all(shelf.map(async item=>readStory(item,await readFile(
  new URL('../public/apps/novel-studio/stories/'+item.file,import.meta.url),'utf8'))));
const whale=fromStory(stories[0],0);

test('eighteen real chapters, editorial selections and canonical addresses',()=>{
  let count=0;
  for(const [b,book] of books.entries())for(const [index,chapter] of stories[b].chapters.entries()){
    const link='?book='+book.id+'&chapter='+(index+1);
    const incoming=address(link+'&title=ignore&view=film');
    assert.equal(incoming.issue,'');
    const project=fromStory(stories[b],incoming.index);
    assert.equal(incoming.book.id,book.id);
    assert.equal(publicLink(project),link);
    assert.deepEqual(project.lines,[book.excerpts[index]||excerpt(chapter.paragraphs[0]),...book.captions]);
    assert.equal(validate(project),project);
    assert.equal(JSON.stringify(project).includes('ignore'),false);
    assert.deepEqual(parseProject(JSON.stringify(project)),project);
    count++;
  }
  assert.equal(count,18);
  assert.equal(address('').book,shelf[0]);
  for(const query of ['?book=','?book=bad','?book=whale&book=snow','?chapter=12','?chapter=-1','?chapter=2&chapter=1','?chapter=1.1']){
    assert.ok(address(query).issue,query);
    assert.equal(address(query).index,0);
  }
  assert.equal(address('?book=scale&chapter=99').book.id,'scale');
});

test('private manuscripts yield editable captions, no URL or automatic attribution',()=>{
  const sample=fromText('# 红屋顶\n作者：三月\n## 夜班\n一棵树。第二棵树！还有最后一棵。后来呢？',whale);
  assert.deepEqual(sample.lines,['一棵树。','第二棵树！','还有最后一棵。']);
  assert.equal(sample.title,'红屋顶');
  assert.equal(sample.author,'三月');
  assert.equal(sample.source,null);
  assert.equal(publicLink(sample),'');
  assert.equal(JSON.stringify(sample).includes('后来呢'),false);
  const tiny=fromText('下雨了',whale);
  assert.equal(tiny.author,'');
  assert.equal(tiny.lines.join(''),'下雨了');
  assert.ok(!tiny.lines.some(line=>!line));
  assert.throws(()=>fromText('一',whale),/三个字/);
  assert.throws(()=>fromText('  \n ',whale));
  assert.throws(()=>fromText('# 只有书名',whale));
  assert.throws(()=>fromText('<script>1</script>\u0000',whale));
  const paragraph='晚霞飘过我的窗前'.repeat(1200);
  const one=fromText(paragraph,{...whale,format:'wide',music:false,seconds:24});
  assert.equal(one.format,'wide');
  assert.equal(one.music,false);
  assert.equal(one.seconds,24);
  assert.equal(one.template,'whale');
  assert.ok(one.lines.every(line=>Array.from(line).length<=40));
  assert.equal(parseProject(JSON.stringify(one)).title,one.title);
  assert.ok(excerpt(paragraph).endsWith('…'));
});

test('project and file boundary, private strings stay plain and filenames stay flat',async()=>{
  const hostile={...whale,title:'../<a>evil</a>.\\',lines:['</textarea>','<img onerror=alert()>','稿纸']};
  assert.equal(parseProject(JSON.stringify(hostile)).lines[1],hostile.lines[1]);
  assert.doesNotMatch(stem(hostile),/[/\\<>]|\.\./);
  for(const patch of [{title:''},{lines:['bad']},{lines:['\n','2','3']},{lines:['5'.repeat(41),'2','3']},{title:'树'.repeat(25)},{template:'__proto__'},{music:'yes'},{author:1},{format:'square'},{source:{book:'snow',chapter:6}},{source:{book:'snow',chapter:2,body:'p'}},{source:'file'},{version:2},{seconds:8},{remote:'https://example.org'}]){
    assert.throws(()=>parseProject(JSON.stringify({...whale,...patch})),undefined,JSON.stringify(patch));
  }
  for(const text of ['{}','null','[1]','{x:','{"__proto__":{}}'])assert.throws(()=>parseProject(text));
  const file=(data,name)=>new File([data],name);
  assert.deepEqual(await readLocal(file(JSON.stringify(whale),'书.json'),whale),whale);
  await assert.rejects(readLocal(file('猫'.repeat(360000),'大稿.md'),whale),/1 MB/);
  await assert.rejects(readLocal(file('文本文本文本','wrong.bin'),whale));
  await assert.rejects(readLocal(file(Uint8Array.of(0xa1,0xa1,0xa1),'旧.txt'),whale),/UTF-8/);
  assert.equal((await readLocal(file('# 虹\n一二三','稿.MD'),whale)).title,'虹');
});

test('a 30 fps timeline covers the opening, detail, return and title with no gaps',()=>{
  for(const seconds of [16,24]){
    const project={...whale,seconds};
    const cues=timeline(project);
    assert.deepEqual(cues.map(c=>c.text),[...whale.lines,whale.title+'\n'+whale.author]);
    assert.equal(cues[0].start,0);
    assert.equal(cues.at(-1).end,seconds);
    for(const [index,cue] of cues.entries()){
      assert.equal(Number.isInteger(Math.round(cue.start*1e6)*30/1e6),true);
      if(index)assert.equal(cues[index-1].end,cue.start);
      for(let f=Math.round(cue.start*30); f<Math.round(cue.end*30); f++)assert.equal(cueAt(cues,f/30),index);
    }
    assert.equal(cueAt(cues,seconds),3);
    const srt=toSrt(project);
    assert.ok(srt.includes('00:00:00,000 --> 00:00:0'+(seconds===16?'6':'9')+',000'));
    assert.ok(srt.includes('--> 00:00:'+seconds+',000\n'+whale.title+'\n'+whale.author));
    assert.equal(srt.match(/-->/g).length,4);
  }
});

test('word wrapping keeps paired punctuation and Latin words with their text',()=>{
  const measure=s=>Array.from(s).length;
  const lines=fitLines('窗前有人，捡起一片叶。',4,measure);
  assert.ok(lines.every(l=>!/^[。，]/.test(l)&&measure(l)<=4));
  assert.equal(lines.join(''),'窗前有人，捡起一片叶。');
  assert.deepEqual(fitLines('White fox',8,measure),['White','fox']);
  assert.deepEqual(fitLines('ABCDEF',3,measure),['ABC','DEF']);
});
