// Local names are used to match operations here, then discarded. Exporters only
// receive this projection. Never spread a raw row into the report.
export const origins = {
  file: '本机导入 · OTLP',
  sample: '合成示例 · 模拟数据',
  lesson: '教学轨迹 · 模拟步骤，无计时',
};

export function elapsed(ns, signed = false) {
  if (ns == null) return '无计时';
  const sign = ns < 0n ? '−' : ns && signed ? '+' : '';
  const magnitude = ns < 0n ? -ns : ns;
  if (magnitude < 1000n) return sign + magnitude + ' ns';
  const [unit, scale] = magnitude < 1000000n ? [' μs', 1000] :
    magnitude < 1000000000n ? [' ms', 1000000] : [' s', 1000000000];
  return sign + Number((Number(magnitude) / scale).toFixed(3)) + unit;
}

export function lane(n, total) {
  return total ? Math.min(100, Number(n) * 100 / Number(total)).toFixed(7) + '%' : '0%';
}

export function evidence(row) {
  const clues = [];
  if (row.http) clues.push('HTTP ' + row.http);
  if (row.exceptions) clues.push('异常事件 × ' + row.exceptions);
  if (row.errorType) clues.push('已报 error.type');
  if (row.orphan) clues.push('缺父项');
  if (row.outside) clues.push('超出父区间');
  return clues;
}

export function outcome(row) {
  return ['未设置', 'OK', '失败'][row.status];
}

export function tokenText(row) {
  if (row.input == null && row.output == null) return '—';
  return (row.input ?? '—') + ' / ' + (row.output ?? '—');
}

function project(trace, alias) {
  const rows = trace.rows.map(row => ({
    serial: row.serial, parent: row.parent, depth: row.depth, alias: alias(row),
    status: row.status, http: row.http, exceptions: row.exceptions,
    errorType: row.errorType, orphan: row.orphan, outside: row.outside,
    clue: row.exceptions > 0 || row.errorType || row.http >= 400,
    input: row.input, output: row.output, start: row.start, duration: row.duration, gap: row.gap,
  }));
  let failed = 0;
  let hints = 0;
  let missing = 0;
  let outside = 0;
  let firstError;
  let firstClue;
  let longest;
  for (const row of rows) {
    if (row.status === 2) {
      failed++;
      if (!firstError || row.start + row.duration < firstError.start + firstError.duration) firstError = row;
    }
    if (row.clue) {
      hints++;
      if (!firstClue || row.start + row.duration < firstClue.start + firstClue.duration) firstClue = row;
    }
    if (!longest || row.gap > longest.gap) longest = row;
    if (row.orphan) missing++;
    if (row.outside) outside++;
  }
  const pick = firstError ?? firstClue ?? longest;
  const lesson = trace.kind === 'lesson';
  const reason = lesson ? (failed ? '模拟受阻' : '首个模拟步骤') :
    firstError ? '最早结束的失败' : firstClue ? '最早结束的线索' : '子项未覆盖时长最大';
  return { rows, window: trace.window, failed, hints, missing, outside, pick, reason };
}

function priority(row) {
  return row.status === 2 ? 2 : row.clue ? 1 : 0;
}

function groups(a, b) {
  const map = new Map();
  for (const [side, trace] of [['a', a], ['b', b]]) {
    for (const row of trace.rows) {
      if (!map.has(row.alias)) map.set(row.alias, { alias: row.alias, a: null, b: null });
      const grouped = map.get(row.alias);
      const summary = grouped[side] ??= { count: 0, total: 0n, failed: 0, pick: row };
      const difference = priority(row) - priority(summary.pick);
      if (difference > 0 || (!difference && row.duration > summary.pick.duration)) summary.pick = row;
      summary.count++;
      if (row.duration != null) summary.total += row.duration;
      if (row.status === 2) summary.failed++;
    }
  }
  const results = [...map.values()];
  for (const entry of results) {
    for (const side of [entry.a, entry.b]) {
      if (!side) continue;
      const n = BigInt(side.count);
      side.mean = a.window == null ? null : (side.total + n / 2n) / n;
    }
    entry.delta = entry.a?.mean != null && entry.b?.mean != null ? entry.b.mean - entry.a.mean : null;
  }
  // Largest absolute movements first. Missing matches remain visible.
  const magnitude = entry => entry.delta == null ? -1n : entry.delta < 0n ? -entry.delta : entry.delta;
  return results.sort((x, y) => magnitude(x) > magnitude(y) ? -1 : magnitude(x) < magnitude(y) ? 1 : 0);
}

