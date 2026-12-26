export const hours = [9,10,11,13,14,15,16,17];
export const clock = hour => String(hour).padStart(2,'0') + ':00';

export function compare({busy, preference}) {
  const available = hours.filter(hour => !busy.has(hour));
  return ['都不开','只开工具','只开记忆','工具和记忆'].map((label,index) => {
    const tool = Boolean(index & 1);
    const memory = Boolean(index & 2);
    const options = tool ? available : hours;
    const hour = memory ? options.reduce((best,h) =>
      Math.abs(h-preference) <= Math.abs(best-preference) ? h : best, options[0]) : options[0];
    const conflict = busy.has(hour);
    const verdict = hour == null ? '没有空档' : conflict ? '撞期' : tool ? '空闲' : '碰巧空闲';
    return {label,tool,memory,hour,conflict,verdict};
  });
}

export function dateAfterToday(now = new Date()) {
  const next = new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()+1));
  return next.toISOString().slice(0,10);
}

export function calendarError({title,date},row,now) {
  if (!title.trim()) return '请填写会议主题。';
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < dateAfterToday(now) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)
    return '请选择明天或以后的有效日期。';
  if (!row.tool) return '打开工具核对空档后可下载日历。';
  if (row.hour == null) return '请点一个忙碌时段，留出空档。';
  return '';
}

// Count octets, including the leading space of each continuation line.
function fold(line) {
  const encoder = new TextEncoder();
  let length = 0;
  let result = '';
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (length + bytes > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += char;
    length += bytes;
  }
  return result;
}

export function calendar(input,row,now = new Date()) {
  const error = calendarError(input,row,now);
  if (error) throw Error(error);
  const start = input.date.replaceAll('-','')+'T'+clock(row.hour).slice(0,2);
  const summary = input.title.trim().replace(/([\\;,])/g,'\\$1').replace(/\r\n?|\n/g,'\\n');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Dingkang//Agent Lab//ZH',
    'BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@agent-lab.local',
    'DTSTAMP:'+now.toISOString().replace(/[-:]|\.\d{3}/g,''),
    'DTSTART:'+start+'0000','DTEND:'+start+'3000','SUMMARY:'+summary,
    'END:VEVENT','END:VCALENDAR','',
  ].map(fold).join('\r\n');
}

export function report(input,rows,index) {
  return [
    'Agent 架构实验室 · 排会对照记录',
    '本页规则模拟，未连接模型或外部日历，未发送邀请。',
    '主题　'+(input.title.trim() || '未填'),
    '日期　'+(input.date || '未填')+'　当地时间，每场 30 分钟',
    '候选　'+hours.map(clock).join('、'),
    '占用　'+(hours.filter(h=>input.busy.has(h)).map(clock).join('、') || '无'),
    '上次偏好　'+clock(input.preference),
    '工具排除忙碌时段。记忆选择离偏好最近的整点，同距取较晚。关闭记忆时取最早候选。',
    '实验台独立核对每个结果。当前选择为「'+rows[index].label+'」。','',
    ...rows.map(row=>[row.label,row.hour == null ? '—' : clock(row.hour),row.verdict].join('　')),
  ].join('\r\n');
}
