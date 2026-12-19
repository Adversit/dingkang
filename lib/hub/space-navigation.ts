import type {HubSpaceId} from './catalog';

export function isShowcase(section?: string | null) {
  return section === 'tide' || section === 'lantern' || section === 'bloom' || section === 'astra';
}

export function routeSection(space?: string | null, demo?: string | null, view?: string | null) {
  if (space === 'play') return isShowcase(demo) ? demo : 'play';
  if (space === 'personal') return view === 'favorites' || view === 'data' ? view : 'personal';
  if (space === 'portfolio') return view === 'show' ? 'show' : 'portfolio';
  return 'all';
}

export function spaceFor(section: string): HubSpaceId {
  if (['personal','favorites','data','life'].includes(section)) return 'personal';
  if (section === 'play' || section === 'games' || isShowcase(section)) return 'play';
  return 'portfolio';
}

export function sectionSearch(section: string, search: string) {
  const params = new URLSearchParams(search);
  for (const key of ['space', 'demo', 'view']) params.delete(key);
  if (section !== 'all') params.set('space', spaceFor(section));
  if (section === 'show') params.set('view', 'show');
  if (section !== 'show' && section !== 'portfolio') params.delete('work');
  if (section === 'data' || section === 'favorites') params.set('view', section);
  if (section !== 'lantern') params.delete('beacon');
  if (section !== 'astra') {
    params.delete('lens');
    params.delete('indigo');
  }
  if (isShowcase(section)) params.set('demo', section);
  return params.toString();
}
