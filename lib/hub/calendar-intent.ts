type Intent = {date:string; title:string} | {problem:string};
type DayTitle = {date:string; title:string};

const relative = ['今天', '明天', '后天', '大后天'];
const dateToken = /今天|明天|大?后天|(?:本|这|下)?(?:周|星期)[一二三四五六日天]|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]|\d{4}-\d{1,2}-\d{1,2}/;
const unclearDay = /下下?周|本周|周末|下个?月|本月|明年|下星期|(?:\d{4}年)?\d{1,2}月|\d{4}-\d/;
const period = /凌晨|早上|早晨|上午|中午|下午|晚上|傍晚/;
const shorthand = /[今明][早晚]/;
const ask = {problem:'请写一个明确的日期，或手动选择日期。'};
const noTask = '请补充要做的事。';
const limit = 12;

function addDays(date:string, days:number) {
  const base = new Date(date+'T00:00:00Z');
  base.setUTCDate(base.getUTCDate()+days);
  return base.toISOString().slice(0,10);
}

function calendarDay(token:string, today:string) {
  const base = new Date(today+'T00:00:00Z');
  const day = relative.indexOf(token);
  if (day>=0) return addDays(today,day);
  if (/周|星期/.test(token)) {
    const weekday = '一二三四五六日天'.indexOf(token.slice(-1));
    const delta = Math.min(6,weekday) - (base.getUTCDay()+6)%7;
    const next = token.startsWith('下') || (delta<0 && !/^[本这]/.test(token));
    return addDays(today,delta+(next?7:0));
  }
  const parts = token.match(/\d+/g)!.map(Number);
  const [month, date] = parts.slice(-2);
  const nextYear = month*100+date < (base.getUTCMonth()+1)*100+base.getUTCDate();
  const year = parts.length===3 ? parts[0] : base.getUTCFullYear()+(nextYear?1:0);
  base.setUTCFullYear(year,month-1,date);
  if (base.getUTCDate()!==date || base.getUTCMonth()!==month-1 || base.getUTCFullYear()<1000) return null;
  return base.toISOString().slice(0,10);
}

const onlyTime = new RegExp('^(?:'+period.source+')?\\s*(?:[一二三四五六七八九十两零\\d]+点(?:半|[一二三四五六七八九十零\\d]+分?)?|\\d{1,2}[:：]\\d{1,2})?$');
const clockTime = new RegExp('^(?:'+period.source+')?\\s*(\\d{1,2})\\s*(?:[:：]\\s*(\\d{1,2})|点(?:\\s*(\\d{1,2})\\s*分)?)');

function titleProblem(title:string) {
  if (title.length>120) return '每项标题最多 120 个字符，请拆分或缩短。';
  if (onlyTime.test(title.replace(/\s+/g,''))) return noTask;
  const clock = title.match(clockTime);
  if (clock && (+clock[1]>23 || +(clock[2]??clock[3])>59)) return '请检查时刻。';
}

const request=/^(?:请)?(?:帮我|给我)?(?:安排一下|安排|记下|添加|提醒我)\s*/;

function instruction(raw:string) {
  return raw.trim().replace(request,'');
}

export type CalendarShortcut=(text:string)=>{label:string;open?:()=>void}|undefined;

/** Search is local. A request always opens a preview, never a write or a recommendation. */
export function calendarRequest(raw:string) {
  const query=raw.trim();
  const source=instruction(query);
  if (!source || /^(?:今|明|后)天的?(?:计划|日程|安排|待办)$/.test(source)) return false;
  const date=source.match(dateToken)??source.match(shorthand);
  if (date?.index===0) return !!source.slice(date[0].length).trim();
  return source!==query || clockTime.test(source);
}

