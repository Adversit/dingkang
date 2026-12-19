import assert from 'node:assert/strict';
import test from 'node:test';
import {
  readTraceText, TraceInputError, checkTraceFile, limits,
} from '../public/apps/agent-architecture-journey/trace-reader.js';
import { examples } from '../public/apps/agent-architecture-journey/trace-example.js';
import {
  makeReport, markdown, printable, elapsed, compareText, evidence, method,
} from '../public/apps/agent-architecture-journey/trace-report.js';
import { cases, exportTrace } from '../public/apps/agent-architecture-journey/trace-model.js';
import { MODULES } from '../public/apps/agent-architecture-journey/lessons.js';

const base = 1730027100100080823n;
const traceId = '00AcE55752d45765905eB4c718FA6160';
const spanId = id => id.toString(16).padStart(16, '0');
const attribute = (key, value) => ({ key, value: typeof value === 'string' ? { stringValue: value } : { intValue: value } });
function span(n, start = 0, end = 50, extra = {}) {
  return { name: 'op' + n, traceId, spanId: spanId(n),
    startTimeUnixNano: String(base + BigInt(start)), endTimeUnixNano: String(base + BigInt(end)), ...extra };
}
const resource = (spans, service = 'local') => ({
  resource: { attributes: [attribute('service.name', service)] }, scopeSpans: [{ spans }],
});
const request = (...groups) => JSON.stringify({ resourceSpans: groups });
const read = spans => readTraceText(request(resource(spans)))[0];

test('OTLP hierarchy merges services, scopes and JSONL lines within trace ids, preserving order and nanoseconds', () => {
  const a = resource([span(11, 3, 9, { parentSpanId: spanId(10).toUpperCase() })], 'cache');
  a.scopeSpans.push({ spans: [span(11, 0, 0, { traceId: 'f'.repeat(32) })] });
  const b = resource([span(10, 2, 12, { traceId: traceId.toLowerCase(), parentSpanId: '' })], 'ops');
  const c = resource([span(12, 2, 4, { parentSpanId: spanId(10) })]);
  const batch = readTraceText(request(a, b) + '\r\n \n' + request(c), 'jsonl');
  assert.equal(batch.length, 2);
  assert.deepEqual(readTraceText(request(a, b, c)), batch);
  assert.deepEqual(readTraceText(request(a, b) + '\n' + request(c), 'ndjson'), batch);
  assert.equal(batch[0].window, 10n);
  assert.equal(batch[1].window, 0n);
  assert.deepEqual(batch[0].rows.map(r => [r.serial, r.parent, r.start, r.duration, r.gap, r.depth, r.service]), [
    [2, null, 0n, 10n, 3n, 0, 'ops'], [3, 2, 0n, 2n, 2n, 1, 'local'], [1, 2, 1n, 6n, 6n, 1, 'cache'],
  ]);
  assert.equal('traceId' in batch[0].rows[0], false);
  assert.equal('spanId' in batch[0].rows[0], false);
});

test('integer UnixNano literals retain precision above 2^53 and distinguish one nanosecond', () => {
  const numeric = request(resource([span(1, 0, 1)])).replace(/"(\d{19})"/g, '$1');
  assert.equal(readTraceText(numeric)[0].rows[0].duration, 1n);
  assert.equal(read([span(1, 0, 0, { startTimeUnixNano: 0, endTimeUnixNano: '18446744073709551615' })]).window, 18446744073709551615n);
  assert.equal(elapsed(1n), '1 ns');
  assert.equal(elapsed(1373n), '1.373 μs');
  assert.equal(elapsed(-4700000n, true), '−4.7 ms');
  assert.equal(elapsed(0n, true), '0 ns');
  assert.equal(elapsed(null), '无计时');
});

test('overlap, nested operations and child clock skew cannot double subtract a parent', () => {
  const child = { parentSpanId: spanId(1) };
  const trace = read([
    span(1, 10, 100), span(2, 4, 37, child), span(3, 20, 50, child), span(4, 80, 103, child),
    span(5, 30, 38, { parentSpanId: spanId(3) }), span(6, 105, 110, child),
    span(7, 12, 18, { parentSpanId: spanId(900) }),
  ]);
  assert.equal(trace.window, 106n);
  assert.equal(trace.rows[0].gap, 30n);
  assert.equal(trace.rows.find(r => r.serial === 3).gap, 22n);
  assert.equal(trace.rows.find(r => r.serial === 7).orphan, true);
  const report = makeReport(trace);
  assert.equal(report.a.missing, 1);
  assert.equal(report.a.outside, 3);
  assert.match(markdown(report), /超出父区间/);
  assert.match(markdown(report), /缺父项/);
});

