import type {Evidence, Paper, SourceFile} from './domain';

export const pastedSource = '本页粘贴';
export const originalNote = (paper?:Paper) => paper?.source === '原创设计说明 v1.0';

/** An example must never silently become the second citation in a visitor's report. */
export function comparisonRows(entries:Evidence[], papers:Paper[], demo:boolean, showExamples:boolean) {
  if (!demo) return entries;
  const originals = new Set(papers.filter(originalNote).map(p=>p.id));
  const personal = entries.filter(e=>!originals.has(e.paperId));
  return showExamples || !personal.length ? entries.filter(e=>originals.has(e.paperId)) : personal;
}

export function locationOf(entry: Evidence, paper: Paper | undefined, files: SourceFile[]) {
  if (!entry.fileId) return {location:entry.section || '无全文页码', readable:!!paper};
  const file = files.find(f=>f.id === entry.fileId);
  if (!file || !entry.fileHash || entry.fileHash !== file.hash || paper?.fileId !== entry.fileId)
    return {location:'文件版本待核对', readable:false};
  if (file.pages && entry.page > file.pages) return {location:'页码超出文件范围',readable:false};
  const printed = entry.printedPage ? '（印刷页 '+entry.printedPage+'）' : '';
  return {location:'PDF 第 ' + entry.page + ' 页' + printed, readable:true};
}

export function sourceLine(entry: Evidence, paper: Paper | undefined, files: SourceFile[]) {
  const {location} = locationOf(entry,paper,files);
  const origin = {fact:'',author:'作者观点',ai:'AI 摘录 · 待核对',inference:'推断 · 待核对'}[entry.kind];
  return [paper?.authors, paper?.year, paper ? '《' + paper.title + '》' : '来源文献待核对',
    paper?.doi && 'DOI ' + paper.doi, originalNote(paper) && 'v1.0', location, origin,
    !originalNote(paper) && paper?.source!==pastedSource && paper?.verified===false && '书目信息未核验'].filter(Boolean).join(' · ');
}

export function doiLinks(paper?:Paper) {
  const doi = paper?.doi?.trim();
  return doi && /^10\.\d{4,9}\/\S+$/i.test(doi)
    ? ['https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/')] : [];
}

export function citeEvidence(entry: Evidence, paper: Paper | undefined, files: SourceFile[], demo: boolean) {
  const source = sourceLine(entry, paper, files);
  return [
    demo && (originalNote(paper) ? '【知证原创设计说明】' : '【手动摘录 · 请核对出处】'),
    entry.quote.split(/\r?\n/).map(line=>'> ' + line).join('\n'),
    source,
    entry.note && '批注　' + entry.note,
  ].filter(Boolean).join('\n\n');
}
