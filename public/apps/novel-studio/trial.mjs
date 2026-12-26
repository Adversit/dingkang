// Textarea offsets count UTF-16 code units. Repeated paragraphs must keep their own offsets.
export function passage(text, start, end) {
  if (start !== end) {
    const original = text.slice(start, end);
    return original.trim() ? {start, end, original, selected: true} : null;
  }
  let nearest = null;
  let distance = Infinity;
  for (const row of text.matchAll(/[^\r\n]+/g)) {
    if (!row[0].trim()) continue;
    const left = row.index;
    const right = left + row[0].length;
    const gap = Math.max(left - start, start - right, 0);
    if (gap < distance) {
      nearest = {start: left, end: right, original: row[0], selected: false};
      distance = gap;
    }
    if (right >= start) break;
  }
  return nearest;
}

// Mark a single changed span. Iterate whole code points to keep emoji intact.
export function changedSpan(original, revision) {
  const a = Array.from(original);
  const b = Array.from(revision);
  let first = 0;
  let last = 0;
  const common = Math.min(a.length, b.length);
  while (first < common && a[first] === b[first]) first++;
  while (first + last < common && a.at(-1 - last) === b.at(-1 - last)) last++;
  return [a.slice(0, first).join(''), a.slice(first, a.length - last).join(''), a.slice(a.length - last).join('')];
}

export function tryPassage(part, countCharacters) {
  const dialog = document.getElementById('nv-trial');
  const original = document.getElementById('nv-trial-original');
  const draft = document.getElementById('nv-trial-draft');
  const hint = document.getElementById('nv-trial-hint');
  const apply = dialog.querySelector('[value="apply"]');
  const size = countCharacters(part.original);
  document.getElementById('nv-trial-scope').textContent =
    (part.selected ? '选中文字' : '当前段落') + ' · ' + size + ' 字';
  draft.value = part.original;
  let compared;
  draft.oninput = () => {
    if (draft.value === compared) return;
    compared = draft.value;
    if (draft.value === part.original) original.textContent = part.original;
    else {
      const [head, removed, tail] = changedSpan(part.original, draft.value);
      const mark = document.createElement('mark');
      mark.textContent = removed;
      original.replaceChildren(head, mark, tail);
    }
    const length = countCharacters(draft.value);
    const delta = length - size;
    apply.disabled = !length || draft.value === part.original;
    hint.textContent = !length ? '新版不能为空' : apply.disabled ? '改写新版，采用后才会替换原文。'
      : '新版 ' + length + ' 字' + (delta ? ' · ' + (delta > 0 ? '多 ' : '少 ') + Math.abs(delta) + ' 字' : ' · 字数相同');
  };
  draft.onkeydown = event => {
    if (!event.isComposing && event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      apply.click();
    }
  };
  draft.oninput();
  dialog.returnValue = '';
  dialog.showModal();
  draft.setSelectionRange(draft.value.length, draft.value.length);
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      const result = dialog.returnValue === 'apply' && !apply.disabled ? draft.value : null;
      draft.oninput = null;
      draft.onkeydown = null;
      draft.value = '';
      original.replaceChildren();
      resolve(result);
    }, {once: true});
  });
}
