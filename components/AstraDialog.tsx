import {useEffect, useRef, type ReactNode} from 'react';
import {X} from 'lucide-react';
import styles from './AstraStudio.module.css';

type Props = {title: string; closeLabel: string; children: ReactNode; onClose(): void};

export default function AstraDialog({title, closeLabel, children, onClose}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} className={styles.catalog} aria-labelledby="astra-dialog-title"
    onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.pages}>
      <header>
        <h2 id="astra-dialog-title">{title}</h2>
        <button type="button" aria-label={closeLabel} onClick={onClose}><X size={22}/></button>
      </header>
      {children}
    </div>
  </dialog>;
}
