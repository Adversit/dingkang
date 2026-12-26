import { checkTraceFile } from './trace-reader.js';
import { examples } from './trace-example.js';
import {
  makeReport, origins, elapsed, lane, outcome, evidence, guidance, method, groupText, compareText,
  tokenText, markdown, printable,
} from './trace-report.js';

const $ = id => document.getElementById('tr-' + id);
const size = 24;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(label, fn) {
  const button = el('button', label);
  button.type = 'button';
  button.onclick = fn;
  return button;
}

function pages(container, count, page, change) {
  container.replaceChildren();
  if (count <= size) return;
  const previous = action('上页', () => change(page - 1));
  const next = action('下页', () => change(page + 1));
  previous.disabled = !page;
  next.disabled = (page + 1) * size >= count;
  container.append(previous, el('span', page + 1 + ' / ' + Math.ceil(count / size)), next);
}

function localText(text) {
  return text.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim();
}

export function mountTraceReview(stop) {
  const teaching = document.querySelectorAll('.ag-instrument, .ag-learn');
  let sources = [];
  let report;
  let side = 'a';
  let selected;
  let filtered = false;
  let page = 0;
  let comparing = false;
  let worker;
  let visited = false;
  const names = new Map();

  function status(message, error = false) {
    $('status').textContent = message;
    $('status').classList.toggle('tr-alert', error);
  }

  function cancel() {
    worker?.terminate();
    worker = null;
    $('cancel').hidden = true;
    $('panel').removeAttribute('aria-busy');
  }

  function chooseMode(mode) {
    const review = mode === 'review';
    stop();
    document.getElementById('toast').hidden = true;
    for (const name of ['meeting','teach','review']) {
      $(name).setAttribute('aria-pressed', String(name === mode));
    }
    document.getElementById('meeting').hidden = mode !== 'meeting';
    $('panel').hidden = !review;
    for (const pane of teaching) pane.hidden = mode !== 'teach';
    if (!review) {
      cancel();
      status('');
      hideNames();
      $('exports').open = false;
    } else if (!visited) {
      visited = true;
      demo();
    }
    window.scrollTo(0, 0);
  }

  function clear() {
    cancel();
    sources = [];
    report = null;
    selected = null;
    names.clear();
    $('names').checked = false;
    $('results').hidden = $('exports').hidden = $('clear').hidden = $('add').hidden = true;
    $('exports').open = false;
    $('demo').hidden = false;
    $('origin').textContent = '本机复盘';
    for (const id of ['a', 'b', 'rows', 'detail', 'changes', 'pages', 'more', 'side-a', 'side-b', 'delta', 'scale', 'caption'])
      $(id).replaceChildren();
    status('');
  }

  function fillSelector(id, choices, chosen, excluded = -1) {
    const select = $(id);
    select.replaceChildren();
    if (id === 'b') select.add(new Option('不比较', ''));
    choices.forEach((trace, index) => {
      if (index === Number(excluded)) return;
      const origin = sources.length > 1 ? '文件 ' + (id === 'a' ? 1 : 2) + ' · ' : '';
      const label = origin + '轨迹 ' + (index + 1) + ' · ' + elapsed(trace.window);
      select.add(new Option(label, index));
    });
    select.value = String(chosen);
  }

  function install(files, first = 0) {
    sources = files;
    $('names').checked = false;
    const sample = sources[0][0].kind === 'sample';
    fillSelector('a', sources[0], first);
    fillSelector('b', sources[1] ?? sources[0], sample ? 1 : sources[1] ? 0 : '', sources[1] ? -1 : first);
    $('label-a').hidden = sample || (sources.length === 1 && sources[0].length === 1);
    $('label-b').hidden = $('label-a').hidden;
    $('local').hidden = sources[0][0].kind !== 'file';
    $('add').hidden = sample || sources.length === 2;
    $('clear').hidden = sample;
    $('demo').hidden = true;
    $('results').hidden = $('exports').hidden = false;
    $('exports').open = false;
    update();
    window.scrollTo(0, 0);
  }

  function demo() {
    cancel();
    install([examples()]);
    status('');
  }

  function update() {
    const a = sources[0][$('a').value];
    const b = (sources[1] ?? sources[0])[$('b').value];
    report = makeReport(a, b);
    names.clear();
    for (const [raw, clean] of [[a, report.a], [b, report.b]]) {
      if (!raw) continue;
      raw.rows.forEach((row, i) => {
        if (!row.name) return;
        names.set(clean.rows[i].alias, { name: localText(row.name), service: localText(row.service) });
      });
    }
    $('origin').textContent = origins[report.kind];
    $('side-b').hidden = $('diff').hidden = !report.b;
    $('delta').hidden = report.delta == null;
    $('delta').replaceChildren(el('span', '跨度差 B − A'), el('strong', elapsed(report.delta, true)));
    for (const key of ['a', 'b']) {
      const trace = report[key];
      if (!trace) continue;
      const notes = trace.failed + ' 失败' + (trace.hints ? ' · ' + trace.hints + ' 线索' : '');
      $('side-' + key).replaceChildren(
        el('span', key.toUpperCase(), 'tr-letter'),
        el('strong', trace.window == null ? trace.rows.length + ' 步' : elapsed(trace.window)),
        el('span', notes, trace.failed ? 'tr-alert' : ''),
      );
    }
    $('method').querySelector('div').replaceChildren(...method(report).map(text => el('p', text)));
    renderCompare();
    switchSide('a');
  }

  function showAlias(alias) {
    const local = names.get(alias);
    if (!local || (!$('names').checked && report.kind === 'file')) return alias;
    return local.name || alias;
  }

  function renderCompare(index = 0) {
    $('changes').replaceChildren();
    if (!report.b) return;
    const entries = report.comparison;
    for (const item of entries.slice(index * size, (index + 1) * size)) {
      const row = el('tr');
      const label = el('th', showAlias(item.alias));
      label.scope = 'row';
      if (showAlias(item.alias) !== item.alias) label.append(el('small', item.alias));
      row.append(label);
      for (const key of ['a', 'b']) {
        const group = item[key];
        const cell = el('td');
        if (!group) cell.textContent = '—';
        else {
          const link = action(groupText(group), () => {
            side = key;
            jumpTo(group.pick);
          });
          link.setAttribute('aria-label', '查看 ' + key.toUpperCase() + ' 的 ' +
            showAlias(item.alias) + '，' + groupText(group));
          cell.append(link);
        }
        row.append(cell);
      }
      row.append(el('td', compareText(item), item.delta < 0n ? 'tr-good' : item.delta > 0n ? 'tr-alert' : ''));
      $('changes').append(row);
    }
    pages($('more'), entries.length, index, n => {
      renderCompare(n);
      $('diff').scrollIntoView({ block: 'start' });
    });
  }

  function switchSide(key) {
    side = key;
    filtered = false;
    const trace = report[side];
    selected = trace.pick;
    page = Math.floor(trace.rows.indexOf(selected) / size);
    drawTimeline();
  }

  function displayRows() {
    return filtered ? report[side].rows.filter(row => row.status === 2 || row.clue) : report[side].rows;
  }

  function jumpTo(row) {
    filtered = false;
    selected = row;
    page = Math.floor(report[side].rows.indexOf(selected) / size);
    drawTimeline();
    $('rows').querySelector('[aria-pressed=true]').focus();
  }

  function details() {
    const trace = report[side];
    const row = selected;
    const panel = $('detail');
    panel.replaceChildren();
    if (!row) {
      panel.append(el('p', '本次没有明确失败或异常线索。未设置状态的记录仍需结合日志核实。'));
      return;
    }
    const heading = el('div', null, 'tr-detail-title');
    const result = report.kind === 'lesson' ? (row.status === 2 ? '受阻' : '完成') : outcome(row);
    heading.append(el('span', row === trace.pick ? trace.reason : '选中记录'), el('b', result, row.status === 2 ? 'tr-alert' : ''));
    panel.append(heading, el('h3', '#' + row.serial + ' ' + showAlias(row.alias)));
    if ($('names').checked && names.has(row.alias)) {
      const { service } = names.get(row.alias);
      panel.append(el('p', [row.alias, service].filter(Boolean).join(' · '), 'tr-meta'));
    }
    const clues = evidence(row);
    if (clues.length) panel.append(el('p', clues.join(' · '), row.status === 2 || row.clue ? 'tr-alert' : 'tr-meta'));
    if (row.start != null) {
      const facts = el('dl');
      const fact = (term, value) => facts.append(el('dt', term), el('dd', value));
      fact('起止偏移', elapsed(row.start) + ' → ' + elapsed(row.start + row.duration));
      fact('耗时', elapsed(row.duration));
      fact('子项未覆盖', elapsed(row.gap));
      if (row.input != null || row.output != null) fact('Token 入 / 出', tokenText(row));
      panel.append(facts);
    }
    panel.append(el('p', guidance(row), 'tr-guide'));
    const links = el('div', null, 'tr-links');
    if (row.parent) links.append(action('回到父项 #' + row.parent, () => jumpTo(trace.rows.find(item => item.serial === row.parent))));
    if (row !== trace.pick) links.append(action('回看 #' + trace.pick.serial, () => jumpTo(trace.pick)));
    panel.append(links);
  }

  function drawTimeline() {
    for (const key of ['a', 'b']) $('side-' + key).setAttribute('aria-pressed', String(key === side));
    const trace = report[side];
    const rows = displayRows();
    const lesson = report.kind === 'lesson';
    const list = $('rows');
    const scale = $('scale');
    const warnings = [trace.missing && trace.missing + ' 项缺父级', trace.outside && trace.outside + ' 项越界'].filter(Boolean);
    $('caption').textContent = side.toUpperCase() + (lesson ? ' · 模拟步骤' : ' · 时间线') + ' (' + rows.length + ')';
    $('filter').setAttribute('aria-pressed', String(filtered));
    scale.replaceChildren();
    scale.hidden = lesson;
    if (!lesson) scale.append(el('span', '操作'), el('span', '0'), el('span', elapsed(trace.window)), el('span', '耗时'));
    list.replaceChildren();
    for (const row of rows.slice(page * size, (page + 1) * size)) {
      const button = action('', () => {
        selected = row;
        list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        details();
        if (matchMedia('(max-width: 830px)').matches) $('detail').scrollIntoView({ block: 'nearest' });
      });
      button.className = 'tr-row';
      button.dataset.level = row.status === 2 ? 'error' : row.clue ? 'clue' : row.status ? 'ok' : 'unset';
      button.setAttribute('aria-pressed', String(row === selected));
      const label = el('span', null, 'tr-row-label');
      label.style.setProperty('--level', Math.min(4, row.depth));
      if (row.depth) label.classList.add('tr-child');
      label.append(el('span', '#' + row.serial), el('strong', showAlias(row.alias)));
      const track = el('span', null, 'tr-track');
      track.setAttribute('aria-hidden', 'true');
      if (!lesson) {
        const bar = el('i');
        bar.style.left = 'min(' + lane(row.start, trace.window) + ', calc(100% - 3px))';
        bar.style.width = lane(row.duration, trace.window);
        track.append(bar);
      }
      const state = row.status === 2 ? '失败' : row.clue ? '线索' : lesson ? '完成' : outcome(row);
      button.append(label, track, el('span', lesson ? state : elapsed(row.duration), 'tr-duration'));
      button.setAttribute('aria-label', '#' + row.serial + ' ' + showAlias(row.alias) + '，' + state +
        (lesson ? '' : '，耗时 ' + elapsed(row.duration)));
      list.append(button);
    }
    if (!rows.length) list.append(el('p', '没有匹配项，再按一次筛选即可查看全部。', 'tr-empty'));
    pages($('pages'), rows.length, page, n => {
      page = n;
      selected = rows[page * size];
      drawTimeline();
      list.querySelector('button').focus();
    });
    if (warnings.length) $('pages').append(el('span', warnings.join(' · '), 'tr-alert'));
    const picked = list.querySelector('[aria-pressed=true]');
    if (picked) list.scrollTop = Math.max(0, picked.offsetTop - list.clientHeight + picked.offsetHeight + 6);
    details();
  }

  function hideNames() {
    if (!$('names').checked) return;
    $('names').checked = false;
    drawTimeline();
    renderCompare();
  }

  function load(files, append) {
    cancel();
    if (files.length > (append ? 1 : 2)) {
      status(append ? '请选择 1 份对照文件。' : '一次最多选择 2 份文件。', true);
      return;
    }
    try {
      files.forEach(checkTraceFile);
    } catch (error) {
      status(error.message, true);
      return;
    }
    status('正在本机读取…');
    $('cancel').hidden = false;
    $('panel').setAttribute('aria-busy', 'true');
    const failed = () => {
      cancel();
      status('当前环境无法启动本机分析。请允许本站使用 Worker 后重试，或查看示例。', true);
    };
    try {
      const task = new Worker(new URL('./trace-worker.js', import.meta.url), { type: 'module' });
      worker = task;
      task.onmessage = ({ data }) => {
        if (task !== worker) return;
        cancel();
        if (data.error) {
          status(data.error, true);
          return;
        }
        const batch = append ? [sources[0], ...data.results] : data.results;
        if (batch[1] && batch[0][0].kind !== batch[1][0].kind) {
          status('请选择两份 OTLP 文件，或两份模拟轨迹。模拟步骤不能与采集耗时对比。', true);
          return;
        }
        install(batch, append ? Number($('a').value) : 0);
        status('');
      };
      task.onerror = task.onmessageerror = event => {
        event.preventDefault();
        if (worker === task) failed();
      };
      task.postMessage(files);
    } catch {
      failed();
    }
  }

  function pick(append) {
    comparing = append;
    $('files').multiple = !append;
    $('files').click();
  }

  function download(html) {
    const output = html ? printable(report) : markdown(report);
    const type = html ? 'text/html' : 'text/markdown';
    const url = URL.createObjectURL(new Blob([output], { type: type + ';charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Agent-' + (report.kind === 'file' ? '本机' : '模拟') + '复盘.' + (html ? 'html' : 'md');
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('exports').open = false;
    $('exports').querySelector('summary').focus();
    status('已请求下载脱敏复盘。转发前请核对数值和调用结构。');
  }

  for (const mode of ['meeting','teach','review']) {
    $(mode).onclick = () => chooseMode(mode);
  }
  if (location.hash === '#teach') chooseMode('teach');
  $('load').onclick = () => pick(false);
  $('add').onclick = () => pick(true);
  $('files').onchange = () => {
    const files = Array.from($('files').files);
    $('files').value = '';
    if (files.length) load(files, comparing);
  };
  $('a').onchange = () => {
    if (!sources[1]) {
      const b = $('b').value === $('a').value ? '' : $('b').value;
      fillSelector('b', sources[0], b, $('a').value);
    }
    update();
  };
  $('b').onchange = update;
  $('side-a').onclick = () => switchSide('a');
  $('side-b').onclick = () => switchSide('b');
  $('clear').onclick = clear;
  $('cancel').onclick = () => { cancel(); status('已取消读取。'); };
  $('demo').onclick = demo;
  $('filter').onclick = () => {
    filtered = !filtered;
    const rows = displayRows();
    selected = rows.includes(report[side].pick) ? report[side].pick : rows[0];
    page = selected ? Math.floor(rows.indexOf(selected) / size) : 0;
    drawTimeline();
  };
  $('names').onchange = () => { drawTimeline(); renderCompare(); };
  $('html').onclick = () => download(true);
  $('md').onclick = () => download(false);
  document.addEventListener('click', event => {
    if (!$('exports').contains(event.target)) $('exports').open = false;
  });
  $('exports').onkeydown = event => {
    if (event.key === 'Escape') {
      $('exports').open = false;
      $('exports').querySelector('summary').focus();
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hideNames(); });
  window.addEventListener('pagehide', clear);
}
