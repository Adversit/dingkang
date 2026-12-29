import {useEffect, useRef, useState} from 'react';
import {RotateCw} from 'lucide-react';
import {assets, buildTemplate, invitationDocument, previewCard, type Invitation, type Side} from './contract';
import css from './FoilStudio.module.css';

export type PrintLink = {template:string; port:MessagePort};
type Props = {
  card:Invitation;
  motion?:boolean;
  side?:Side;
  className?:string;
  onSide?(side:Side):void;
  onEscape?():void;
  onConnect?(link:PrintLink | null):void;
  onImage?(id:number, blob:Blob):void;
};

export default function Player({card,side='front',motion=true,className,onSide,onEscape,onConnect,onImage}:Props) {
  const [template,setTemplate] = useState('');
  const [attempt,retry] = useState(0);
  const [state,setState] = useState<'loading'|'ready'|'failed'>('loading');
  const port = useRef<MessagePort | null>(null);
  const timeout = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    timeout.current = window.setTimeout(() => {
      setState('failed');
      controller.abort();
      port.current?.close();
    },25000);
    void Promise.all(assets.map(async name => {
      const response = await fetch('/assets/foil/' + name, {
        credentials:'omit', redirect:'error', signal:controller.signal,
      });
      if (!response.ok) throw Error('未能取得请柬模板');
      return response.text();
    })).then(resources => {
      if (!controller.signal.aborted) setTemplate(buildTemplate(resources));
    }).catch(() => {
      if (!controller.signal.aborted) {
        window.clearTimeout(timeout.current);
        setState('failed');
      }
    });
    return () => {
      controller.abort();
      window.clearTimeout(timeout.current);
      port.current?.close();
    };
  },[attempt]);

  useEffect(() => {
    if (state === 'ready') port.current?.postMessage({type:'motion',auto:motion});
  },[state,motion]);

  useEffect(() => {
    if (state === 'ready') port.current?.postMessage({type:'update',card:previewCard(card),side});
  },[card,side,state]);

  function connect(frame: HTMLIFrameElement) {
    port.current?.close();
    const channel = new MessageChannel();
    port.current = channel.port1;
    channel.port1.onmessage = ({data}) => {
      if (data.type === 'ready') {
        window.clearTimeout(timeout.current);
        setState('ready');
        onConnect?.({template,port:channel.port1});
      } else if (data.type === 'failure') {
        window.clearTimeout(timeout.current);
        setState('failed');
        channel.port1.close();
        onConnect?.(null);
      } else if (data.type === 'side') {
        onSide?.(data.side);
      } else if (data.type === 'escape') {
        onEscape?.();
      } else if (data.type === 'image') {
        onImage?.(data.id,data.blob);
      }
    };
    // Only the port is transferred to this opaque, network-disabled sandbox.
    // No invitation or title is sent over the global message channel.
    frame.contentWindow?.postMessage('foil:connect-v1','*',[channel.port2]);
  }

  return <section className={className ?? css.stage} aria-label="互动预览" aria-busy={state === 'loading'}>
    {state === 'failed' ? <div className={css.fault} role="alert">
      <p>请柬未能载入，已保留你的文字。</p>
      <button type="button" onClick={() => {
        setTemplate('');
        setState('loading');
        retry(v => v + 1);
      }}><RotateCw size={17} aria-hidden="true"/>重新载入</button>
    </div> : <>
      {state === 'loading' && <div className={css.preparing} role="status">正在铺纸…</div>}
      {template && <iframe title="请柬预览" referrerPolicy="no-referrer" sandbox="allow-scripts"
        onLoad={event => connect(event.currentTarget)} srcDoc={invitationDocument(template)}/>}
    </>}
  </section>;
}
