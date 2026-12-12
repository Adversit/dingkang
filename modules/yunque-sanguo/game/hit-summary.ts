import type {NumberHit} from './battle';

export function summarizeHits(hits: NumberHit[]): string {
  const groups = {
    damage: {label:'伤及', unit:'伤害', targets:new Set<string>(), total:0},
    heal: {label:'治疗', unit:'治疗', targets:new Set<string>(), total:0},
    shield: {label:'护盾抵挡', unit:'抵挡', targets:new Set<string>(), total:0},
  };
  for (const hit of hits) {
    if (hit.value <= 0) continue;
    const group = hit.kind === 'heal' ? groups.heal : hit.kind === 'shield' ? groups.shield : groups.damage;
    group.targets.add(hit.uid);
    group.total += hit.value;
  }
  return Object.values(groups).filter(group => group.targets.size)
    .map(group => group.label+' '+group.targets.size+' 人 · '+group.unit+' '+group.total).join(' / ');
}
