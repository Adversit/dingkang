import styles from './LessonPapers.module.css';

const lessons = {
  field: {title:'行唐读图课', minutes:30},
  score: {title:'八拍里的星光', minutes:15},
};

export default function LessonPapers({lesson}:{lesson:keyof typeof lessons}) {
  const {title,minutes}=lessons[lesson];
  return <div className={styles.papers} role="group" aria-label={title+'课堂资料'}>
    <strong>{title} · {minutes} 分钟</strong>
    <span>{lesson==='field'?'每人一张，另备铅笔和直尺。':'每组一张，按原曲练习。请勿在讲义上打孔。'}</span>
    <div>
      <a href={`/assets/lessons/${lesson}/student.pdf`} download={title+'-学生页.pdf'}>学生页 PDF</a>
      <a href={`/assets/lessons/${lesson}/teacher.pdf`} download={title+'-教师页.pdf'}>教师页 PDF</a>
    </div>
  </div>;
}