export function makeReport(a, b = null) {
  if (b && a.kind !== b.kind) throw new Error('同一次复盘请选择相同来源的轨迹。');
  const aliases = new Map();
  let number = 0;
  function alias(row) {
    // A missing service name matches another missing service name. Unnamed spans
    // are intentionally separate because there is no reliable match key.
    const key = row.name && JSON.stringify([row.service, row.name]);
    if (key && aliases.has(key)) return aliases.get(key);
    const label = row.tag + ' ' + String(++number).padStart(2, '0');
    if (key) aliases.set(key, label);
    return label;
  }
  const primary = project(a, alias);
  const second = b ? project(b, alias) : null;
  return {
    kind: a.kind, a: primary, b: second,
    delta: b && a.window != null ? b.window - a.window : null,
    comparison: second ? groups(primary, second) : [],
  };
}

export function compareText(entry) {
  if (!entry.a) return '仅 B';
  if (!entry.b) return '仅 A';
  return elapsed(entry.delta, true);
}

export function groupText(side) {
  if (!side) return '—';
  return [side.count + ' 次', side.mean != null && elapsed(side.mean), side.failed && side.failed + ' 次失败']
    .filter(Boolean).join(' · ');
}

export function guidance(row) {
  if (row.duration == null) return row.status === 2 ? '在模拟推演中试选修复方案，再复测。' : '在模拟推演中查看每步的输入和输出。';
  if (row.http >= 500) return '对照服务端记录、依赖可用性和重试结果，核实失败范围。';
  if (row.http >= 400) return '核实请求参数、访问权限与该状态码是否符合业务预期。';
  if (row.status === 2 || row.clue) return '对照原始日志和调用方的处理结果，核实异常是否已被处理。';
  if (row.orphan || row.outside) return '先检查采样范围、跨服务上下文传播和时钟同步。';
  return '结合采样范围和内部计时继续定位，子项未覆盖的区间可能包含未记录的调用。';
}

export function method(report) {
  const notes = report.kind === 'lesson'
    ? ['按教学模板展示五个模拟步骤，无实测耗时。报告未收录笔记。']
    : [
      '跨度从最早开始算到最晚结束。子项未覆盖时长扣除直接子项在父区间内的并集，不能据此推定 CPU 时间或根因。',
      '失败只计 status.code = 2。异常事件、error.type 和 HTTP 4xx / 5xx 单列线索，可能与失败重合。未设置表示没有显式结果。',
      '编号按文件内该轨迹的出现顺序分配。缺父项、跨服务时钟偏差、采样和缺失字段都会影响判断。Token 按单项上报显示，空缺用 — 表示。',
    ];
  if (report.b) notes.push('B − A 按服务名和操作名完全相同配对。服务名均缺失时按操作名比对。无操作名的记录独立列出。' +
    (report.delta != null ? '各组平均耗时四舍五入至纳秒后相减。嵌套和并发操作不可直接加总。' : ''));
  return notes;
}

function digest(side, trace) {
  const { pick } = trace;
  const summary = [side + ' · ' + elapsed(trace.window), trace.rows.length + ' 项',
    '失败 ' + trace.failed, '线索 ' + trace.hints];
  if (trace.missing) summary.push('缺父项 ' + trace.missing);
  if (trace.outside) summary.push('越界 ' + trace.outside);
  const focus = [trace.reason + '为 #' + pick.serial + ' ' + pick.alias, ...evidence(pick)];
  if (pick.duration != null) focus.push('耗时 ' + elapsed(pick.duration));
  return [summary.join(' · '), focus.join('，') + '。' + guidance(pick)];
}

function sections(report) {
  const parts = [];
  if (report.b) parts.push({
    title: '操作对比', columns: ['操作', 'A 次数与均值', 'B 次数与均值', '均值差 B − A'],
    rows: report.comparison.map(entry => [entry.alias, groupText(entry.a), groupText(entry.b), compareText(entry)]),
  });
  for (const [side, trace] of [['A', report.a], ['B', report.b]]) {
    if (!trace) continue;
    const lesson = report.kind === 'lesson';
    parts.push({
      title: side + (lesson ? ' · 模拟步骤' : ' · 记录明细'),
      columns: lesson ? ['序号', '步骤', '模拟结果'] :
        ['项', '父项', '操作', '开始偏移', '耗时', '子项未覆盖', '结果', '证据', 'Token 入 / 出'],
      rows: trace.rows.map(row => lesson ? [String(row.serial), row.alias, row.status === 2 ? '受阻' : '完成'] :
        ['#' + row.serial, row.parent ? '#' + row.parent : '—', row.alias, elapsed(row.start), elapsed(row.duration),
          elapsed(row.gap), outcome(row), evidence(row).join('、') || '—', tokenText(row)]),
    });
  }
  return parts;
}

const privacy = '已去除原始名称、标识、参数与日志。转发前请核对数值和调用结构是否可公开。';

function highlights(report) {
  const notes = [origins[report.kind]];
  if (report.delta != null) notes.push('观测跨度 B − A ' + elapsed(report.delta, true));
  notes.push(...digest('A', report.a));
  if (report.b) notes.push(...digest('B', report.b));
  return notes;
}

