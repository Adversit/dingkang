import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { heading, manuscript, listChapters, bookDetails, fileStem, makeEpub } from '../public/apps/novel-studio/edition-book.mjs';

const ctx = {self:{}, TextEncoder, TextDecoder, Uint8Array, Uint16Array, Uint32Array, Int32Array, ArrayBuffer};
const vendor = new URL('../public/apps/novel-studio/vendor/fflate-0.8.3.js', import.meta.url);
vm.runInNewContext(readFileSync(vendor,'utf8'),ctx);
const zip = ctx.self.fflate;
const guest = (body,title='') => manuscript({name:'',local:true,scenes:[{title,body,current:true}]});

test('书名、署名、章前段落、章回和重复标题按原稿顺序展开，能回到未分章的稿件', () => {
  const book = guest('《船灯还亮着》\r\n作者：林舟\r\n　致小满。\r\n第一章 过河\n　第一章里他走过这条街。\n第二回：重逢\n再见。\n## 第二回：重逢\n又见。\n尾声\n夜深。');
  assert.equal(book.title,'船灯还亮着');
  assert.equal(book.author,'林舟');
  const chapters=listChapters(book.groups,true);
  assert.deepEqual(chapters.map(ch=>ch.title),['正文','第一章 过河','第二回：重逢','第二回：重逢','尾声']);
  assert.deepEqual(chapters.flatMap(ch=>ch.paragraphs),['致小满。','第一章里他走过这条街。','再见。','又见。','夜深。']);
  assert.deepEqual(listChapters(book.groups,false)[0].paragraphs.slice(0,4),
    ['致小满。','第一章 过河','第一章里他走过这条街。','第二回：重逢']);
});

test('一段、连续卷章、孤行和 Markdown 标题保留；无正文时给出操作提示', () => {
  assert.equal(guest('灯','第一封信').title,'第一封信');
  assert.throws(()=>guest('  \n\t '),/正文/);
  assert.throws(()=>guest('《未完》\n笔名:小满'),/正文/);
  assert.equal(heading('第１２章｜开封'),'第１２章｜开封');
  assert.equal(heading('第两千零一夜。'),'');
  const sample=guest('# 雨声\n第一卷\n第一章\n窗外。\n第二章');
  assert.equal(sample.title,'雨声');
  assert.deepEqual(sample.groups[0].parts,[{title:'第一卷 · 第一章',paragraphs:['窗外。','第二章']}]);
  assert.deepEqual(guest('楔子').groups[0].parts[0].paragraphs,['楔子']);
  assert.equal(guest('# 一\n君。\n# 二\n归。').groups[0].parts[1].title,'二');
});

test('分卷、括号副标题和单独成行的序，保留标题中的内嵌书名号', () => {
  const book=guest('书名：《与《月》的约定》\n序\n入冬。\n卷一 落雪\n第一章（初见）\n守夜。\n下卷\n第2章【别离】\n相送。');
  assert.equal(book.title,'与《月》的约定');
  assert.deepEqual(book.groups[0].parts.map(ch=>ch.title),['序','卷一 落雪 · 第一章（初见）','下卷 · 第2章【别离】']);
  assert.equal(heading('序章里提到他。'),'');
  assert.equal(heading('卷一张纸。'),'');
});

test('未选择的首页署名不能进入另一章的样书，空草稿与其他元数据不参与导出', () => {
  const source = {name:'长河',local:false,scenes:[
    {title:'私稿',current:false,body:'作者：私有署名\n不可查看'},
    {title:'第二章',current:true,body:'已修改的当前章',revisions:[{body:'旧版本'}]},
    {title:'空章',current:false,body:'',draft:'旧草稿'},
  ]};
  const copy = structuredClone(source);
  const book = manuscript(source);
  assert.equal(book.title,'长河');
  assert.equal(book.author,'');
  assert.deepEqual(listChapters(book.groups,true).map(ch=>ch.current),[false,true]);
  assert.deepEqual(source,copy);
});

test('XML 字符保全、书名长度、Windows 保留名及多字节文件名', () => {
  const text = guest('日\u0000落\udfff\n山\u2028山');
  assert.deepEqual(text.groups[0].whole.paragraphs,['日\ufffd落\ufffd','山','山']);
  assert.throws(()=>bookDetails('   ',''),/书名/);
  assert.throws(()=>bookDetails('星'.repeat(101),''),/书名/);
  assert.throws(()=>bookDetails('书','星'.repeat(49)),/署名/);
  assert.equal(bookDetails(' 星 ','   ').author,'');
  assert.match(fileStem('CON'),/^《CON》$/);
  assert.equal(fileStem('灯\u202e.exe'),'灯.exe');
  assert.equal(fileStem('...'),'样书');
  assert.doesNotMatch(fileStem('启航<>|?/:\\*"  .'),/[<>|?:\\/*"]|[. ]$/u);
  const name = fileStem('🪶'.repeat(100));
  assert.ok(Buffer.byteLength(name)<=236);
  assert.ok(name.endsWith('🪶'));
});

test('真实 fflate 首条无压缩 MIME，章节 XHTML、目录与元数据一致，恶意标签和外链为纯文本', () => {
  const payload='</p><script>alert(1)</script><img src="https://example.org/test"/> & 🪶';
  const book=guest('第一章 A&B\n不收录\n## R&D <甲>\n'+payload);
  const chapters = listChapters(book.groups,true).slice(1);
  const cover=new Uint8Array([255,216,255,217]);
  const options = {title:'</title>样书 & 甲',author:'“飞” <鸟>',chapters,cover};
  const bytes = makeEpub(options,zip);
  const header = Buffer.from(bytes);
  assert.equal(header.readUInt32LE(0),0x04034b50);
  assert.equal(header.readUInt16LE(8),0);
  assert.equal(header.readUInt16LE(26),8);
  assert.equal(header.readUInt16LE(28),0);
  assert.equal(header.toString('ascii',30,58),'mimetypeapplication/epub+zip');
  const files=zip.unzipSync(bytes);
  assert.deepEqual(Object.keys(files),[
    'mimetype','META-INF/container.xml','EPUB/book.css','EPUB/cover.jpg','EPUB/cover.xhtml',
    'EPUB/chapter-1.xhtml','EPUB/nav.xhtml','EPUB/package.opf',
  ]);
  const read = name => zip.strFromU8(files['EPUB/'+name]);
  assert.deepEqual(files['EPUB/cover.jpg'],cover);
  assert.match(read('chapter-1.xhtml'),/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(read('chapter-1.xhtml'),/🪶/u);
  assert.match(read('nav.xhtml'),/R&amp;D &lt;甲&gt;/);
  assert.match(read('package.opf'),/urn:uuid:[a-f0-9-]{36}/);
  assert.match(read('package.opf'),/“飞” &lt;鸟&gt;/);
  assert.doesNotMatch(Object.keys(files).map(path=>zip.strFromU8(files[path])).join(''),/<script|src="https|不收录/);
  const anonymous=zip.unzipSync(makeEpub({...options,author:''},zip));
  assert.doesNotMatch(zip.strFromU8(anonymous['EPUB/package.opf']),/dc:creator/);
  assert.throws(()=>makeEpub({...options,chapters:[]},zip),/至少一章/);
  assert.throws(()=>makeEpub(options,null),/制书工具/);
});
