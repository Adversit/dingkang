'use client';

import {useEffect, useState} from 'react';

/** Attach to the module document only. The hub asks before unmounting its iframe. */
export function useDraftGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    let approved = false;
    const beforeLeave = () => {
      approved = window.confirm('还有内容只保留在此页。确定放弃并离开吗？');
      return approved;
    };
    const cancel = () => { approved = false; };
    const warn = (event: BeforeUnloadEvent) => {
      if (approved) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.HubBeforeLeave = beforeLeave;
    window.HubCancelLeave = cancel;
    window.addEventListener('beforeunload', warn);
    window.addEventListener('input', cancel);
    return () => {
      if (window.HubBeforeLeave === beforeLeave) delete window.HubBeforeLeave;
      if (window.HubCancelLeave === cancel) delete window.HubCancelLeave;
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('input', cancel);
    };
  }, [dirty]);
}

export function downloadText(filename: string, content: string, type = 'text/markdown;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.replace(/[\\/:*?"<>|]/g, '-');
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A change made while the clipboard prompt is open still counts as unsaved. */
export function useToolExport(filename: string, content: string, protectDraft = false, onDelivered?: (content:string)=>void) {
  const [exported, setExported] = useState<string | null>(null);
  const [notice, setNotice] = useState({content: '', text: ''});
  useDraftGuard(protectDraft && exported !== content);
  function delivered(text:string) {
    setExported(content);
    setNotice({content, text});
    onDelivered?.(content);
  }
  function download() {
    downloadText(filename, content);
    delivered('已请求下载');
  }
  function report(html: string) {
    downloadText(filename.replace(/\.md$/, '.html'), html, 'text/html;charset=utf-8');
    delivered('已请求下载，可离线打印');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      delivered('已复制');
    } catch {
      setNotice({content, text: '无法访问剪贴板，请下载文件。'});
    }
  }
  return {download, report, copy, message: notice.content === content ? notice.text : ''};
}
