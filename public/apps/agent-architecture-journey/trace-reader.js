import { cases, exportTrace, traceSteps } from './trace-model.js';

export const limits = { bytes: 4 * 1024 * 1024, spans: 5000, traces: 100 };
export class TraceInputError extends Error {}
const fail = message => { throw new TraceInputError(message); };

export function checkTraceFile(file) {
  if (!file.size) fail('文件是空的，请先导出轨迹。');
  if (file.size > limits.bytes) fail('每份文件最多 4 MiB，请按轨迹拆分后再选。');
  const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
  if (!['json', 'jsonl', 'ndjson', 'md'].includes(extension))
    fail('请选择 OTLP JSON、JSONL、NDJSON 或本站的模拟轨迹 Markdown。');
  return extension;
}

// Keep JSON.parse and its reviver bounded, including in ignored attributes.
function preflight(text) {
  let depth = 0;
  let parts = 0;
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '\\') i++;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === '}' || char === ']') depth--;
    else if (char === '{' || char === '[' || char === ',') {
      if (char !== ',') depth++;
      if (depth > 48 || ++parts > 250000) fail('结构过深或字段太多，请精简属性或拆分文件。');
    }
  }
}

function parse(text, line) {
  try {
    return JSON.parse(text, (key, value, context) => {
      if ((key === 'startTimeUnixNano' || key === 'endTimeUnixNano') &&
          typeof value === 'number') return context?.source ?? value;
      return value;
    });
  } catch {
    fail((line ? '第 ' + line + ' 行' : '') + 'JSON 无法解析，请检查格式或将逐行记录保存为 .jsonl。');
  }
}

function timestamp(value) {
  if (typeof value === 'number' && !Number.isSafeInteger(value))
    fail('当前浏览器无法精确读取该时间，请将纳秒时间导出为十进制字符串。');
  if ((typeof value !== 'string' && typeof value !== 'number') ||
      !/^\d{1,20}$/.test(value) || BigInt(value) > 18446744073709551615n)
    fail('每个 Span 需要有效的 startTimeUnixNano 和 endTimeUnixNano。');
  return BigInt(value);
}

function id(value, length) {
  if (typeof value !== 'string' || value.length !== length ||
      !/^[a-f\d]+$/i.test(value) || /^0+$/.test(value))
    fail('检查 traceId（32 位）与 spanId、parentSpanId（16 位）。ID 须为非零十六进制。');
  return value.toLowerCase();
}

function array(value) {
  if (!Array.isArray(value)) fail('请选择包含 resourceSpans → scopeSpans → spans 的 OTLP 轨迹。');
  return value;
}

function attribute(attrs, key) {
  return attrs.find(attr => attr?.key === key)?.value;
}

function count(value) {
  const n = value?.intValue;
  if (typeof n === 'string' && /^\d{1,16}$/.test(n) && Number.isSafeInteger(Number(n))) return Number(n);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

const operations = new Map([
  ['invoke_agent', '智能体'], ['execute_tool', '工具'], ['chat', '模型'],
  ['generate_content', '模型'], ['text_completion', '模型'],
  ['embeddings', '嵌入'], ['retrieval', '检索'],
]);
const kinds = ['操作', '内部', '服务端', '客户端', '生产者', '消费者'];

function name(value) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > 512)
    fail('请将服务名和操作名导出为不超过 512 个字符的文本。');
  return value;
}

function readSpan(span, service, serial) {
  const start = timestamp(span.startTimeUnixNano);
  const end = timestamp(span.endTimeUnixNano);
  if (end < start) fail('存在结束时间早于开始时间的 Span，请检查采集时钟。');
  const attrs = array(span.attributes ?? []);
  const operation = attribute(attrs, 'gen_ai.operation.name')?.stringValue;
  const status = span.status?.code ?? 0;
  if (![0, 1, 2].includes(status)) fail('请使用 OTLP 整数状态码 0、1 或 2。');
  const http = count(attribute(attrs, 'http.response.status_code'));
  return {
    serial, start, end, duration: end - start, status, service, name: name(span.name),
    tag: operations.get(operation) ?? (Number.isInteger(span.kind) ? kinds[span.kind] : null) ?? kinds[0],
    http: http >= 100 && http <= 599 ? http : null,
    exceptions: array(span.events ?? []).filter(event => event?.name === 'exception').length,
    errorType: Boolean(attribute(attrs, 'error.type')?.stringValue),
    input: count(attribute(attrs, 'gen_ai.usage.input_tokens')),
    output: count(attribute(attrs, 'gen_ai.usage.output_tokens')),
    parentId: span.parentSpanId == null || span.parentSpanId === '' ? null : id(span.parentSpanId, 16),
    children: [],
  };
}

