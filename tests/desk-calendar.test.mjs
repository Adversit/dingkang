import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarRequest, isMeetingDetail, parseCalendarNote} from '../lib/hub/calendar-intent.ts';
import {arrangePlans, halfHours} from '../lib/hub/calendar-openings.ts';
import {calendarEntry, reviewCalendar} from '../lib/hub/calendar-review.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';

const today='2027-01-04'; // Monday
const now=today+'T08:10:02';
const existing=(...titles)=>titles.map(title=>({date:today,title}));
const review=(source,chosen={},auto,edits={},events=[],day=today)=>
  reviewCalendar(parseCalendarNote(source,day,day),events,chosen,edits,auto);
function arrange(source, events=[], options={}, edits={},chosen={}) {
  return arrangePlans(review(source,chosen,undefined,edits,events).rows, events.map(calendarEntry),
    {now,duration:30,edits,...options});
}
const labels=rows=>rows.map(row=>[row.date,row.title]);

test('only concrete requests from either search box hand their text to the daybook',()=>{
  for (const input of ['明天下午三点讨论预算','帮我安排后天 9:30 送货','周六 交稿','下周二再查论文','今晚九点录音',
    '14:45–15:30 试拍','2027年2月4日归还器材','记下 买菜；预约家访','提醒我明天 10 点还书','明天 9点开会；后天 4点校稿']) {
    assert.equal(calendarRequest(' '+input+' '),true,input);
  }
  for (const input of ['',' ','个人管理','我的日历','安排今天','今天的计划','今日计划','明天的计划','记个计划','周末',
    '写小说','会议纪要','第3周复盘','记录喜悦','3D游戏','Astra','安排','日程','明天','灯港','打开今天的日程']) {
    assert.equal(calendarRequest(input),false,input);
  }
});

test('inline credentials and invitation fields stay out of the default calendar and ICS',()=>{
  const notes=['会议 ID 123456','会议号 123-456','入会密码 1142','密码：样本','Passcode: 823',
    'Meeting ID: 345','令牌=secret','链接：https://example.invalid/?code=private'];
  const text=['回访 30分钟',...notes.map(note=>'明天 9点参会 '+note)].join('；');
  for (const note of notes) assert.equal(isMeetingDetail('明天 9点参会 '+note),true,note);
  assert.equal(isMeetingDetail('修改密码说明书'),false);
  const scheduled=arrange(text);
  const {chosen}=review(text,{},scheduled);
  assert.deepEqual(labels(chosen),[[today,'09:00–09:30 回访']]);
  const file=calendarFile(chosen.map(calendarEntry),'fixture');
  assert.doesNotMatch(file,/密码|123456|1142|secret|private|823|345/u);
});

test('a plan can keep explicit time, inherit the date, fit around an existing item and undo the whole proposal',()=>{
  const source='09:30-10:00 站会；核对图表 45分钟；回信 15分钟；整理材料';
  const events=existing('10:00–11:15 家教');
  const auto=arrange(source,events);
  assert.equal(auto.problem,undefined);
  const plans=review(source,{},auto,{},events);
  assert.deepEqual(labels(plans.chosen),[[today,'09:00–09:15 回信'],[today,'09:30-10:00 站会'],
    [today,'11:15–12:00 核对图表'],[today,'14:00–14:30 整理材料']]);
  const moved=plans.chosen[0];
  assert.equal(source.slice(moved.start,moved.end),'回信 15分钟');
  assert.ok(plans.chosen.every(row=>!row.collision));
  assert.equal(review(source,{},undefined,{},events).rows[1].title,'核对图表 45分钟');
  const file=calendarFile(plans.chosen.map(calendarEntry),'fixture');
  assert.match(file,/DTSTART:20270104T031500Z\r\nDTEND:20270104T040000Z\r\nSUMMARY:核对图表/u);
});

test('working hours, duration and precise local clock do not turn into past or lunchtime slots',()=>{
  for(const [time,start,end] of [
    ['08:59:59','09:00','09:20'],['09:00:01','09:15','09:35'],['11:39:00','14:00','14:20'],
    ['13:43:00','14:00','14:20'],['17:30:00','17:30','17:50']]){
    const {edits}=arrange('走访 20分钟',[],{now:today+'T'+time});
    assert.deepEqual(Object.values(edits),[{date:today,start,end,title:'走访'}]);
  }
  const slots=arrange('下午复盘 1小时；上午整理照片（45分钟）；归档',[],{duration:60});
  assert.deepEqual(Object.values(slots.edits).map(({start,end})=>[start,end]),[['14:00','15:00'],['09:00','09:45'],['09:45','10:45']]);
});

test('excluded or duplicate rows cannot become selected simply because the first occurrence now has a time',()=>{
  const text='打样；打样；回电；备注：留在本机';
  const row=review(text).rows[2];
  const choices={[row.key]:false};
  const auto=arrange(text,[],{},{},choices);
  assert.deepEqual(labels(review(text,choices,auto).chosen),[[today,'09:00–09:30 打样']]);
  const manual={date:today,title:'手工校样',start:'15:10',end:'15:55'};
  const edits={[review(text).rows[0].key]:manual};
  assert.equal(review(text,choices,auto,edits).rows[0].title,'15:10–15:55 手工校样');
  assert.equal(review(text,choices,undefined,edits).rows[0].title,'15:10–15:55 手工校样');
});

