import { heading } from './edition-book.mjs';

// The exported guest draft contains an optional title, a blank line, then
// verbatim text. A separate preview is important for ambiguous plain files.
export async function inspectFile(file) {
  if (!/\.(?:txt|md)$/i.test(file.name)) throw new Error('请选择 TXT 或 MD 原稿。');
  if (file.size > 2 * 1024 * 1024) throw new Error('文件超过 2 MB，请分卷打开。');
  const bytes = await file.arrayBuffer();
  let raw;
  try {
    raw = new TextDecoder('utf-8', {fatal:true}).decode(bytes).replace(/\r\n?/gu,'\n');
  } catch {
    throw new Error('无法辨认编码，请另存为 UTF-8 再试。');
  }
  if (/[\0-\x08\x0b\x0c\x0e-\x1f]/u.test(raw)) throw new Error('请使用纯文本原稿。');
  if (!raw.trim()) throw new Error('文件是空的。');
  const first = /^([^\n]+)\n\n/u.exec(raw);
  const title = first ? first[1].replace(/^#\s+/u,'') : '';
  const body = first ? raw.slice(first[0].length) : raw;
  if (body.length > 500000 || (raw.length > 500000 && (!first || title.length > 100))) {
    throw new Error('每卷正文最多 50 万字，请分卷打开。');
  }
  if (!title.trim() || title.length > 100) return {title:'',body:raw,raw,useTitle:false};
  const useTitle = /^#\s/u.test(first[1]) || file.name.replace(/\.[^.]+$/u,'') === title;
  return {title,body,raw,useTitle};
}

export function chapterMap(text) {
  const entries = [];
  for (const match of text.matchAll(/[^\r\n\u2028\u2029]+/gu)) {
    const line = match[0].trim();
    if (!line) continue;
    const title = heading(line);
    if (!title && entries.length) continue;
    const start = match.index + match[0].length - match[0].trimStart().length;
    entries.push({title:title || '开头',start,end:start+line.length,heading:!!title});
  }
  return entries;
}

export function nextChapter(text, name) {
  if (/[\n\r\u2028\u2029]/u.test(name)) throw new Error('章节标题请写在同一行。');
  const parts = chapterMap(text).filter(row=>row.heading);
  const last = /^第\s*([\d０-９一二三四五六七八九十]+)\s*章/u.exec(parts.at(-1)?.title ?? '');
  const sequence = last?.[1].normalize('NFKC') ?? '';
  const digits = '零一二三四五六七八九';
  const tens = /^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/u.exec(sequence);
  const n = tens ? digits.indexOf(tens[1] || '一')*10 + digits.indexOf(tens[2]) :
    Number(sequence) || (sequence.length===1 ? digits.indexOf(sequence) : parts.length);
  const label = '第'+(n+1)+'章'+(name.trim()?'　'+name.trim():'');
  if (label.length>100) throw new Error('章节标题连同序号最多 100 字。');
  const gap = !text || text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
  return gap+label+'\n\n';
}

function modal(id, configure) {
  const dialog = document.getElementById(id).content.firstElementChild.cloneNode(true);
  const form = dialog.querySelector('form');
  return new Promise(resolve => {
    configure(form, value => {
      dialog.close();
      resolve(value);
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(null);
    }, {once:true});
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function openFile(file, dirty, backup) {
  const draft = await inspectFile(file);
  return modal('nv-file-template', (form, accept) => {
    const check = form.elements.useTitle;
    const status = form.querySelector('[role=status]');
    const submit = form.querySelector('[value=read]');
    const copy = form.elements.backup;
    const excerpt = form.querySelector('.nv-file-excerpt');
    form.querySelector('h3').textContent = file.name;
    check.parentNode.hidden = !draft.title;
    check.checked = draft.useTitle;
    copy.hidden = !dirty;
    const preview = () => {
      const body = check.checked ? draft.body : draft.raw;
      excerpt.textContent = (check.checked ? draft.title+'\n\n' : '') + body.slice(0,220) + (body.length>220?'…':'');
      const long = body.length > 500000;
      status.textContent = long ? '每卷正文最多 50 万字，请分卷打开。'
        : !copy.hidden ? '请先下载当前稿，下一步将替换本页内容。'
        : '仅在本页打开 · '+body.replace(/\s/gu,'').length.toLocaleString('zh-CN')+' 字';
      submit.disabled = !copy.hidden || long;
    };
    check.onchange = preview;
    copy.onclick = () => {
      if (!backup()) return;
      copy.hidden = true;
      preview();
      submit.focus();
    };
    form.onsubmit = event => {
      if (event.submitter !== submit) return;
      event.preventDefault();
      accept(check.checked ? {title:draft.title,body:draft.body} : {title:'',body:draft.raw});
    };
    preview();
  });
}

export function openDirectory(text, cursor) {
  return modal('nv-directory-template', (form, accept) => {
    form.elements.cancel.onclick = () => accept(null);
    const nav = form.querySelector('nav');
    const items = chapterMap(text);
    const current = items.findLast(row=>row.start<=cursor);
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.title;
      button.onclick = () => accept(item);
      if (item===current) button.setAttribute('aria-current','location');
      nav.append(button);
    }
    form.onsubmit = event => {
      event.preventDefault();
      try {
        accept({append:nextChapter(text,form.elements.chapter.value)});
      } catch (error) {
        form.querySelector('[role=status]').textContent = error.message;
      }
    };
  });
}

// setSelectionRange alone does not scroll to off-screen lines in mobile Chrome.
// Lay out only the prefix at the textarea's real inner width, including wrapping.
export function revealLine(field, start, end) {
  field.focus();
  field.setSelectionRange(start,end);
  if (!start) { field.scrollTop = 0; return; }
  const css = getComputedStyle(field);
  const measure = document.createElement('div');
  measure.style.cssText = 'position:fixed;visibility:hidden;top:0;left:0;pointer-events:none;box-sizing:border-box;';
  for (const prop of ['font','lineHeight','letterSpacing','whiteSpace','overflowWrap','wordBreak','padding','tabSize']) {
    measure.style[prop] = css[prop];
  }
  measure.style.width = field.clientWidth+'px';
  measure.textContent = field.value.slice(0,start)+'\u200b';
  document.body.append(measure);
  field.scrollTop = measure.offsetHeight - 2*parseFloat(css.lineHeight);
  measure.remove();
}
