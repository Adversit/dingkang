import type {ReactNode} from 'react';
import type {Work, WorkId} from '@/lib/hub/portfolio';

export type PresentationProps = {
  activity?: {kind:'ride';start:()=>void} | {
    kind:'score';notes:readonly number[];start:()=>void;hum:()=>void;status?:'loading'|'failed';
  };
  work: Work;
  works: readonly Work[];
  shared: boolean;
  motion: boolean;
  disabled: boolean;
  preview: ReactNode;
  onSelect: (id: WorkId) => void;
  onOpen: () => void;
  onBrief: () => void;
  onShare: () => void;
};
