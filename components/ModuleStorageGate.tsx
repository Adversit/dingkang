"use client";

import { useEffect, useState, type ReactNode } from "react";
import { moduleSignInPath } from '@/lib/hub/auth-path';
import { isSignedOutStorageFailure } from '@/lib/hub/storage-panel';
import HubStoragePanel from './HubStoragePanel';

export type HubStorageStatus = {
  state: 'loading' | 'saved' | 'guest' | 'pending' | 'offline' | 'conflict' | 'error';
  revision: number;
  updatedAt: string | null;
  message?: string;
};

export type HubStorageData = { moduleId: string; values: Record<string, string>; revision: number };
export type StorageBridge = {
  moduleId: string;
  userId: string | null;
  readonly guest: boolean;
  ready: Promise<unknown>;
  readonly status: HubStorageStatus;
  readonly canLeaveWithoutSaving?: boolean;
  flush(): Promise<HubStorageData>;
  exportData(): HubStorageData;
  exportRecoveryData(): HubStorageData | null;
  importData(values: Record<string, string>): Promise<HubStorageData>;
  resolveConflict(choice: 'local' | 'cloud'): Promise<HubStorageData>;
};

declare global {
  interface Window {
    HubStorage?: StorageBridge;
  }
}

async function loadBridge(moduleId: string, allowGuest: boolean): Promise<StorageBridge> {
  if (!window.HubStorage) {
    const existing = document.querySelector<HTMLScriptElement>('script[data-hub-storage-loader]');
    if (existing && existing.dataset.module !== moduleId) throw new Error("一个模块页面只能使用一个数据空间。");
    const script = existing || document.createElement('script');
    await new Promise<void>((resolve, reject) => {
      script.addEventListener('load', () => resolve(), { once: true });
      script.addEventListener('error', () => reject(new Error('存储组件未能加载，请检查网络后重试。')), { once: true });
      if (existing) return;
      script.src = '/hub-storage.js';
      script.dataset.module = moduleId;
      if (allowGuest) script.dataset.guest = 'true';
      script.dataset.hubStorageLoader = 'true';
      document.head.appendChild(script);
    });
  }
  const bridge = window.HubStorage;
  if (!bridge || bridge.moduleId !== moduleId) throw new Error('当前页面的数据空间与模块不一致，请重新加载。');
  return bridge;
}

type GateResult = {moduleId: string} & (
  | {stage: 'ready'; standalone: boolean}
  | {stage: 'signin'}
  | {stage: 'error'; message: string}
);

/** Use only inside a module document/iframe, never around the shared hub UI. */
export function ModuleStorageGate({
  moduleId,
  allowGuest = false,
  signedOut,
  children,
}: {
  moduleId: string;
  allowGuest?: boolean;
  /** In-memory UI only, shown after a verified signed-out initialization. */
  signedOut?: ReactNode;
  children: ReactNode;
}) {
  const [result, setResult] = useState<GateResult | null>(null);
  const current = result?.moduleId === moduleId ? result : null;

  useEffect(() => {
    let active = true;
    void (async () => {
      let bridge: StorageBridge | undefined;
      try {
        bridge = await loadBridge(moduleId, allowGuest);
        await bridge.ready;
        if (active) setResult({moduleId, stage: 'ready', standalone: window.parent === window});
      } catch (reason) {
        if (!active) return;
        if (isSignedOutStorageFailure(reason, bridge)) setResult({moduleId, stage: 'signin'});
        else setResult({moduleId, stage: 'error', message: !bridge && reason instanceof Error
          ? reason.message : '暂时无法连接存档服务，请检查网络后重试。'});
      }
    })();
    return () => { active = false; };
  }, [moduleId, allowGuest]);

  if (current?.stage === 'ready') {
    const panel = current.standalone && <HubStoragePanel moduleId={moduleId}/>;
    return allowGuest || signedOut ? <>{children}{panel}</> : <>{panel}{children}</>;
  }
  if (current?.stage === 'signin' && signedOut) return <>{signedOut}</>;
  const error = current?.stage === 'error' && current.message;
  return (
    <div data-hub-storage-gate={moduleId} style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "#faf9f6", color: "#242424", fontFamily: "system-ui, sans-serif" }}>
      {current?.stage === 'signin' ? (
        <section style={{ maxWidth: 380 }}>
          <h1 style={{ fontSize: 26, fontWeight: 600 }}>打开应用</h1>
          <p style={{ fontSize: 16, lineHeight: 1.7, margin: '12px 0 24px' }}>
            登录后会自动回到此应用，继续使用你的存档。
          </p>
          <a target="_top" href={moduleSignInPath(moduleId)} style={{ display: 'inline-block', background: '#254c43', color: '#fff', padding: '12px 22px', borderRadius: 12, textDecoration: 'none', fontSize: 16, fontWeight: 600 }}>登录工作空间</a>
        </section>
      ) : (
        <div style={{ maxWidth: 460 }} role={error ? "alert" : "status"}>
          <p style={{ fontSize: 18, fontWeight: 600 }}>{error ? "暂时无法打开已保存的数据" : "正在恢复你的数据…"}</p>
          <p style={{ lineHeight: 1.7, opacity: 0.75 }}>{error || "确认账号并同步记录后，将继续打开此模块。"}</p>
          {error && <button type="button" onClick={() => window.location.reload()} style={{ padding: "9px 16px", border: "1px solid #ccc", borderRadius: 8, cursor: "pointer" }}>重新加载</button>}
        </div>
      )}
    </div>
  );
}

export default ModuleStorageGate;