export function markdown(report) {
  const lines = ['# Agent 运行复盘', '', ...highlights(report).flatMap(line => [line, ''])];
  const cells = values => '| ' + values.join(' | ') + ' |';
  for (const section of sections(report)) {
    lines.push('## ' + section.title, '', cells(section.columns), cells(section.columns.map(() => '---')),
      ...section.rows.map(cells), '');
  }
  lines.push('## 阅读方法', '', ...method(report).map(note => '- ' + note), '', privacy, '');
  return lines.join('\n');
}

const style = [
  ':root{font:16px/1.6 system-ui,sans-serif;color:#193738;background:#f2f7f6}',
  'body{max-width:1240px;margin:auto;padding:clamp(12px,3vw,44px)}',
  'header,section{padding:clamp(15px,2vw,28px);margin-bottom:20px;border-radius:12px;background:white}',
  'header{background:#15393c;color:white}header p:first-child{color:#96f6c6}',
  'h1,h2,p{margin:0 0 .6em}h1{font-size:28px}h2{font-size:20px}',
  'div{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:14px}',
  'th,td{text-align:left;white-space:nowrap;padding:9px;border-bottom:1px solid #cadbda}',
  'th{background:#ebf6f1}tr:nth-child(even){background:#f5f9f8}tr[data-failed]{background:#ffebe1;color:#822a05}',
  'figure{margin:0;break-inside:avoid}figure+figure{margin-top:22px}figcaption{font-weight:600;margin-bottom:8px}',
  'figure p{display:grid;grid-template-columns:24% minmax(0,1fr) 22%;gap:9px;align-items:center;overflow-wrap:anywhere;line-height:1.4;font-size:14px}',
  'figure span{text-align:right}figure i{position:relative;height:10px;background:#edf4f2;overflow:hidden;border-radius:3px}',
  'figure b{position:absolute;border-top:10px solid #27806b;min-width:2px}figure [data-failed] b{border-color:#c15924}',
  'figure [data-failed]{color:#852d03}figure strong{font-weight:500}figure p[data-pick] strong{font-weight:750}',
  '@media(max-width:440px){figure p{grid-template-columns:31% minmax(0,1fr) 23%}}',
  '@media print{@page{size:landscape}:root,body,section,header{background:white;padding:0}header,header p:first-child{color:black}div{overflow:visible}',
  'th,td{padding:4px;font-size:10pt;white-space:normal}tr{break-inside:avoid}}',
].join('');

function timeline(side, trace, scale) {
  if (trace.window == null) return '';
  const subset = trace.rows.slice(0, 12);
  if (!subset.includes(trace.pick)) subset.push(trace.pick);
  const title = side + ' · ' + elapsed(trace.window) + ' · ' +
    (subset.length < trace.rows.length ? '展示 ' + subset.length + ' / ' + trace.rows.length + ' 项，完整记录见明细' : '全部 ' + subset.length + ' 项');
  const bars = subset.map(row =>
    '<p' + (row.status === 2 ? ' data-failed' : '') + (row === trace.pick ? ' data-pick' : '') +
    '><strong>#' + row.serial + ' ' + row.alias + (row.status === 2 ? ' · 失败' : '') +
    '</strong><i aria-hidden="true"><b style="left:min(' + lane(row.start, scale) +
    ', calc(100% - 2px));width:' + lane(row.duration, scale) + '"></b></i>' +
    '<span>' + elapsed(row.duration) + '</span></p>').join('');
  return '<figure><figcaption>' + title + '</figcaption>' + bars + '</figure>';
}

export function printable(report) {
  const [origin, ...summary] = highlights(report);
  const paragraphs = lines => lines.map(line => '<p>' + line + '</p>').join('');
  const scale = report.b?.window > report.a.window ? report.b.window : report.a.window;
  const charts = report.a.window == null ? '' : '<section><h2>相对时间线</h2>' +
    timeline('A', report.a, scale) + (report.b ? timeline('B', report.b, scale) : '') +
    '<p>刻度从 0 到 ' + elapsed(scale) + '，极短区间用细线标记。耗时与起始偏移见明细。</p></section>';
  const body = sections(report).map(({ title, columns, rows }) =>
    '<section><h2>' + title + '</h2><div><table><thead><tr><th>' + columns.join('</th><th>') +
    '</th></tr></thead><tbody>' + rows.map(row =>
      '<tr' + (row.includes('失败') || row.includes('受阻') ? ' data-failed' : '') + '><td>' +
      row.join('</td><td>') + '</td></tr>').join('') + '</tbody></table></div></section>').join('');
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Agent 运行复盘</title>' +
    '<style>' + style + '</style></head><body><header><p>' + origin + '</p><h1>Agent 运行复盘</h1>' +
    paragraphs(summary) + '</header>' + charts + body + '<section><h2>阅读方法</h2>' +
    paragraphs(method(report)) + '</section><p>' + privacy + '</p></body></html>';
}
