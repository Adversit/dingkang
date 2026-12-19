export type Entry = {date: string; mood: string; body: string};

export const feelings = ['很不错', '还平静', '有点累', '不太好', '说不清'] as const;
export const maxBody = 12000;
export const fileLimit = 64 * 1024;

export function localDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Shanghai'}).format(now);
}

export function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const day = new Date(value + 'T00:00:00Z');
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

export function calendarLabel(day: string) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('zh-CN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

export function manuscript({date, mood, body}: Entry) {
  // An explicit empty choice keeps a first paragraph such as “心情　还平静” intact.
  return '# 晚灯 · ' + date + '\n\n心情　' + (mood || '未记录') + '\n\n' + body;
}

export async function readLetter(file: Pick<File, 'name' | 'size' | 'arrayBuffer'>, today: string): Promise<Entry> {
  if (!/\.(md|txt)$/i.test(file.name)) throw Error('请选择 .md 手账或 .txt 文本。');
  if (file.size > fileLimit) throw Error('文件过大，请选择 64 KB 以内的手账或文本。');
  let body: string;
  try {
    body = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer()).replace(/\r\n?/g, '\n');
  } catch {
    throw Error('读不到这份文件。请检查文件是否可用，并以 UTF-8 编码保存。');
  }
  if (body.includes('\0')) throw Error('请打开 UTF-8 纯文本文件。');
  let mood = '';
  let date = today;
  if (body.startsWith('# 晚灯 · ')) {
    const head = /^# 晚灯 · ([^\n]+)\n\n/.exec(body);
    if (!head || !validDay(head[1])) throw Error('手账日期不正确，请检查文件第一行。');
    date = head[1];
    body = body.slice(head[0].length);
    const choice = /^心情　([^\n]*)\n\n/.exec(body);
    if (choice) {
      if (choice[1] !== '未记录' && !feelings.some(item => item === choice[1])) {
        throw Error('手账中的心情标记无法识别，请检查原文件。');
      }
      mood = choice[1] === '未记录' ? '' : choice[1];
      body = body.slice(choice[0].length);
    }
  }
  if (!body.trim()) throw Error('这份文件里还没有正文。');
  if (body.length > maxBody) throw Error('一页手账最多写 12000 字。请分成几份后再打开。');
  return {body, mood, date};
}

const closing = /^[，。、：；！？…）」】”’》〉.,:;!?%)]/;
const opening = /^[（「【“‘《〈(]$/;

// Preserve paragraph breaks, short words and grapheme clusters. The caller measures
// with the actual typeface used for the print. Each character is measured once.
export function linesFor(text: string, width: number, measure: (glyph: string) => number) {
  const split = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', {granularity: 'grapheme'}) : null;
  const lines: string[] = [];
  const cache = new Map<string, number>();
  const glyphWidth = (glyph: string) => {
    let n = cache.get(glyph);
    if (n === undefined) {
      n = measure(glyph);
      cache.set(glyph, n);
    }
    return n;
  };
  const paragraphs = text.replace(/\t/g, '    ').replace(/\n{3,}/g, '\n\n').split('\n');
  for (const paragraph of paragraphs) {
    if (!paragraph) { lines.push(''); continue; }
    const glyphs = split ? Array.from(split.segment(paragraph), s => s.segment) : Array.from(paragraph);
    for (let start = 0; start < glyphs.length;) {
      let end = start, size = 0, space = -1;
      while (end < glyphs.length) {
        const next = size + glyphWidth(glyphs[end]);
        if (next > width && end > start) break;
        size = next;
        if (glyphs[end] === ' ') space = end;
        end++;
      }
      if (end < glyphs.length && end > start + 1) {
        if (space > start && end - space <= 15 && /\w/.test(glyphs[end]) && /\w/.test(glyphs[end-1])) {
          end = space + 1;
        }
        if (opening.test(glyphs[end-1]) || closing.test(glyphs[end])) end--;
      }
      lines.push(glyphs.slice(start, end).join(''));
      start = end;
    }
  }
  return lines;
}

export const textFace = '"Kaiti SC", KaiTi, STKaiti, "Songti SC", SimSun, serif';
export const bodyWidth = 1250;
export const rowsPerPage = 14;
export type Paper = {size: number; pages: string[][]};

export function paginate(text: string, estimate: (glyph: string, size: number) => number): Paper {
  const body = text.trim();
  const rows = (size: number) => linesFor(body, bodyWidth, glyph => estimate(glyph, size));
  if (body.length <= 190) {
    const large = rows(61);
    if (large.length <= 8) return {size: 61, pages: [large]};
  }
  const lines = rows(49);
  const pages = [];
  for (let i = 0; i < lines.length; i += rowsPerPage) pages.push(lines.slice(i, i + rowsPerPage));
  return {size: 49, pages};
}

function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// One embedded illustration, no external font, script, URL or active Markdown.
// Printing a long note should not require keeping dozens of HD canvases in memory.
export function printBook(entry: Entry, paper: Paper, sky: string) {
  if (!/^data:image\/png;base64,[\w+/=]+$/.test(sky)) throw Error('插画暂时无法读取，请重新制作。');
  if (!validDay(entry.date)) throw Error('请填写完整的手账日期。');
  const date = calendarLabel(entry.date);
  const sheets = paper.pages.map((lines, i) =>
    '<section><div class="sky"></div><header>' + date + '<span>' + escapeText(entry.mood) + '</span></header>' +
    '<main>' + lines.map(line => '<div>' + escapeText(line) + '</div>').join('') + '</main>' +
    '<footer>晚灯<span>' + (i+1) + ' / ' + paper.pages.length + '</span></footer></section>'
  );
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>晚灯 · ' + entry.date + '</title>' +
    '<style>*{box-sizing:border-box}body{background:#d7d0bf;margin:0;color:#372f24;font-family:' + textFace + '}' +
    'section{container-type:inline-size;position:relative;background:#fff9e9;width:min(100%,760px);margin:20px auto;' +
    'aspect-ratio:3/4;break-after:page}section:last-child{break-after:auto}' +
    '.sky{height:26%;background:url(' + sky + ') center/cover}' +
    'header,footer{display:flex;justify-content:space-between;margin:4cqw 8cqw;padding-bottom:1.6cqw;' +
    'border-bottom:1px solid #c6a56d;font-size:3.4cqw;color:#724224}' +
    'main{margin:0 8cqw;font-size:3.1cqw;white-space:pre}main div{height:5.12cqw;line-height:5.12cqw;' +
    'border-bottom:1px solid #dfcfad}footer{position:absolute;bottom:4cqw;left:8%;right:8%;margin:0;border:0;font-size:2.5cqw}' +
    '@page{size:A4 portrait;margin:10mm}@media print{body{background:white;print-color-adjust:exact}' +
    'section{margin:0;width:188mm;break-inside:avoid}}</style><body>' + sheets.join('') + '</body></html>';
}
