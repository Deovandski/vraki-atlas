// The days between every two places, for the Mail page's script (src/scripts/mail.ts). Games read the lore site's copy,
// /data/winga-mail.json.
import { table } from '../lib/mail';
export const GET = () => new Response(JSON.stringify(table()));
