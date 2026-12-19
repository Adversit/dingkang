// Only the title and the current project's visible text reach this module.
// The chapter list is a disposable snapshot, never part of the author archive.
const xml = value => value.replace(/[&<>"']/g, mark => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;',
})[mark]);

// XML 1.0 excludes control characters (apart from tab, LF, CR), unpaired
// surrogates and U+FFFE/U+FFFF. Keep their positions visible in the copy.
const clean = text => text.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '\ufffd');
const length = text => Array.from(text).length;

export function heading(line) {
  if (line.length > 100) return '';
  const markdown = /^#{1,4}\s+(.+?)(?:\s+#+)?$/u.exec(line);
  if (markdown) return markdown[1].trim();
  // Prose such as “第一章里他走过这条街。” must remain a paragraph.
  const prefix = /^(?:第\s*[〇零一二三四五六七八九十百千万两\d０-９]{1,10}\s*[章回卷节幕部]|卷\s*[〇零一二三四五六七八九十百千两\d０-９]+|[上中下][卷篇部]|楔子|引子|序章|序言|序|前言|尾声|后记|终章|番外[一二三四五六七八九十\d]*)/u.exec(line);
  if (prefix && /^(?:[\s·：:、.．—\-｜|]+.+|（.+）|【.+】)?$/u.test(line.slice(prefix[0].length))) return line;
  return '';
}

