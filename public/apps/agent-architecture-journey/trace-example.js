import { readTraceText } from './trace-reader.js';

// Synthetic data follows the same import path as a local OTLP request.
function example(retry) {
  const traceId = (retry ? 'b' : 'a').repeat(32);
  const stamp = ms => String(1714580000000000000n + BigInt(ms) * 1000000n);
  const id = n => n.toString(16).padStart(16, '0');
  function span(n, parent, name, op, start, end, { failed, tokens, http } = {}) {
    const attributes = [{ key: 'gen_ai.operation.name', value: { stringValue: op } }];
    if (tokens) {
      attributes.push({ key: 'gen_ai.usage.input_tokens', value: { intValue: tokens[0] } },
        { key: 'gen_ai.usage.output_tokens', value: { intValue: tokens[1] } });
    }
    if (http) attributes.push({ key: 'http.response.status_code', value: { intValue: http } });
    if (failed && http) attributes.push({ key: 'error.type', value: { stringValue: '503' } });
    return {
      traceId, spanId: id(n), parentSpanId: parent ? id(parent) : '', name, attributes,
      startTimeUnixNano: stamp(start), endTimeUnixNano: stamp(end),
      status: { code: failed ? 2 : 1 }, events: failed && http ? [{ name: 'exception' }] : [],
    };
  }
  const spans = [
    span(1, 0, '售后问答评测', 'invoke_agent', 0, retry ? 1230 : 1810, { failed: !retry }),
    span(2, 1, '查询退换规则', 'retrieval', 32, 404),
    span(3, 2, '读取手册', 'execute_tool', 83, 260),
    span(4, 2, '核对版本', 'execute_tool', 127, 331),
    span(5, 1, '拟答', 'chat', 416, retry ? 736 : 866, { tokens: [1248, 92] }),
    span(6, 1, '核查库存', 'execute_tool', retry ? 760 : 884, retry ? 991 : 1490,
      { failed: !retry, http: retry ? 200 : 503 }),
    span(7, 1, '校验回答', 'chat', retry ? 996 : 1500, retry ? 1212 : 1784, { tokens: [513, 45] }),
  ];
  return readTraceText(JSON.stringify({ resourceSpans: [{ scopeSpans: [{ spans }] }] }), 'json', 'sample')[0];
}

export function examples() {
  return [example(false), example(true)];
}
