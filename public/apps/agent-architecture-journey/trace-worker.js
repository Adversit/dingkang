import { checkTraceFile, readTraceText, TraceInputError } from './trace-reader.js';

self.onmessage = async ({ data: files }) => {
  const results = [];
  for (const file of files) {
    try {
      const extension = checkTraceFile(file);
      const bytes = await file.arrayBuffer();
      let text;
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        throw new TraceInputError('请将文件导出为 UTF-8 文本。');
      }
      results.push(readTraceText(text, extension));
    } catch (error) {
      const message = error instanceof TraceInputError ? error.message : '读取失败，请重新选择本机文件。';
      self.postMessage({ error: '文件 ' + (results.length + 1) + ' · ' + message });
      return;
    }
  }
  self.postMessage({ results });
};
