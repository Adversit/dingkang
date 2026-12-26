import type {Event} from './domain';

export type Clip = {key: string; title: string; summary?: string; sources: string[]; lines?: number[]};

export type DigestRow = {id:string; date:string; content:string; event_ids:string};

export function digestInfo(row:DigestRow) {
  const heading = row.content.match(/^#\s+(.+)$/m)?.[1].trim();
  let count: number | null = null;
  try {
    const ids:unknown = JSON.parse(row.event_ids);
    if (Array.isArray(ids) && ids.every(item=>typeof item==='string')) count=ids.length;
  } catch {
    // Older damaged rows are still editable. Identify the missing source count.
  }
  return {...row,title:heading || row.date+' 简报',count};
}

const tracking = /^(utm_.*|fbclid|gclid|mc_cid|mc_eid|ref_src|ref_url|igshid)$/i;
const urlPattern = /https?:\/\/[^\s，。；！、｜<>"]+/giu;

export function webSource(value: string) {
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return '';
  const url = new URL(value);
  if (!url.hostname || url.username || url.password) return '';
  // Signed query strings, timecodes and PDF page fragments must keep their exact spelling.
  const params = url.search.slice(1).split('&');
  const kept = params.filter(part => !tracking.test(part.split('=', 1)[0]));
  if (kept.length !== params.length) url.search = kept.join('&');
  return url.href;
}

export function redact(value: string) {
  return value.replace(urlPattern, part =>
    URL.canParse(part) && !webSource(part) ? '（已移除含登录信息的链接）' : part);
}

function identity(clip: Omit<Clip, 'key'>) {
  return clip.sources.length
    ? 'url:' + JSON.stringify([...clip.sources].sort())
    : 'note:' + JSON.stringify([clip.title, clip.summary || '']);
}

/** Same URL set is one story. Never collapse two stories just because one citation overlaps. */
export function mergeClips(items: Clip[]) {
  const bySource = new Map<string, Clip>();
  const summaries = new Map<string, Set<string>>();
  for (const item of items) {
    const id = identity(item);
    const first = bySource.get(id);
    if (!first) {
      bySource.set(id, {...item, lines: [...(item.lines || [])]});
      summaries.set(id, new Set(item.summary ? [item.summary] : []));
      continue;
    }
    first.lines?.push(...(item.lines || []));
    if (first.sources.length && first.title === new URL(first.sources[0]).hostname) first.title = item.title;
    if (item.summary) summaries.get(id)?.add(item.summary);
  }
  return [...bySource].map(([id,item]) => ({...item, summary: [...(summaries.get(id) || [])].join('\n')}));
}

type Row = {cells:string[]; line:number; end?:number};
function table(input:string, separator:string): Row[] {
  const rows:Row[] = [];
  let cells:string[] = [];
  let text = '', quoted = false, closed = false, line = 1, start = 1;
  for (let i = 0; i <= input.length; i++) {
    const c = input[i] ?? '\n';
    if (quoted) {
      if (c === '"' && input[i+1] === '"') {text += '"'; i++;}
      else if (c === '"') {quoted = false; closed = true;}
      else {text += c; if (c === '\n') line++;}
    } else if (c === '"' && !text && !closed) quoted = true;
    else if (c === separator || c === '\n') {
      cells.push(text.trim());
      text = '';
      closed = false;
      if (c === '\n') {
        if (cells.some(Boolean)) rows.push({line:start, end:line, cells});
        cells = [];
        start = ++line;
        if (rows.length > 301) throw new Error('一次最多编排 300 条材料。');
      }
    } else if (closed && c !== ' ') throw new Error('第 '+start+' 行的引号后有多余内容。');
    else text += c;
  }
  if (quoted) throw new Error('第 '+start+' 行的引号没有闭合。');
  return rows;
}

const headings = {
  title:/^(标题|篇名|名称|title|headline|name)$/i,
  summary:/^(摘要|说明|简介|内容|summary|description|abstract|note)$/i,
  url:/^(链接|网址|地址|来源链接|原文链接|url|link|href|sources?)$/i,
};

function delimiter(line:string) {
  if (line.includes('\t')) return '\t';
  if (/^https?:\/\/\S+$/i.test(line.trim())) return '';
  const cells = line.split(',').map(value => value.trim().replace(/^"|"$/g,''));
  return cells.length > 1 && (cells.some(value => headings.url.test(value)) ||
    cells.some(value => headings.title.test(value)) && cells.some(value => headings.summary.test(value)) ||
    cells.some(value => /^https?:\/\/\S+$/i.test(value))) ? ',' : '';
}

export function readPress(value: string) {
  if (value.length > 250000) throw new Error('一次最多编排 25 万字符，请拆成多份。');
  const input = value.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
  const separator = delimiter(input.trimStart().split('\n',1)[0]);
  const format = separator === ',' ? 'CSV' : separator ? 'TSV' : '文本';
  const rows:Row[] = separator ? table(input, separator) : input.split('\n').flatMap((text, i) =>
    text.trim() ? [{cells:[text.trim()],line:i+1}] : []);
  const header = rows[0]?.cells || [];
  const names = {title:header.findIndex(v=>headings.title.test(v)),
    summary:header.findIndex(v=>headings.summary.test(v)),url:header.findIndex(v=>headings.url.test(v))};
  const named = !!separator && (names.url >= 0 || (names.title >= 0 && names.summary >= 0));
  if (named) rows.shift();
  if (rows.length > 300) throw new Error('一次最多编排 300 条材料。');
  let linkCount = 0;
  const raw = rows.map(({cells,line}) => {
    const links = new Set<string>();
    function add(value:string) {
      if (++linkCount > 1200) throw new Error('一次最多编排 1,200 条链接。');
      const link = webSource(value);
      if (link) links.add(link);
      return link;
    }
    let title: string, summary: string;
    if (separator) {
      if (named && cells.length !== header.length) throw new Error('第 '+line+' 行的列数与表头不同。');
      const urlIndex = named ? names.url : cells.findIndex(v=>/^https?:\/\//i.test(v));
      const rest = cells.filter((_,i)=>i!==urlIndex);
      title = redact((named ? cells[names.title] : rest[0]) || '');
      summary = redact((named ? cells[names.summary] : rest.slice(1).join('｜')) || '');
      for (const value of (cells[urlIndex] || '').split(/\s+/).filter(Boolean)) {
        if (!add(value)) throw new Error('第 '+line+' 行请填写不含登录信息的 HTTP(S) 链接。');
      }
    } else {
      const note = cells[0].replace(/^[-*•]\s+/, '')
        .replace(/\[([^[\]\n]+)\]\((https?:\/\/(?:[^\s()]|\([^()\s]*\))+)\)/giu, '$1 $2');
      const clean = note.replace(urlPattern, value => {
        if (!URL.canParse(value)) return value;
        return add(value) ? '' : '（已移除含登录信息的链接）';
      }).trim();
      const parts = clean.split(/｜|\s\|\s/u).map(value=>value.trim());
      title = parts[0];
      summary = parts.slice(1).join('｜');
    }
    const sources = [...links];
    title ||= sources.length ? new URL(sources[0]).hostname : summary;
    if (!title) throw new Error('第 '+line+' 行缺少标题、摘要或链接。');
    const clip = {title, summary, sources, lines:[line]};
    return {key:identity(clip), ...clip};
  });
  const clips = mergeClips(raw);
  const lineEnds = new Map(rows.map(row=>[row.line,row.end ?? row.line]));
  return {clips, merged:raw.length - clips.length, format, lineEnds};
}

export function readClips(input: string) {
  return readPress(input).clips;
}

export function clipEvent(event: Event): Clip {
  const sources = event.items.map(item=>{
    const canonical=webSource(item.canonical_url);
    const original=webSource(item.raw_url);
    return original.includes('#') && original.split('#',1)[0]===canonical ? original : canonical;
  });
  return {
    key:event.id, title:event.displayTitle, summary:event.summary,
    sources:[...new Set(sources.filter(Boolean))],
  };
}

function escapeMarkdown(value: string) {
  return redact(value).replaceAll('\\','\\\\').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('[','\\[');
}

export function filterClips(rows:Clip[], query:string, site:string, missingSummary:boolean, editing='') {
  const term = query.trim().toLowerCase();
  return rows.map((item,i)=>({item,i})).filter(({item})=>
    item.key===editing || (!missingSummary || !item.summary?.trim()) &&
    (!site || (site==='-' ? !item.sources.length : item.sources.some(url=>new URL(url).hostname===site))) &&
    (!term || [item.title,item.summary,...item.sources].join(' ').toLowerCase().includes(term)));
}

export function pressMarkdown(title: string, selected: Clip[], demo = false, lead = '') {
  if (!selected.length) return '';
  const articles = selected.map((clip,i) => [
    '## ' + (i + 1) + '. ' + escapeMarkdown(clip.title),
    clip.summary && escapeMarkdown(clip.summary),
    ...clip.sources.map(url => '来源 ' + url),
  ].filter(Boolean).join('\n\n'));
  const intro = lead.trim() ? escapeMarkdown(lead.trim()).replace(/^/gm,'> ') : '';
  return ['# ' + escapeMarkdown(title.trim() || '知流选读'), demo && '示例素材', intro, ...articles].filter(Boolean).join('\n\n') + '\n';
}

export function materialLimit(name:string) {
  if (/\.html?$/i.test(name)) return 8;
  if (/\.(txt|md|markdown|csv|tsv)$/i.test(name)) return 1;
  throw new Error('格式不支持。请选择 TXT、Markdown、CSV、TSV 或知流网页版。');
}

// Read only the inert data block. Never create a document or resolve resources from imported HTML.
function reopen(html:string) {
  const payload = html.match(/<template id="zhiliu-v1">([^<]+)<\/template>/)?.[1];
  const invalid = new Error('无法识别知流网页版，请使用完整的知流导出文件。');
  if (!payload) throw invalid;
  let data;
  try { data = JSON.parse(payload); } catch { throw invalid; }
  if (typeof data?.title !== 'string' || typeof data.sample !== 'boolean' ||
      !Array.isArray(data.rows) || data.rows.length > 300) throw invalid;
  if (data.lead!==undefined && (typeof data.lead!=='string' || data.lead.length>500)) throw invalid;
  const lines = ['标题\t摘要\t链接'];
  for (const row of data.rows) {
    if (typeof row?.title !== 'string' || typeof row.summary !== 'string' ||
        !Array.isArray(row.sources) || !row.sources.every((source:unknown)=>typeof source==='string' && !!webSource(source))) throw invalid;
    lines.push([row.title, row.summary, row.sources.join(' ')].map(v => '"'+v.replaceAll('"','""')+'"').join('\t'));
  }
  return {material:lines.join('\n'), title:redact(data.title), lead:redact(data.lead || ''), sample:data.sample};
}

export function loadMaterial(name:string, input:string) {
  const edition = materialLimit(name) === 8;
  const file = edition ? reopen(input) : {material:input,title:'',lead:'',sample:false};
  if (!readPress(file.material).clips.length) throw new Error('没有可选编的材料，请检查文件内容。');
  return {...file,edition};
}
