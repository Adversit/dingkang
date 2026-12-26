import type {CalendarTime} from './calendar-review';

type CalendarFileEntry = {date:string; title:string; slot?:CalendarTime};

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

function instant(date:string,time:string,nextDay=false) {
  const start=Date.parse(date+'T'+time+':00+08:00');
  return new Date(start+(nextDay?86400000:0)).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
}

/** Local calendar days stay all-day. Explicit Beijing times travel as UTC instants. */
export function calendarFile(items: readonly CalendarFileEntry[], localId: string, now = new Date()) {
  const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dingkang//Daybook//ZH'];
  for (const [index, item] of items.entries()) {
    lines.push('BEGIN:VEVENT', 'UID:' + text(localId) + '-' + index, 'DTSTAMP:' + stamp);
    if (item.slot) {
      lines.push('DTSTART:'+instant(item.date,item.slot.start));
      if (item.slot.end) lines.push('DTEND:'+instant(item.date,item.slot.end,item.slot.nextDay));
    } else lines.push('DTSTART;VALUE=DATE:' + item.date.replaceAll('-', ''));
    lines.push('SUMMARY:' + text(item.title), 'END:VEVENT');
  }
  lines.push('END:VCALENDAR', '');
  return lines.map(fold).join('\r\n');
}
