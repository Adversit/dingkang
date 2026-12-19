type CalendarFileEntry = {date: string; title: string};

function text(value: string) {
  return value.replace(/[\r\n]+/g, '\n').replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');
}

// Fold at UTF-8 character boundaries. A continuation starts with one ASCII space.
function fold(value: string) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let line = '';
  for (const character of value) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      line += '\r\n ';
      bytes = 1;
    }
    line += character;
    bytes += size;
  }
  return line;
}

/** Our calendar stores days. A clock phrase remains in the title, never a guessed alarm. */
export function calendarFile(items: readonly CalendarFileEntry[], localId: string, now = new Date()) {
  const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dingkang//Daybook//ZH'];
  for (const [index, item] of items.entries()) {
    lines.push('BEGIN:VEVENT', 'UID:' + localId + '-' + index, 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + item.date.replaceAll('-', ''), 'SUMMARY:' + text(item.title), 'END:VEVENT');
  }
  lines.push('END:VCALENDAR', '');
  return lines.map(fold).join('\r\n');
}
