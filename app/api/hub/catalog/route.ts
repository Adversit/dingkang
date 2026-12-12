import { hubSpaces, modules, bloomDemo, tideDemo, lanternGame } from '@/lib/hub/catalog';
import { json } from '@/lib/hub/server';

export const dynamic = 'force-dynamic';

// Only catalog metadata crosses this boundary, never user preferences or progress.
export async function GET() {
  return json({
    spaces: hubSpaces,
    showcases: [lanternGame, tideDemo, bloomDemo],
    modules: modules.map(({ id, name, space, category, path, icon, color, subtitle, description, archived, archiveNote }) => ({
      id, name, space, category, path, icon, color, subtitle, description, archived: Boolean(archived), archiveNote,
    })),
  });
}