/** Only an explicit leading date changes the day. Clock text stays in the title. */
export function parseCalendarIntent(raw:string, today:string):Intent|null {
  const source = instruction(raw).replace(/^(今|明)(早|晚)/,(_,day,part)=>day+'天'+(part==='早'?'早上':'晚上'));
  const match = source.match(dateToken);
  if (!match || match.index!==0) {
    return source.search(unclearDay)===0 ? ask : null;
  }
  const date = calendarDay(match[0],today);
  let title = source.slice(match[0].length).replace(/^[\s，,、：:]+/,'');
  if (date===today) {
    // Only a time range anchored to today makes “tomorrow” the end of this same event.
    title=title.replace(/([-–—－~～至到]\s*)(明天|明早)/,(full,separator,day,offset)=>{
      const start=title.slice(0,offset).trim();
      return /[:：点]/.test(start)&&onlyTime.test(start.replace(/\s+/g,'')) ? separator+(day==='明早'?'次日早上':'次日') : full;
    });
  }
  if (!date || dateToken.test(title) || shorthand.test(title)) return ask;
  const problem = titleProblem(title);
  return problem ? {problem} : {date,title};
}

export type CalendarLine = DayTitle & {
  key:string;
  start:number;
  end:number;
  problem?:string;
  context?:boolean;
  duplicate?:'existing'|'draft';
};

export type CalendarPreview = {rows:CalendarLine[]; assisted:boolean; problem?:string};

const boundary = new RegExp('[\\r\\n；;]+|[，,、。]\\s*(?='+dateToken.source+'|'+unclearDay.source+'|'+period.source+'|'+shorthand.source+'|(?:\\d{1,2}[:：]\\d{1,2}|[一二三四五六七八九十两零\\d]+点))','g');
const bareDay = new RegExp('^(?:'+dateToken.source+')$');
const heading = new RegExp('^('+dateToken.source+')(?:\\s*(?:会议)?(?:议程|安排|排期))?[：:]?$');
const weekday = new RegExp('^('+dateToken.source+')\\s*[(（](?:周|星期)([一二三四五六日天])[)）]\\s*');
const speaker = new RegExp('^(?:\\[\\d{1,2}[:：]\\d{2}\\]\\s*)?[^\\s:：\\d]{1,12}[：:]\\s*(?='+
  dateToken.source+'|'+period.source+'|'+shorthand.source+'|\\d{1,2}(?:[:：]|点))');
