export const designs = [
  { id: 'pine', label: '松鹤' },
  { id: 'bloom', label: '花蝶' },
  { id: 'orbit', label: '星航' },
] as const;

export const fields = {
  title: { label: '活动名称', limit: 12 },
  when: { label: '时间', limit: 16 },
  venue: { label: '地点', limit: 24 },
  guest: { label: '称呼', limit: 12 },
  note: { label: '寄语', limit: 48 },
  host: { label: '署名', limit: 12 },
};
export type Field = keyof typeof fields;
export type Invitation = Record<Field, string> & { design: typeof designs[number]['id'] };
export type Side = 'front' | 'back';
export const sides = {
  front: ['title', 'when', 'venue'],
  back: ['guest', 'note', 'host'],
} as const;

export function sampleCard(now = new Date()): Invitation {
  // The third Saturday in the coming month, even for viewers outside China.
  const local = new Date(now.getTime() + 8 * 3600_000);
  const first = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1));
  first.setUTCDate(21 - first.getUTCDay());
  return {
    design: 'pine', title: '山海诗会', when: first.toISOString().slice(0, 10) + 'T19:30',
    venue: '见山书局 · 二楼露台', guest: '致远方的朋友',
    note: '带一首你喜欢的诗来吧。若是想听，也欢迎你空着手来。', host: '山海读书会',
  };
}

const chars = new Intl.Segmenter('zh-CN');
export const lengthOf = (text: string) => Array.from(chars.segment(text)).length;
const singleLine = (text: string) => text.replace(/[\r\n\t ]+/g, ' ').replace(/[\u200b\ufeff]/g, '').trim();

export function cleanCard(card: Invitation): Invitation {
  return {
    design: card.design, title: singleLine(card.title), when: card.when, venue: singleLine(card.venue),
    guest: singleLine(card.guest), host: singleLine(card.host),
    note: card.note.split(/\r\n?|\n/).map(singleLine).join('\n').trim(),
  };
}

function validTime(when: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) return false;
  const date = new Date(when + ':00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 16) === when;
}

export function editIssue(input: Invitation) {
  const card = cleanCard(input);
  for (const field of Object.keys(fields) as Field[]) {
    const { label, limit } = fields[field];
    if (field === 'when') {
      if (!validTime(card.when)) return { field, message: '请选好活动日期和时间。' };
    } else {
      if (!card[field] && field !== 'guest' && field !== 'host') return { field, message: '请填写' + label + '。' };
      if (lengthOf(card[field]) > limit) return { field, message: label + '请控制在 ' + limit + ' 字内。' };
      if (field === 'note') {
        const lines = card.note.split('\n').reduce((count,line) => count + Math.max(1, Math.ceil(lengthOf(line)/13)),0);
        if (lines > 4) return { field, message:'寄语已排满四行，请减少换行或缩短文字。' };
      }
    }
  }
}

/** Show the part that fits while the field remains editable. Export waits for correction. */
export function previewCard(input: Invitation) {
  const card = cleanCard(input);
  for (const field of Object.keys(fields) as Field[]) {
    if (field === 'when') {
      if (!validTime(card.when)) card.when = '';
      continue;
    }
    const { limit } = fields[field];
    const glyphs = Array.from(chars.segment(card[field]), item => item.segment);
    if (glyphs.length > limit) card[field] = glyphs.slice(0,limit - 1).join('') + '…';
  }
  return card;
}

export function eventForCalendar(card: Invitation) {
  const [date, start] = card.when.split('T');
  return { date, title: card.title + ' · ' + card.venue, slot: { start, end: '' } };
}

export const assets = ['player.html', 'engraving.js', 'surface.js'] as const;
const dataSlot = '<script type="application/json" id="invitation"></script>';

export function buildTemplate([html, art, surface]: string[]) {
  if (!html.includes(dataSlot) || !html.includes('/*engraving*/') || !html.includes('/*surface*/') ||
      !art.includes('function engraving(') || !surface.includes('function surface(')) {
    throw Error('请柬模板不完整，请重试。');
  }
  // Use callbacks so that literal "$&", "$'" and related sequences survive.
  return html.replace('/*engraving*/', () => art).replace('/*surface*/', () => surface);
}

export type Delivery = { card: Invitation; calendar: string };

export function invitationDocument(template: string, delivery?: Delivery) {
  if (!template.includes(dataSlot)) throw Error('请柬模板不完整，请重试。');
  if (delivery) {
    const issue = editIssue(delivery.card);
    if (issue) throw Error(issue.message);
  }
  const data = JSON.stringify(delivery ?? null)
    .replaceAll('&', '\\u0026').replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
  return template.replace(dataSlot, () => dataSlot.replace('</script>', () => data + '</script>'));
}

export function invitationFile(template: string, delivery: Delivery) {
  return new Blob([invitationDocument(template,delivery)],{type:'text/html;charset=utf-8'});
}

export function guestList(text: string, max: number) {
  const guests: string[] = [];
  for (const [index, raw] of text.split(/\r\n?|\n/).entries()) {
    const guest = singleLine(raw);
    if (!guest) continue;
    const row = '第 ' + (index + 1) + ' 行';
    if (raw.includes('\t')) return { guests, error:row + '有多列。请只粘贴称呼这一列。' };
    if (lengthOf(guest) > fields.guest.limit) return { guests, error:row + '超过 ' + fields.guest.limit + ' 字，请缩短称呼。' };
    if (guests.length === max) return { guests, error:'一次最多 ' + max + ' 份，请分批制作。' };
    guests.push(guest);
  }
  return { guests, error:guests.length ? '' : '请填写至少一个称呼。' };
}

/** Archive names are flattened and deduplicated by WorkspaceFilesArchive.packFiles. */
export function addressedCards(template: string, {card,calendar}: Delivery, guests: readonly string[]) {
  return guests.map((guest,index) => {
    const blob = invitationFile(template, {card:{...card,guest}, calendar});
    const name = String(index + 1).padStart(2,'0') + '-' + guest + '.html';
    return { name, size:blob.size, blob };
  });
}
