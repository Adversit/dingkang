type Intent = {date:string; title:string} | {problem:string};
const relative = ['今天', '明天', '后天', '大后天'];
const dateToken = /今天|明天|大?后天|(?:本|这|下)?(?:周|星期)[一二三四五六日天]|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}-\d{1,2}-\d{1,2}/;
const ask = {problem:'请写一个明确的日期，或手动选择日期。'};

function calendarDay(token:string, today:string) {
  const base = new Date(today+'T00:00:00Z');
  const day = relative.indexOf(token);
  if(day>=0) {
    base.setUTCDate(base.getUTCDate()+day);
  } else if (/周|星期/.test(token)) {
    const weekday = '一二三四五六日天'.indexOf(token.slice(-1));
    const delta = Math.min(6,weekday) - (base.getUTCDay()+6)%7;
    const next = token.startsWith('下') || (delta<0 && !/^[本这]/.test(token));
    base.setUTCDate(base.getUTCDate()+delta+(next?7:0));
  } else {
    const parts = token.match(/\d+/g)!.map(Number);
    const [month, date] = parts.slice(-2);
    const year = parts.length===3 ? parts[0] : base.getUTCFullYear();
    base.setUTCFullYear(year,month-1,date);
    if(parts.length===2 && base.toISOString().slice(0,10)<today)base.setUTCFullYear(year+1);
    if(base.getUTCDate()!==date || base.getUTCMonth()!==month-1 || base.getUTCFullYear()<1000)return null;
  }
  return base.toISOString().slice(0,10);
}

/** Parse a leading date locally. A clock time remains visible in the title of the day-based calendar. */
export function parseCalendarIntent(raw:string, today:string):Intent|null {
  const source = raw.trim().replace(/^(?:请)?(?:帮我|给我)?(?:安排一下|安排|记下|添加|提醒我)\s*/,'');
  const match = source.match(dateToken);
  if(!match || match.index!==0) {
    return /^(?:下下?周|本周|周末|下个月|下星期|(?:\d{4}年)?\d{1,2}月|\d{4}-\d)/.test(source) ? ask : null;
  }
  const date = calendarDay(match[0],today);
  const title = source.slice(match[0].length).replace(/^[\s，,、：:]+/,'');
  if(!date || dateToken.test(title))return ask;
  if(!title || /^(?:凌晨|早上|上午|中午|下午|晚上)?\s*(?:[一二三四五六七八九十两零\d]+点(?:半|[一二三四五六七八九十零\d]+分?)?|\d{1,2}[:：]\d{1,2})$/.test(title)){
    return {problem:'请补充要做的事。'};
  }
  const clock = title.match(/^(?:凌晨|早上|上午|中午|下午|晚上)?\s*(\d{1,2})[:：](\d{1,2})/);
  if(clock && (+clock[1]>23 || +clock[2]>59))return {problem:'请检查时刻。'};
  return {date,title};
}
