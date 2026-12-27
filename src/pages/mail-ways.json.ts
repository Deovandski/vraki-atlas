// The ways of the Winga mail and its rest stops, as the Mail page draws them, for their layer on the world map
// (src/scripts/atlas/try-out.ts).
import { network } from '../lib/mail';
export const GET = () => new Response(JSON.stringify(network()));