const banner = /^(?:【(?:[^】]{0,10}通知|日程安排|议程|排期|群公告)】|(?:会议通知|紧急通知|日程安排|议程|排期|群公告)[：:])\s*/;
const noteLine = /^(?:地点|地址|会议地点|会议室|链接|参会人|参会人员|主持人|备注|联系人|注意事项)\s*[：:]|(?:会议号|会议\s*ID|会议链接|入会码|邀请码|密码|口令|令牌|\b(?:passcode|password|meeting\s*ID|token)\b)(?:\s*[：:=＝#]|\s+\S|[是为]\s*\S|(?=\d{3,}))|https?:\/\//i;

export function isMeetingDetail(source:string) {
  return noteLine.test(source);
}
const topicField = /^(?:会议主题|会议名称|主题|事项|活动名称)[：:]\s*(.+)/;
const timeField = /^(?:会议时间|活动时间|时间|日期)[：:]\s*(.+)/;
const uncertainTime = /^(?:待定|未定|待确认|另行通知|暂未确定|未确定)/;
const repeat = new RegExp('^从?('+dateToken.source+')(?:开始|起)?\\s*连续\\s*([一二三四五六七八九十两零\\d]+)\\s*天\\s*(.*)$');
const counts = ['零','一','二','三','四','五','六','七','八','九','十','十一','十二'];
const tooMany = '每次最多安排 12 项，请分几次添加。';
const fingerprint = (item:DayTitle) => item.date+' '+item.title.trim().replace(/\s+/g,' ').toLowerCase();

/** Keep offsets into the original text so a selection can go straight back to its clause. */
export function parseCalendarNote(raw:string, today:string, selected:string, existing:readonly DayTitle[]=[]):CalendarPreview {
  if (!raw.trim()) return {rows:[],assisted:false};
  if (raw.length>2000) return {rows:[],assisted:true,problem:'一次最多输入 2,000 个字符，请分段处理。'};
  const rows:CalendarLine[]=[];
  const stored=new Set(existing.map(fingerprint));
  const occurrences=new Map<string,number>();
  let inherited=selected;
  let assisted=false;
  let cursor=0;

  function append(end:number) {
    const segment=raw.slice(cursor,end);
    const original=segment.trim();
    let source=original.replace(/^(?:[-*•]\s+|\d{1,2}(?:\.(?!\d)|、)|[(（]\d{1,2}[)）])\s*/,'')
      .replace(banner,'');
    const fields=source.split(/[\r\n；;]+/).map(s=>s.trim());
    if (fields.length===2) {
      const [topic,when]=topicField.test(fields[0])?fields:[fields[1],fields[0]];
      source=when.replace(timeField,'$1')+' '+topic.replace(topicField,'$1');
    }
    if (source.search(dateToken)!==0 && source.search(shorthand)!==0 && source.search(period)!==0 &&
        !isMeetingDetail(source)) source=source.replace(speaker,'');
    if (!source) return;
    const span={start:cursor+segment.indexOf(original),end:cursor+segment.trimEnd().length};
    if (uncertainTime.test(source)) {
      rows.push({...span,key:'uncertain:'+span.start,date:'',title:original,problem:'时间待定，请先确定日期。'});
      assisted=true;
      inherited='';
      return;
    }
    const day=source.match(weekday);
    if (day) {
      const date=calendarDay(day[1],today);
      if (!date||new Date(date+'T00:00:00Z').getUTCDay()!==('日一二三四五六'.indexOf(day[2].replace('天','日')))) {
        rows.push({...span,key:'weekday:'+span.start,date:'',title:original,problem:'日期与星期不符，请核对。'});
        inherited='';
        assisted=true;
        return;
      }
      source=day[1]+' '+source.slice(day[0].length);
      source=source.trim();
    }
    const header=source.match(heading);
    if (header&&end<raw.length&&raw.slice(end+1).trim()) {
      const date=calendarDay(header[1],today);
      if (date) {
        inherited=date;
        assisted=true;
        return;
      }
    }
    const context=isMeetingDetail(source);
    const daily=instruction(source).match(repeat);
    const times=daily ? Number(daily[2]) || counts.indexOf(daily[2].replace('两','二')) : 1;
    const intent=parseCalendarIntent(daily ? daily[1]+' '+daily[3] : source,today);
    if (intent || daily || context || source!==original) assisted=true;
    const title=intent && 'title' in intent ? intent.title : source;
    const base=intent && 'date' in intent ? intent.date : inherited;
    const problem=times<1 || times>limit ? '连续天数应在 1 至 12 天之间。'
      : intent && 'problem' in intent ? intent.problem
      : base ? titleProblem(title) : '请先补充这件事的日期。';
    if (problem) {
      rows.push({...span,date:'',title:source,key:'invalid:'+span.start+':'+source,problem});
      inherited='';
      return;
    }
    for (let i=0;i<times;i++) {
      const date=addDays(base,i);
      const token=fingerprint({date,title});
      const index=occurrences.get(token)??0;
      const duplicate=stored.has(token) ? 'existing' : index ? 'draft' : undefined;
      occurrences.set(token,index+1);
      rows.push({...span,key:token+':'+index,date,title,duplicate,context});
      inherited=date;
    }
  }

  for (const divider of raw.matchAll(boundary)) {
    if (/^[\r\n；;]/.test(divider[0])) {
      const left=raw.slice(cursor,divider.index).trim().replace(banner,'');
      const right=raw.slice(divider.index+divider[0].length).trimStart();
      if (!/[\r\n；;]/.test(left)&&((topicField.test(left)&&timeField.test(right))||
          (timeField.test(left)&&topicField.test(right)))) continue;
    }
    if (divider[0].startsWith('、') && /^\s*\d{1,2}$/.test(raw.slice(cursor,divider.index))) continue;
    if (/^[，,、]/.test(divider[0]) && bareDay.test(instruction(raw.slice(cursor,divider.index)))) continue;
    assisted=true;
    append(divider.index);
    cursor=divider.index+divider[0].length;
    if (rows.length>limit) return {rows:[],assisted:true,problem:tooMany};
  }
  append(raw.length);
  if (rows.length>limit) return {rows:[],assisted:true,problem:tooMany};
  if (!rows.length) return {rows:[],assisted:true,problem:noTask};
  return {rows,assisted:assisted||rows.length>1||!!rows[0].problem||!!rows[0].duplicate};
}
