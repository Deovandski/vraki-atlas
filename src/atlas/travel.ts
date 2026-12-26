// Where no Shared Boat goes, only private ones: "private_only" in HusbandOutWorld's content/travel.json, which
// tools/data.ts copies. Here it is only shown. It is a travel rule, so it's changed there, with its World Lore line.
// So is "guild_rides", the boats a guild runs for its own friends, and what a seat costs.
export interface GuildRide {
  id: string;
  name: string;
  house: string;
  roads: [string, string][];
  stops?: Record<string, string>;
}
export interface Way {
  id: string;
  name: string;
  water_name?: string;
  fare?: number;
  escort?: number;
}
export interface Fares {
  main: number;
  other: number;
  main_roads: [string, string][];
}
export interface Travel {
  fares?: Fares;
  ways?: Way[];
  private_only?: { places: string[] };
  guild_rides?: GuildRide[];
}
interface Ends {
  from: string;
  to: string;
}
interface Road extends Ends {
  circles: number;
  via?: string;
}

export const noSharedBoat = (travel: Travel, place: string): boolean =>
  travel.private_only?.places.includes(place) ?? false;
/** Every road or lane that starts or ends at such a place follows the rule. */
export const privateOnly = (travel: Travel, road: Ends): boolean =>
  noSharedBoat(travel, road.from) || noSharedBoat(travel, road.to);
/** Is this the spot in a town where the boat ties up? */
export const tiesUpAt = (ride: GuildRide, place: string): boolean => Object.values(ride.stops ?? {}).includes(place);
/** The guild boats that call at a town, tie up at a spot in one, or sail from a guild's own house. */
export const guildRides = (travel: Travel, place: string): GuildRide[] =>
  (travel.guild_rides ?? []).filter((r) => r.house === place || tiesUpAt(r, place) || r.roads.flat().includes(place));

/** Is it one of the roads between the kingdoms, where a seat costs less? A road that goes round by somewhere isn't. */
export const kingdomRoute = (travel: Travel, road: Ends & { via?: string }): boolean =>
  !road.via &&
  (travel.fares?.main_roads ?? []).some(
    ([a, b]) => (a === road.from && b === road.to) || (a === road.to && b === road.from),
  );
export interface TripCost {
  days: number;
  seat: number;
  shared?: number;
  alone?: number;
}
/** What a road costs one traveller, in Pearls, from end to end: a seat by the circle, a shared one where it goes, and a private one with its escort. The way the website's travel planner counts, without nights, food and ferries. */
export function tripCost(travel: Travel, road: Road): TripCost | undefined {
  if (!travel.fares || !travel.ways) return undefined;
  const seat = kingdomRoute(travel, road) ? travel.fares.main : travel.fares.other,
    by = (id: string) => travel.ways!.find((w) => w.id === id);
  const shared = by('shared'),
    alone = by('private');
  return {
    days: road.circles,
    seat,
    ...(shared && !privateOnly(travel, road) ? { shared: Math.round(road.circles * seat * (shared.fare ?? 1)) } : {}),
    ...(alone
      ? { alone: Math.round(road.circles * seat * (alone.fare ?? 1)) + road.circles * (alone.escort ?? 0) }
      : {}),
  };
}
