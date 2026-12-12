import type {ReactNode} from 'react';
import type {HubModule} from '@/lib/hub/catalog';

export type HubStageProps = {
  title: string;
  section: string;
  search: string;
  motion: boolean;
  disabled: boolean;
  recentModules: readonly HubModule[];
  searchBox: ReactNode;
  onLaunch(module: HubModule): void;
  onSection(section: string): void;
  onExplore(): void;
};
