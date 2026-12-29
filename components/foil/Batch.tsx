import { useEffect, useRef, useState } from 'react';
import { Download, UsersRound, X } from 'lucide-react';
import { maxItems, packFiles } from '@/components/WorkspaceFilesArchive';
import { downloadFile } from '@/lib/hub/tide-media';
import { addressedCards, fields, guestList, type Delivery } from './contract';
import css from './FoilStudio.module.css';

type Props = {
  template: string;
  edition: () => Delivery;
  disabled: boolean;
  onSaved: (count: number) => void;
};

export function Batch({template,edition,disabled,onSaved}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<AbortController | null>(null);
  const [text,setText] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const {guests,error:issue} = guestList(text,maxItems);

  useEffect(() => () => cancel.current?.abort(), []);

  function clear() {
    cancel.current = null;
    setBusy(false);
    setText('');
    setError('');
  }

  async function save() {
    if (issue || busy || disabled) return;
    const controller = new AbortController();
    cancel.current = controller;
    setBusy(true);
    setError('');
    try {
      const cards = addressedCards(template,edition(),guests);
      const bytes = await packFiles(cards,async entry => entry.blob,controller.signal);
      if (controller.signal.aborted) return;
      downloadFile(new Blob([new Uint8Array(bytes)],{type:'application/zip'}),'流金请柬.zip');
      dialog.current?.close();
      onSaved(cards.length);
    } catch {
      if (!controller.signal.aborted) {
        setBusy(false);
        setError('打包失败，请保留名单，减少份数后重试。');
      }
    }
  }

  return <>
    <button className={css.batch} type="button" disabled={disabled} aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}><UsersRound size={18} aria-hidden="true"/>批量制卡</button>
    <dialog className={css.notes} ref={dialog} onClose={clear} onCancel={() => cancel.current?.abort()} aria-labelledby="foil-batch">
      <div className={css.notesHeading}>
        <h2 id="foil-batch">给多位嘉宾制卡</h2>
        <button type="button" onClick={() => { cancel.current?.abort(); dialog.current?.close(); }} aria-label="关闭名单">
          <X size={20}/>
        </button>
      </div>
      <p>每行一个称呼，限 {fields.guest.limit} 字，一次最多 {maxItems} 份。活动、寄语和署名沿用当前内容。关闭后清空名单。</p>
      <label htmlFor="foil-guests">称呼名单</label>
      <textarea id="foil-guests" value={text} rows={6} disabled={busy} autoComplete="off" spellCheck={false}
        aria-invalid={!!text && !!issue} aria-describedby="foil-batch-status"
        onChange={e => { setText(e.currentTarget.value); setError(''); }}/>
      <p className={css.privateNote}>文件名含称呼。请先解压 ZIP，再分别发送 HTML。</p>
      <div className={css.notesActions}>
        <span role="status" id="foil-batch-status" className={error || (text && issue) ? css.error : undefined}>
          {error || issue || '共 ' + guests.length + ' 份'}
        </span>
        <button className={css.primary} type="button" onClick={save} disabled={!!issue || busy || disabled}>
          <Download size={18} aria-hidden="true"/>{busy ? '打包中…' : '下载 ZIP'}
        </button>
      </div>
    </dialog>
  </>;
}
