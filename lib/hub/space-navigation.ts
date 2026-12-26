import type {HubSpaceId} from './catalog';

// Seed the streamed HTML and the browser with the same public recipe, including invalid duplicates.
export function initialArtworkSearch(params: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams();
  for (const field of ['lens', 'indigo', 'shape', 'glaze']) {
    const value = params[field];
    if (value !== undefined) {
      for (const part of Array.isArray(value) ? value : [value]) query.append(field, part);
    }
  }
  if (params.space === 'play' && params.film !== undefined) {
    for (const part of Array.isArray(params.film) ? params.film : [params.film]) query.append('film', part);
  }
  if (params.demo === 'porcelain' && (params.via === 'show' || params.via === 'portfolio')) {
    query.set('via', params.via);
  }
  return query.toString();
}

export function porcelainReturn(search: string) {
  const [via, extra] = new URLSearchParams(search).getAll('via');
  return extra === undefined && (via === 'portfolio' || via === 'show') ? via : 'play';
}

export function isShowcase(section?: string | null) {
  return section === 'tide' || section === 'lantern' || section === 'bloom' || section === 'astra' || section === 'porcelain' || section === 'music-box';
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
  if (section !== 'play') params.delete('film');
  if (section !== 'lantern') params.delete('beacon');
  if (section !== 'astra' && section !== 'porcelain' && section !== 'music-box') params.delete('lens');
  if (section !== 'astra') params.delete('indigo');
  if (section !== 'porcelain') {
    params.delete('via');
    params.delete('shape');
    params.delete('glaze');
  }
  if (isShowcase(section)) params.set('demo', section);
  return params.toString();
}
