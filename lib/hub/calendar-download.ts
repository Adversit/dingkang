import {calendarFile} from './calendar-file';
import type {MeetingSlot} from './calendar-openings';
import {createEntryId} from './workspace-calendar';

export function saveCalendarFile(body:string,name:string) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}));
  link.download=name+'.ics';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export function downloadMeeting(slot:MeetingSlot) {
  const body=calendarFile([{date:slot.date,title:'待确认会面',slot}],createEntryId('plan'));
  saveCalendarFile(body,'待确认会面-'+slot.date);
}
