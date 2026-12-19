import type {Event} from './domain';

export type Clip = {key: string; title: string; summary?: string; sources: string[]};

export type DigestRow = {id:string; date:string; content:string; event_ids:string};

export function digestInfo(row:DigestRow) {
  const heading = row.content.match(/^#\s+(.+)$/m)?.[1].trim();
  let count: number | null = null;
  try {
    const ids:unknown = JSON.parse(row.event_ids);
    if (Array.isArray(ids) && ids.every(item=>typeof item==='string')) count=ids.length;
  } catch {
    // Older damaged rows are still editable. Identify the missing source count.
  }
  return {...row,title:heading || row.date+' 简报',count};
}

function webSource(value:string) {
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
}

export function readClips(input: string): Clip[] {
  const lines = input.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
  return [...new Set(lines)].map(key => {
    const sources = new Set<string>();
    const line = key.replace(/^[-*•]\s+/, '').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/giu, '$1 $2');
    const clean = line.replace(/https?:\/\/[^\s，。；！、｜<>"]+/giu, value => {
      if (!URL.canParse(value)) return value;
      if (!webSource(value)) return '（已移除含登录信息的链接）';
      sources.add(value);
      return '';
    }).trim();
    const [headline,...rest]=clean.split(/\s*｜\s*|\s+\|\s+/u);
    const urls=[...sources];
    const title=headline || (urls.length ? new URL(urls[0]).hostname : clean || key);
    return {key,title,summary:rest.join('｜'),sources:urls};
  });
}

export function clipEvent(event: Event): Clip {
  return {
    key: event.id, title: event.displayTitle, summary: event.summary,
    sources: [...new Set(event.items.map(item => item.canonical_url).filter(webSource))],
  };
}

export function pressMarkdown(title: string, selected: Clip[], demo = false) {
  if (!selected.length) return '';
  const articles = selected.map((clip,i) => [
    '## ' + (i + 1) + '. ' + clip.title,
    clip.summary,
    ...clip.sources.map(url => '来源 ' + url),
  ].filter(Boolean).join('\n\n'));
  return ['# ' + (title.trim() || '知流选读'), ...(demo ? ['示例素材'] : []), ...articles].join('\n\n') + '\n';
}
