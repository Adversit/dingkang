import { modules, type HubModule } from './catalog';
import { moduleArtwork, type HubArtwork } from './theme';

export type GameCatalogEntry = HubModule & {
  artwork: HubArtwork | null;
  capabilities: {
    storage: 'hub-state' | 'campus-multiplayer';
    multiplayer: boolean;
    httpSync: boolean;
    stateEndpoint: string | null;
    campusApiPrefix: string | null;
  };
};

export const gameCatalog: GameCatalogEntry[] = modules
  .filter(item => item.category === 'games')
  .map(item => {
    const campus = item.id === 'jlu-campus';
    return {
      ...item,
      artwork: moduleArtwork[item.id] ?? null,
      capabilities: {
        storage: campus ? 'campus-multiplayer' : 'hub-state',
        multiplayer: campus,
        httpSync: campus,
        stateEndpoint: campus ? null : `/api/games/${item.id}/state`,
        campusApiPrefix: campus ? '/api/games/jlu-campus' : null,
      },
    };
  });

// All nine identifiers remain valid for existing state endpoints and shared links.
export const featuredGames = gameCatalog.filter(game => !game.archived);
