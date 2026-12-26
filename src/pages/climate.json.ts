// Every town's usual year and every region's last 50, for the Climate page's script (src/scripts/climate.ts).
import { table } from '../lib/climate';
export const GET = () => new Response(JSON.stringify(table()));
