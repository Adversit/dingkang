import {useEffect, useRef} from 'react';
import {Download} from 'lucide-react';
import type {Take} from '@/lib/astra/record';
import AstraDialog from './AstraDialog';
import styles from './AstraStudio.module.css';

export default function AstraClip({take, onClose}: {take: Take; onClose(): void}) {
  const preview = useRef<HTMLVideoElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const video = preview.current!;
    const url = URL.createObjectURL(take.blob);
    video.src = download.current!.href = url;
    const pauseHidden = () => { if (document.hidden) video.pause(); };
    document.addEventListener('visibilitychange', pauseHidden);
    return () => {
      document.removeEventListener('visibilitychange', pauseHidden);
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };
  }, [take]);
  return <AstraDialog title="八拍短片" closeLabel="放弃短片" onClose={onClose}>
    <div className={styles.clip}>
      <video ref={preview} aria-label="短片预览" controls playsInline loop preload="metadata"/>
      <p>只保存在当前页面。关闭预览会清除短片。</p>
      <a ref={download} download={'万花琴-八拍.' + take.extension}>
        <Download size={18}/>保存短片（{take.extension.toUpperCase()}）
      </a>
    </div>
  </AstraDialog>;
}
