import { gameCatalog } from '@/lib/hub/game-catalog';
import { json } from '@/lib/hub/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return json({ games: gameCatalog });
}
