export const lineNames = ['想记住', '想放下', '留给明天'] as const;
export type Lines = [string, string, string];

const questions = new Map<string, Lines>([
  ['很不错', ['哪一刻让你笑了？', '还有什么可以先放一放？', '明天想把快乐分享给谁？']],
  ['还平静', ['今天留意到了什么？', '哪件小事可以翻篇了？', '想再做一遍什么？']],
  ['有点累', ['什么让你轻松了一点？', '哪件事可以不赶了？', '想给自己留点什么时间？']],
  ['不太好', ['哪一刻有人陪着你？', '有没有一句话想说出来？', '希望明天得到什么？']],
  ['说不清', ['眼前的一个画面？', '哪件事可以以后再想？', '想从哪件小事开始？']],
]);

export function questionsFor(mood: string): Lines {
  return questions.get(mood) ?? ['今天的一个小瞬间？', '什么可以先放一放？', '明天想做的一件小事？'];
}

// Keep the free-writing prefix intact. Prompts and unanswered lines stay out of every export.
export function assemble(prefix: string, lines: Lines) {
  const notes = lines.flatMap((text, i) => text.trim() ? [lineNames[i] + '：' + text] : []);
  if (!notes.length) return prefix;
  return (prefix ? prefix + '\n\n' : '') + notes.join('\n');
}

export function secondsLeft(milliseconds: number) {
  return Math.max(0, Math.ceil(milliseconds / 1000));
}
