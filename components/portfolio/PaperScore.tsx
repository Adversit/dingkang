import {AudioLines} from 'lucide-react';
import type {PresentationProps} from './types';

/** A miniature of the current eight-note strip, updated by the live preview. */
function PaperScore({notes}:{notes:readonly number[]}) {
  return <svg aria-hidden="true" viewBox="0 0 70 34" width={62} height={30} fill="currentColor">
    <path d="M1 6H69M1 13H69M1 20H69M1 27H69" stroke="currentColor" opacity=".22"/>
    {notes.map((pitch,beat)=><circle key={beat} cx={7+beat*8} cy={28-3.3*pitch} r={2.5}/>)}
  </svg>;
}

type Score=Extract<PresentationProps['activity'],{kind:'score'}>;
export default function ScoreButtons({activity,disabled}:{activity:Score;disabled:boolean}) {
  return <>
    <button type="button" data-enter="box" disabled={disabled} onClick={activity.start}>
      <PaperScore notes={activity.notes}/>手摇八音盒
    </button>
    <button type="button" data-enter="hum" disabled={disabled||activity.status==='loading'} onClick={activity.hum}
      aria-live="polite" title={activity.status==='failed'?'转谱工具加载失败，请检查网络后重试':undefined}>
      <AudioLines size={19}/>{activity.status==='loading'?'加载中…':activity.status==='failed'?'重试转谱':'哼成纸谱'}
    </button>
  </>;
}
