import { calendar, calendarError, clock, compare, dateAfterToday, hours, report } from './schedule.js';

const $ = id => document.getElementById('mt-'+id);
const enabled = id => $(id).getAttribute('aria-checked') === 'true';

function explain({tool,memory,hour,conflict},preference) {
  if (hour == null) return '查过日程，八个时段都忙。请腾出半小时。';
  if (!tool) {
    const pick = memory ? '只按上次偏好' : '默认选最早';
    return pick+'，没查日程。'+(conflict ? '这个时段已被占用。' : '这次碰巧有空。');
  }
  if (!memory) return '查过日程，选最早的空档。没有读取上次偏好。';
  if (hour === preference) return '查过日程，上次偏好的时间正好有空。';
  return clock(preference)+' 已占用，改选最近的空档。同样近时选较晚的。';
}

export function mountMeeting(download) {
  const slots = hours.map(hour => {
    $('preference').add(new Option(clock(hour),hour));
    const button = document.createElement('button');
    button.append(clock(hour),document.createElement('span'));
    button.onclick = () => {
      button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed') !== 'true'));
      render();
    };
    $('slots').append(button);
    return button;
  });

  function choose(index) {
    $('tool').setAttribute('aria-checked',String(Boolean(index & 1)));
    $('memory').setAttribute('aria-checked',String(Boolean(index & 2)));
    render();
  }

  const buttons = Array.from({length:4},(_,index)=>{
    const button = document.createElement('button');
    button.append(document.createElement('span'),document.createElement('b'),document.createElement('span'));
    button.onclick = () => choose(index);
    $('rows').append(button);
    return button;
  });

  function render() {
    const busy = new Set();
    slots.forEach((slot,i)=>{
      const taken = slot.getAttribute('aria-pressed') === 'true';
      if (taken) busy.add(hours[i]);
      slot.lastChild.textContent = taken ? '忙碌' : '空闲';
    });
    const preference = Number($('preference').value);
    const input = {busy,preference,title:$('title').value,date:$('date').value};
    const rows = compare(input);
    const index = Number(enabled('tool')) + 2*Number(enabled('memory'));
    const row = rows[index];
    rows.forEach(({label,hour,conflict,verdict},i)=>{
      const button = buttons[i];
      button.setAttribute('aria-pressed',String(i === index));
      button.classList.toggle('collision',conflict);
      button.children[0].textContent = label;
      button.children[1].textContent = hour == null ? '—' : clock(hour);
      button.children[2].textContent = verdict;
    });
    $('hour').textContent = row.hour == null ? '已满' : clock(row.hour);
    $('hour').classList.toggle('collision',row.conflict);
    $('reason').textContent = explain(row,preference);
    $('error').textContent = calendarError(input,row);
    $('ics').disabled = Boolean($('error').textContent);
    return {input,row,rows,index};
  }

  for (const id of ['tool','memory']) {
    $(id).onclick = () => {
      $(id).setAttribute('aria-checked',String(!enabled(id)));
      render();
    };
  }
  $('ics').onclick = () => {
    const {input,row} = render();
    if (!$('ics').disabled) download(calendar(input,row),'text/calendar','会议草稿.ics');
  };
  $('report').onclick = () => {
    const {input,rows,index} = render();
    download(report(input,rows,index),'text/plain','排会对照.txt');
  };
  function reset() {
    $('title').value = $('title').defaultValue;
    $('date').value = $('date').min = dateAfterToday();
    $('preference').value = '15';
    slots.forEach((button,i)=>button.setAttribute('aria-pressed',String([9,15].includes(hours[i]))));
    choose(3);
  }
  $('reset').onclick = reset;
  document.getElementById('meeting').addEventListener('input',render);
  reset();
}