function frontMatter(lines) {
  let title = '', author = '';
  const explicit = /^(?:《(.+?)》|书名\s*[:：]\s*(.+))$/u.exec(lines[0]);
  const levelOne = /^#\s+(.+)$/u.exec(lines[0]);
  if (explicit) title = explicit[1] || explicit[2];
  else if (levelOne && !lines.slice(1).some(line => /^#\s+/u.test(line))) title = levelOne[1];
  title=title.trim();
  if (!explicit?.[1]) title=title.replace(/^《(.+)》$/u,'$1');
  if (title && length(title)<=100) lines.shift();
  else title = '';
  const credit = /^(?:作者|笔名|著者)\s*[:：]\s*(.+)$/u.exec(lines[0]);
  if (credit && length(credit[1])<=48) {
    author = credit[1];
    lines.shift();
  }
  return {title,author};
}

function divide(lines, fallback) {
  const chapters = [];
  let title = '', paragraphs = [];
  for (const line of lines) {
    const label = heading(line);
    if (!label) {
      paragraphs.push(line);
      continue;
    }
    if (paragraphs.length) {
      chapters.push({title:title || fallback, paragraphs});
      paragraphs = [];
      title = '';
    }
    title = title ? title + ' · ' + label : label;
  }
  if (paragraphs.length) chapters.push({title:title || fallback, paragraphs});
  else if (title && chapters.length) chapters.at(-1).paragraphs.push(title);
  else if (lines.length) chapters.push({title:fallback, paragraphs:lines});
  return chapters;
}

export function manuscript({name,local,scenes}) {
  const groups = [];
  let title = clean(name.trim()), author = '';
  scenes.forEach(({title:sceneTitle, body, current}, index) => {
    const rows = clean(body).split(/\r\n?|\n|\u2028|\u2029/u).map(row => row.trim()).filter(Boolean);
    if (!rows.length) return;
    // Only the single-page writer has book-level front matter. An owner's
    // first scene can be private and absent from the selected sample.
    if (local) {
      const metadata = frontMatter(rows);
      if (!title) title = metadata.title;
      author = metadata.author;
    }
    if (!rows.length) return;
    const caption = clean(sceneTitle.trim());
    const fallback = caption || (local ? '正文' : '第' + (index + 1) + '章');
    const parts = divide(rows, fallback);
    const whole = {title:fallback, paragraphs:rows};
    groups.push({current, parts, whole});
  });
  if (!title) title = clean(scenes.find(scene => scene.current)?.title.trim() || '未命名作品');
  if (!groups.length) throw new Error('请先写下正文，再制作样书。');
  return {title, author, groups};
}

export function listChapters(groups, split) {
  return groups.flatMap(({parts,whole,current},group) =>
    (split ? parts : [whole]).map((chapter,part) => ({...chapter,group,part,current})));
}

export function bookDetails(title,author) {
  title = clean(title.trim());
  author = clean(author.trim());
  if (!title || length(title)>100) throw new Error('请填写 1 至 100 个字的书名。');
  if (length(author)>48) throw new Error('署名最多 48 个字，也可以留空。');
  return {title,author};
}

export function fileStem(title) {
  let name = title.replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replace(/[\t\r\n\\/:*?"<>|]/g,'·').replace(/[. ]+$/u,'');
  if (!name) name='样书';
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name='《'+name+'》';
  // Keep complete code points even on file systems with a 255-byte limit.
  const encoder = new TextEncoder();
  let result='';
  for (const char of name) {
    if (encoder.encode(result+char).length>236) break;
    result += char;
  }
  return result;
}

const css = `body { margin: 0 4%; line-height: 1.85; }
h1 { text-align: center; font-size: 1.55em; font-weight: normal; margin: 2em 0 1.75em; line-height: 1.5; }
p { margin: 0 0 .45em; text-align: justify; text-indent: 2em; orphans: 2; widows: 2; line-break: strict; overflow-wrap: anywhere; }
li { margin: .7em 0; }
a { color: inherit; }
.cover { margin: 0; text-align: center; }
.cover img { width: auto; max-width: 100%; max-height: 98vh; }
`;

const container = `<?xml version="1.0" encoding="UTF-8"?>
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
  <rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`;

function page(title, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="zh-CN" xml:lang="zh-CN">
<head><title>${xml(title)}</title><link rel="stylesheet" type="text/css" href="book.css"/></head>
<body>${body}</body>
</html>`;
}

export function makeEpub({title, author, chapters, cover}, zip) {
  if (!zip?.zipSync) throw new Error('未能加载制书工具。请先下载原稿，重新打开工坊后再试。');
  if (!chapters.length) throw new Error('请选择至少一章。');
  const {strToU8,zipSync} = zip;
  const modified = new Date().toISOString().slice(0,19)+'Z';
  const id = 'urn:uuid:' + crypto.randomUUID();
  const files = {
    mimetype: [strToU8('application/epub+zip'),{level:0}],
    'META-INF/container.xml':strToU8(container),
    'EPUB/book.css':strToU8(css),
    'EPUB/cover.jpg':[cover,{level:0}],
    'EPUB/cover.xhtml':strToU8(page(title,
      '<div class="cover" epub:type="cover"><img src="cover.jpg" alt="'+xml(title+(author?' · '+author:''))+'"/></div>')),
  };
  const toc=[], items=[], spine=[];
  chapters.forEach((chapter,index) => {
    const name='chapter-'+(index+1);
    const href=name+'.xhtml';
    const header=xml(chapter.title);
    const paragraphs=chapter.paragraphs.map(line=>'<p>'+xml(line)+'</p>').join('\n');
    files['EPUB/'+href]=strToU8(page(chapter.title,
      '<section epub:type="chapter"><h1>'+header+'</h1>\n'+paragraphs+'</section>'));
    toc.push('<li><a href="'+href+'">'+header+'</a></li>');
    items.push('<item id="'+name+'" href="'+href+'" media-type="application/xhtml+xml"/>');
    spine.push('<itemref idref="'+name+'"/>');
  });
  files['EPUB/nav.xhtml']=strToU8(page('目录',
    '<nav epub:type="toc" id="toc"><h1>目录</h1><ol>'+toc.join('\n')+'</ol></nav>'));
  files['EPUB/package.opf']=strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="zh-CN">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">${id}</dc:identifier>
    <dc:title>${xml(title)}</dc:title>
    ${author ? '<dc:creator>'+xml(author)+'</dc:creator>' : ''}
    <dc:language>zh-CN</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="style" href="book.css" media-type="text/css"/>
    <item id="cover-image" properties="cover-image" href="cover.jpg" media-type="image/jpeg"/>
    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="toc" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/>
    ${items.join('\n    ')}
  </manifest>
  <spine>
    <itemref idref="cover"/>
    <itemref idref="toc"/>
    ${spine.join('\n    ')}
  </spine>
</package>`);
  return zipSync(files,{level:5});
}
