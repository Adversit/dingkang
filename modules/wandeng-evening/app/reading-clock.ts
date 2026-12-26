export type Duration = 5 | 15 | 25;
export type Reading = {minutes: Duration; left: number} & (
  | {phase: 'ready' | 'paused'}
  | {phase: 'running'; until: number}
  | {phase: 'finished'; end: number}
);

export function newReading(minutes: Duration): Reading {
  return {phase: 'ready', minutes, left: minutes * 60000};
}

export function advance(clock: Reading, action: 'toggle' | 'refresh', now: number): Reading {
  const {minutes, left} = clock;
  if (clock.phase === 'running') {
    const remaining = Math.min(left, clock.until - now);
    if (remaining <= 0) return {phase:'finished', minutes, left:0, end:clock.until};
    if (action === 'toggle') return {phase:'paused', minutes, left:remaining};
    return {...clock, left:remaining};
  }
  if (action === 'refresh' || clock.phase === 'finished') return clock;
  return {phase:'running', minutes, left, until:now + left};
}

export function showTime(left: number) {
  const seconds = Math.ceil(left / 1000);
  return [Math.floor(seconds/60), seconds%60].map(n => String(n).padStart(2,'0')).join(':');
}

// A long line may wrap. An overfull bookmark is returned to its author, never clipped.
export function wrapExcerpt(text: string, width: number, measure: (line: string) => number) {
  if (!text.trim()) return [];
  const lines: string[] = [];
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-CN') : null;
  for (const part of text.trim().split(/\r?\n/)) {
    if (measure(part) <= width) {
      lines.push(part);
    } else {
      if (!segmenter) return null;
      let line = '';
      for (const {segment} of Array.from(segmenter.segment(part))) {
        if (measure(line + segment) > width) {
          if (!line || lines.length >= 3 || measure(segment) > width) return null;
          lines.push(line);
          line = '';
        }
        line += segment;
      }
      lines.push(line);
    }
    if (lines.length > 4) return null;
  }
  return lines;
}
