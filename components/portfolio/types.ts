import type {ReactNode} from 'react';
import type {Work, WorkId} from '@/lib/hub/portfolio';

export type PresentationProps = {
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