test('manual times, busy days, a previous night, appointments with no end and hidden dates stay protected',()=>{
  const text='早会；设备调试 1小时';
  const edits={[review(text).rows[0].key]:{date:today,title:'线下早会',start:'09:30',end:'10:30'}};
  const fixed=arrange(text, [],{},edits);
  assert.deepEqual(Object.values(fixed.edits),[{date:today,title:'设备调试',start:'10:30',end:'11:30'}]);
  const late=[{date:'2027-01-03',title:'22:00–次日10:11 守夜'}, ...existing('11:00 值班')];
  const short=arrange('查账 45分钟',late);
  assert.equal(Object.values(short.edits)[0].start,'10:15');
  for (const plan of [arrange('取货 15分钟；访谈 45分钟',late),arrange('收拾',existing('休假')),
    arrange('取货',[],{now:today+'T19:00:00'}),arrange('2027-01-03 归还相机')]) {
    assert.ok(plan.problem);
    assert.equal(plan.edits,undefined);
    assert.equal(plan.canMove,true);
  }
});

test('moving to a later workday is explicit, skips weekends and stops after seven days',()=>{
  const friday='2027-01-08';
  const source='周五 收快递；周五 21:00 录像';
  const events=[{date:friday,title:'外出'}];
  assert.equal(arrange(source,events).canMove,true);
  const later=arrange(source,events,{later:true});
  assert.deepEqual(labels(review(source,{},later).chosen),[[friday,'21:00 录像'],['2027-01-11','09:00–09:30 收快递']]);
  const busy=['08','11','12','13','14'].map(day=>({date:'2027-01-'+day,title:'封闭培训'}));
  assert.equal(arrange(source,busy,{later:true}).edits,undefined);
  const weekend='周六 接站';
  assert.equal(Object.values(arrange(weekend).edits)[0].date,'2027-01-09');
  for(const [day,expected] of [['2028-02-28','2028-02-29'],['2027-12-31','2028-01-03']]){
    const result=arrange(day+' 回寄',[{date:day,title:'休息'}],{later:true});
    assert.equal(Object.values(result.edits)[0].date,expected);
  }
});

test('a wrong duration, unsupported time, impossible date, empty or excessively long title keeps the source intact',()=>{
  for (const source of ['整理文件；走路 0分钟','整理文件；做菜 4.5分钟','归档 250分钟','明天 27:30 归档','明天或后天 参展',
    '阅读；全天 监考','中午拍摄','小组 30.5min','会面 5小时','09:00 站会；'+ '图'.repeat(109),'']) {
    const result=arrange(source);
    assert.ok(result.problem,source);
    assert.equal(result.edits,undefined,source);
  }
});

test('next half hour starts in the future and honours lunch, conflicts, night spillover and weekend selections',()=>{
  const occupied=[{date:'2027-01-03',title:'21:00–次日11:23 守夜'}, ...existing('14:10–15:04 入库')].map(calendarEntry);
  assert.deepEqual(halfHours(occupied,today,now).slice(0,2),[
    {date:today,start:'11:30',end:'12:00'},{date:today,start:'15:15',end:'15:45'}]);
  assert.equal(halfHours(occupied,today,today+'T11:30:00')[0].start,'15:15');
  assert.equal(halfHours(occupied,today,today+'T16:20:00')[0].start,'16:30');
  assert.equal(halfHours(occupied,today,today+'T19:20:00')[0].date,'2027-01-05');
  assert.equal(halfHours(occupied,'2027-01-09',now)[0].date,'2027-01-09');
  const full='456789'.split('').concat('10').map(day=>({date:'2027-01-'+day.padStart(2,'0')}));
  assert.deepEqual(halfHours(full,today,now),[]);
});

test('the search example and pasted Chinese times with spaces become real hours, never free tasks',()=>{
  for(const source of ['明天 9 点开会','明天 9 点 00 分开会','明天 9 : 00 开会','明天 上午 九 点 开会']){
    const [event]=review(source).chosen;
    assert.equal(event.slot?.start,'09:00',source);
    assert.equal(event.slot?.title,'开会',source);
  }
  const [entry]=review('明天 上午 9 点 半 至 10 点 20 分 开会').chosen;
  assert.deepEqual(entry.slot,{start:'09:30',end:'10:20',title:'开会'});
  assert.ok(review('明天 9 点').rows[0].problem);
});

test('attached Chinese duration suffixes are explicit estimates and do not override a named clock',()=>{
  const request=arrange('写信15分钟；听课半小时；演示1小时15分钟；复盘一小时；看稿一刻钟；15:30 签收');
  assert.deepEqual(Object.values(request.edits).map(item=>[item.title,item.start,item.end]),[
    ['写信','09:00','09:15'],['听课','09:15','09:45'],['演示','09:45','11:00'],
    ['复盘','11:00','12:00'],['看稿','14:00','14:15'],
  ]);
  assert.ok(arrange('访谈1小时88分钟').problem);
  assert.ok(arrange('听课1.5小时15分钟').problem);
  assert.ok(arrange('晚课-10分钟').problem);
  assert.ok(arrange('晚课1200分钟').problem);
  for(const detail of ['会议密码985123','会议ID823455','入会码为380124','口令是 abc','会议号 123456789','Passcode#567900']) {
    assert.ok(isMeetingDetail(detail),detail);
  }
});
