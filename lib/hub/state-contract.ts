/** Browser import preview and server writes must enforce the same serialized limits. */
export const MAX_STATE_BYTES = 2 * 1024 * 1024;
const MAX_VALUE_BYTES = 512 * 1024;
const MAX_KEYS = 200;
const encoder = new TextEncoder();

export type HubState = { values: Record<string, string>; revision: number; updatedAt: string | null };

export class HubError extends Error {
  readonly status: number;
  readonly details: Record<string, unknown>;

  constructor(message: string, status = 400, details: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function validateStateValues(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HubError('values 必须是字符串键值对象。');
  const entries = Object.entries(input);
  if (entries.length > MAX_KEYS) throw new HubError(`最多保存 ${MAX_KEYS} 个存档键。`, 413);
  for (const [key, value] of entries) {
    if (!key || key.length > 200 || ['__proto__', 'constructor', 'prototype'].includes(key)) throw new HubError('存档键名称无效。');
    if (typeof value !== 'string') throw new HubError('存档值必须是字符串。');
    if (encoder.encode(value).byteLength > MAX_VALUE_BYTES) throw new HubError('单条存档超过 512 KiB。', 413);
  }
  const values = Object.fromEntries(entries) as Record<string, string>;
  const serialized = JSON.stringify(values);
  if (encoder.encode(serialized).byteLength > MAX_STATE_BYTES) throw new HubError('模块存档超过 2 MiB。', 413);
  return { values, serialized };
}
