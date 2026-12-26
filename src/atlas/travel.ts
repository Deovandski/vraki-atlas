// Where no Shared Boat goes, only private ones: "private_only" in HusbandOutWorld's content/travel.json, which
// tools/data.ts copies. Here it is only shown. It is a travel rule, so it's changed there, with its World Lore line.
export interface Travel { private_only?: { places: string[] } }
interface Ends { from: string; to: string }

export const noSharedBoat = (travel: Travel, place: string): boolean => travel.private_only?.places.includes(place) ?? false;
/** Every road or lane that starts or ends at such a place follows the rule. */
export const privateOnly = (travel: Travel, road: Ends): boolean => noSharedBoat(travel, road.from) || noSharedBoat(travel, road.to);