test('status, clues, HTTP and token usage have separate semantics', () => {
  const trace = read([
    span(1, 0, 95, { status: { code: 2 }, attributes: [attribute('gen_ai.operation.name', 'invoke_agent')] }),
    span(2, 2, 12, { status: { code: 1 }, events: [{ name: 'exception' }, { name: 'exception' }] }),
    span(3, 10, 40, {
      status: { code: 2 }, parentSpanId: spanId(1),
      attributes: [attribute('gen_ai.operation.name', 'execute_tool'), attribute('http.response.status_code', 503)],
    }),
    span(4, 20, 80, { attributes: [attribute('gen_ai.operation.name', 'chat'),
      { key: 'gen_ai.usage.input_tokens', value: { intValue: '123' } }, attribute('gen_ai.usage.output_tokens', 0)] }),
    span(5, 40, 92, { kind: 3, attributes: [attribute('error.type', 'private-value')] }),
  ]);
  const { a } = makeReport(trace);
  assert.equal(a.failed, 2);
  assert.equal(a.hints, 3);
  assert.equal(a.pick.serial, 3);
  assert.match(a.pick.alias, /工具/);
  assert.deepEqual(evidence(a.pick), ['HTTP 503']);
  assert.deepEqual(evidence(a.rows.find(r => r.serial === 2)), ['异常事件 × 2']);
  const model = a.rows.find(r => r.serial === 4);
  assert.equal(model.input, 123);
  assert.equal(model.output, 0);
  assert.equal(model.status, 0);
  const onlyClue = makeReport(read([span(1, 2, 9, { attributes: [attribute('http.response.status_code', 404)] })])).a;
  assert.equal(onlyClue.failed, 0);
  assert.match(onlyClue.reason, /线索/);
  const noClue = makeReport(read([span(1, 0, 3), span(2, 4, 9)])).a;
  assert.equal(noClue.pick.serial, 2);
  assert.match(noClue.reason, /未覆盖/);
});

test('comparison matches by exact operation and service, summarizes repeats and keeps one-sided evidence', () => {
  const a = read([span(1, 0, 10), span(2, 12, 33, { name: 'op1', status: { code: 2 } }), span(3, 2, 20, { name: '' })]);
  const b = readTraceText(request(
    resource([span(1, 0, 8), span(2, 0, 5, { name: '' })]),
    resource([span(3, 7, 18, { name: 'op1' })], 'other'),
  ))[0];
  const report = makeReport(a, b);
  assert.equal(report.delta, -15n);
  const [match, ...others] = report.comparison;
  assert.equal(match.a.count, 2);
  assert.equal(match.a.failed, 1);
  assert.equal(match.a.pick.serial, 2);
  assert.equal(match.a.mean, 16n);
  assert.equal(match.b.mean, 8n);
  assert.equal(compareText(match), '−8 ns');
  assert.deepEqual(others.map(compareText).sort(), ['仅 A', '仅 B', '仅 B']);
  assert.equal(makeReport(a).comparison.length, 0);
  assert.throws(() => makeReport(a, examples()[0]), /来源/);
});

test('the two synthetic example runs use the regular reader and stay visibly marked in both outputs', () => {
  const report = makeReport(...examples());
  assert.equal(report.kind, 'sample');
  assert.equal(report.delta, -580000000n);
  assert.equal(report.a.failed, 2);
  assert.equal(report.b.failed, 0);
  assert.equal(report.a.pick.http, 503);
  assert.equal(report.a.pick.duration, 606000000n);
  for (const output of [printable(report), markdown(report)]) {
    assert.match(output, /合成示例/);
    assert.match(output, /−580 ms/);
    assert.match(output, /HTTP 503/);
    assert.match(output, /根因/);
  }
});

test('all 30 supported lesson exports retain simulation, discard notes and never invent timing', () => {
  const notes = { [MODULES[0].id]: 'PRIVATE_NOTE\n## 假标题\n' + '<script>fail()</script>' };
  for (const scenario of Object.keys(cases)) for (const fault of [true, false]) {
    for (let traceIndex = 0; traceIndex < 5; traceIndex++) {
      const text = exportTrace({ scenario, traceIndex, notes }, MODULES, fault).replaceAll('\n', '\r\n');
      assert.match(text, /PRIVATE_NOTE/);
      const [trace] = readTraceText(text, 'md');
      assert.equal(trace.kind, 'lesson');
      assert.equal(trace.rows.length, 5);
      assert.equal(trace.window, null);
      const report = makeReport(trace, trace);
      assert.equal(report.delta, null);
      assert.equal(report.a.failed, Number(fault));
      assert.match(markdown(report), /模拟步骤，无计时/);
      assert.doesNotMatch(markdown(report), / ms|PRIVATE_NOTE/);
      assert.doesNotMatch(printable(report), /PRIVATE_NOTE|<script|<figure/);
      assert.match(method(report)[0], /未收录笔记/);
    }
  }
  assert.throws(() => readTraceText('# 模拟轨迹\n伪造', 'md'), TraceInputError);
  assert.throws(() => readTraceText(exportTrace({ scenario: 'bugfix', traceIndex: 1 }, [], false) + 'trailer', 'md'), TraceInputError);
});

