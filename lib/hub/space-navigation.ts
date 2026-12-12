import type {HubSpaceId} from './catalog';

export function routeSection(space?: string | null, demo?: string | null, view?: string | null) {
  if (space === 'play') return demo === 'tide' || demo === 'lantern' || demo === 'bloom' ? demo : 'play';
  if (space === 'personal') return view === 'favorites' || view === 'data' ? view : 'personal';
  return space === 'portfolio' ? 'portfolio' : 'all';
}

export function spaceFor(section: string): HubSpaceId {
  if (['personal','favorites','data','life'].includes(section)) return 'personal';
  if (['play','games','tide','lantern','bloom'].includes(section)) return 'play';
  return 'portfolio';
}

export function sectionSearch(section: string, search: string) {
  const params = new URLSearchParams(search);
  for (const key of ['space', 'demo', 'view']) params.delete(key);
  if (section !== 'all') params.set('space', spaceFor(section));
  if (section === 'data' || section === 'favorites') params.set('view', section);
  if (section === 'tide' || section === 'lantern' || section === 'bloom') params.set('demo', section);
  return params.toString();
}
