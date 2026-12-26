// Where people can walk in the towns drawn on this page, newest first: pixel-art.ts leaves it here when it draws a town
// whose layout was changed, and life.ts looks here before it opens the published file.
import type { Ground } from '../../atlas/strolls.ts';
export const grounds = new Map<string, Ground>();
