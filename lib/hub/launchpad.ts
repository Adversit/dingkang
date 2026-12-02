import type {HubModule} from './catalog';

/** The landing view represents the games by a single hall. Searches and favorites
 * always return the individual games, so a player can launch a known title directly. */
export function launchpadEntries(modules: readonly HubModule[], section: string, search: string, favorites: readonly string[]) {
  const query = search.trim().toLocaleLowerCase();
  const active = modules.filter(module => !module.archived);
  const grouped = section === 'all' && !query;
  const matches = (module: HubModule) =>
    [module.id, module.name, module.subtitle, module.description].some(value => value.toLocaleLowerCase().includes(query));
  const entries = active.filter(module =>
    (section === 'all' || module.category === section || (section === 'favorites' && favorites.includes(module.id))) &&
    !(grouped && module.category === 'games') && matches(module));
  return {entries, showGameHall: grouped || (section === 'all' && '游戏大厅'.includes(query)), gameCount: active.filter(module => module.category === 'games').length};
}
