/** Modules that accept versioned hub state, including internal workspace data. */
export const HUB_MODULES = [
  'evopm-workbench', 'zhizheng-research', 'wandeng-evening', 'zhiliu-radar',
  'aipm-studio-dk', 'cloudrush-runner', 'starfall-creature-isles',
  'roommate-housekeeper', 'pocket-arcade-ten', 'yourwar-battle-forge',
  'mistbound-letters', 'moonlit-immortal-chronicle', 'yunque-sanguo',
  'agent-architecture-journey', 'ai-dev-collaboration-workbench', 'novel-studio',
  'xilizhuang-koutou', 'hub-preferences', 'hub-workspace-calendar',
] as const;

const allowed = new Set<string>(HUB_MODULES);
export function isHubStateModule(id: string) {
  return allowed.has(id);
}