function addRequest(request, traces, counts) {
  for (const group of array(request?.resourceSpans)) {
    const service = name(attribute(array(group?.resource?.attributes ?? []), 'service.name')?.stringValue);
    for (const scope of array(group?.scopeSpans)) {
      for (const span of array(scope?.spans)) {
        if (++counts.spans > limits.spans) fail('每份文件最多 5,000 个 Span，请按轨迹拆分。');
        const traceId = id(span?.traceId, 32);
        const spanId = id(span.spanId, 16);
        if (!traces.has(traceId)) traces.set(traceId, new Map());
        if (traces.size > limits.traces) fail('每份文件最多 100 条轨迹，请缩小导出范围。');
        const trace = traces.get(traceId);
        if (trace.has(spanId)) fail('同一轨迹中发现重复的 spanId，请检查导出批次。');
        trace.set(spanId, readSpan(span, service, trace.size + 1));
      }
    }
  }
}

function sorted(a, b) {
  return a.start < b.start ? -1 : a.start > b.start ? 1 : a.serial - b.serial;
}

// Only subtract the union of intervals inside the parent, regardless of overlap.
function uncovered(row) {
  let cursor = row.start;
  let gap = row.duration;
  for (const child of row.children) {
    const start = child.start > cursor ? child.start : cursor;
    const end = child.end < row.end ? child.end : row.end;
    if (end > start) {
      gap -= end - start;
      cursor = end;
    }
  }
  return gap;
}

function flatten(trace, kind) {
  const roots = [];
  let first = null;
  let last = null;
  for (const row of trace.values()) {
    const parent = trace.get(row.parentId);
    row.orphan = !!row.parentId && !parent;
    row.parent = parent?.serial ?? null;
    row.outside = !!parent && (row.start < parent.start || row.end > parent.end);
    if (parent) parent.children.push(row);
    else roots.push(row);
    if (first == null || row.start < first) first = row.start;
    if (last == null || row.end > last) last = row.end;
  }
  const stack = roots.sort(sorted).reverse().map(row => ({ row, depth: 0 }));
  const rows = [];
  while (stack.length) {
    const { row, depth } = stack.pop();
    row.children.sort(sorted);
    for (let i = row.children.length - 1; i >= 0; i--)
      stack.push({ row: row.children[i], depth: depth + 1 });
    row.gap = uncovered(row);
    row.depth = depth;
    row.start -= first;
    delete row.children;
    delete row.parentId;
    delete row.end;
    rows.push(row);
  }
  if (rows.length !== trace.size) fail('父子关系形成闭环，请修正 parentSpanId 再试。');
  return { kind, window: last - first, rows };
}

function readLesson(text) {
  const body = text.replace(/\r\n/g, '\n');
  for (const scenario of Object.keys(cases)) {
    for (const fault of [false, true]) {
      const steps = traceSteps(scenario, fault);
      for (let traceIndex = 0; traceIndex < steps.length; traceIndex++) {
        const prefix = exportTrace({ scenario, traceIndex, notes: {} }, [], fault);
        if (!body.startsWith(prefix)) continue;
        const tail = body.slice(prefix.length);
        if (tail && !/^\n## [^\n]+ · 笔记\n/.test(tail)) continue;
        const rows = steps.map((step, i) => ({
          serial: i + 1, parent: null, depth: 0, tag: step.label,
          name: step.title, service: scenario,
          status: fault && i === steps.length - 1 ? 2 : 1,
          start: null, duration: null, gap: null, exceptions: 0, http: null,
          errorType: false, orphan: false, outside: false, input: null, output: null,
        }));
        return [{ kind: 'lesson', window: null, rows }];
      }
    }
  }
  fail('请使用本实验室下载的原始模拟轨迹 Markdown。复盘报告本身不能导入。');
}

export function readTraceText(text, extension = 'json', kind = 'file') {
  if (!text.trim()) fail('文件没有可读内容，请检查导出结果。');
  if (extension === 'md') return readLesson(text);
  preflight(text);
  const traces = new Map();
  const counts = { spans: 0 };
  if (extension === 'json') addRequest(parse(text), traces, counts);
  else {
    // Iterate rather than split, so a file of blank lines never allocates millions of slots.
    let line = 0;
    for (const match of text.matchAll(/[^\n]*\n|[^\n]+$/g)) {
      line++;
      if (match[0].trim()) addRequest(parse(match[0], line), traces, counts);
    }
  }
  if (!traces.size) fail('未找到 Span，请导出非空的 OTLP 轨迹。');
  return Array.from(traces.values(), trace => flatten(trace, kind));
}