test('allowlisted output excludes IDs, attributes, event payloads, names, timestamps and URLs', () => {
  const marker = 'PRIVATE_X';
  const attack = '<img onerror="alert(1)" src="https://example.invalid/' + marker + '">';
  const input = request(resource([span(10, 0, 5000, {
    name: attack, kind: 3, events: [{ name: 'exception', attributes: [attribute('exception.stacktrace', attack)] }],
    status: { code: 2, message: attack }, attributes: [attribute('error.type', attack),
      attribute('gen_ai.operation.name', attack), attribute('url.full', attack), attribute('gen_ai.input.messages', attack)],
    links: [{ spanId: spanId(91), traceId, attributes: [attribute('leak', attack)] }],
  })], marker)).replace('{"resource"', '{"__proto__":{"unsafe":"PRIVATE_X"},"resource"');
  const [trace] = readTraceText(input);
  assert.equal(trace.rows[0].name, attack);
  assert.equal(trace.rows[0].service, marker);
  assert.equal({}.unsafe, undefined);
  const report = makeReport(trace, trace);
  for (const out of [printable(report), markdown(report), JSON.stringify(report, (_, n) => typeof n === 'bigint' ? String(n) : n)]) {
    assert.ok(!out.includes(marker));
    assert.doesNotMatch(out, /example\.invalid|<script|<img|onerror|https:|alert\(/i);
    assert.ok(!out.toLowerCase().includes(traceId.toLowerCase()));
    assert.ok(!out.includes(spanId(10)));
    assert.ok(!out.includes(String(base)));
    assert.match(out, /客户端/);
  }
  assert.match(printable(report), /default-src 'none'/);
});

test('broken inputs fail without echoing raw data and do not allow cycles or duplicate ids', () => {
  const secret = 'DO-NOT-ECHO';
  for (const invalid of [
    '', ' ', '[]', 'null', '{}', '{"resourceSpans":[]}', 'bad ' + secret,
    request(resource([span(1), span(1)])),
    request(resource([span(2, 3, 2)])),
    request(resource([span(1, 0, 1, { parentSpanId: spanId(1) })])),
    request(resource([span(3), span(1, 0, 5, { parentSpanId: spanId(2) }), span(2, 0, 5, { parentSpanId: spanId(1) })])),
    ...[{ startTimeUnixNano: '1.7' }, { endTimeUnixNano: '18446744073709551616' }, { traceId: '0'.repeat(32) },
      { spanId: '0'.repeat(16) }, { traceId: 'X'.repeat(32) }, { parentSpanId: secret }, { status: { code: 'ERROR' } },
      { name: secret.repeat(60) }, { events: {} }, { spanId: 123 }].map(extra => request(resource([span(1, 0, 1, extra)]))),
    '['.repeat(1300) + ']'.repeat(1300), '[' + '0,'.repeat(250001) + '0]',
  ]) {
    assert.throws(() => readTraceText(invalid), error => error instanceof TraceInputError && !error.message.includes(secret));
  }
  assert.throws(() => readTraceText(request(resource([span(1)])) + '\n{"' + secret, 'jsonl'), /第 2 行/);
  const quoted = '\\"' + '{'.repeat(5000) + ']]]}';
  assert.equal(read([span(1, 1, 7, { ignored: quoted })]).window, 6n);
});

test('file and trace bounds include exact maxima and an iterative 5,000 level call tree', () => {
  assert.equal(checkTraceFile({ size: limits.bytes, name: 'T.JSONL' }), 'jsonl');
  for (const file of [{ size: 1, name: 'bad.js' }, { size: limits.bytes + 1, name: 'f.json' }, { size: 0, name: 'f.md' }])
    assert.throws(() => checkTraceFile(file), TraceInputError);
  const chain = Array.from({ length: limits.spans }, (_, i) => span(i + 1, 0, 2, i ? { parentSpanId: spanId(i) } : {}));
  const trace = read(chain);
  assert.equal(trace.rows.at(-1).depth, 4999);
  assert.equal(trace.rows[0].gap, 0n);
  assert.throws(() => read([...chain, span(5001)]), /5,000/);
  const traces = Array.from({ length: 100 }, (_, i) => span(1, 0, 1, { traceId: (i + 1).toString(16).padStart(32, '0') }));
  assert.equal(readTraceText(request(resource(traces))).length, 100);
  assert.throws(() => read([...traces, span(1)]), /100/);
});

test('same-name drilldown favors failure over clues and latency, printable preview includes an out-of-window pick', () => {
  const series = Array.from({ length: 18 }, (_, i) => span(i + 1, 0, 100 - i, {
    name: 'batch', status: { code: i === 17 ? 2 : 0 }, events: i === 12 ? [{ name: 'exception' }] : [],
  }));
  const a = read(series);
  const b = read(series.slice(0, 16));
  const report = makeReport(a, b);
  assert.equal(report.comparison[0].a.pick.serial, 18);
  assert.equal(report.comparison[0].b.pick.serial, 13);
  const html = printable(report);
  assert.equal((html.match(/<figure>/g) ?? []).length, 2);
  assert.match(html, /展示 13 \/ 18 项/);
  assert.match(html, /data-failed data-pick><strong>#18/);
  const zero = printable(makeReport(read([span(1, 3, 3)])));
  assert.doesNotMatch(zero, /Infinity|NaN/);
  assert.match(zero, /0 ns/);
});
