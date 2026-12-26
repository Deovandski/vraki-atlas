// The days between every two embassies, and where every other place gets its mail, for the Mail page's script (src/scripts/mail.ts). Games read the lore site's copy,
// /data/winga-mail.json.
import { table } from '../lib/mail';
export const GET = () => new Response(JSON.stringify(table()));
