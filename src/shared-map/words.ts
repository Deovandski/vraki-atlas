// Every word the shared map writes itself. A website in another language gives its own (`words` in vraki-map.ts), and
// whatever it leaves out stays English. {name} and the like are filled in.
export const WORDS = {
  map: 'Map. Drag it or use the arrow keys to move it, press a place to pick it. Plus and minus zoom.',
  loading: 'Loading the map…',
  failed: 'The map could not be loaded. Check your connection and reload the page.',
  hint: 'Press a place to see its name.',
  wheel: 'Press the map first, and the wheel zooms it.',
  closer: 'Zoom in',
  further: 'Zoom out',
  fit: 'Show everything',
  layers: 'Layers',
  more: 'Read more',
  zone: 'Zone: {zone}',
  held: 'Here: {factions}',
  nobody: 'No faction holds this ground',
  level: '{danger}: {level}',
  'layer-cities': 'Cities',
  'layer-danger': 'Danger',
  'layer-daylight': 'Day and night',
  'layer-districts': 'Districts',
  'layer-factions': 'Factions',
  'layer-flingas': 'Flingas',
  'layer-landmarks': 'Landmarks in cities',
  'layer-people': 'People in the towns',
  'layer-pois': 'Points of interest',
  'layer-roads': 'Roads and circles',
  'layer-seasons': 'Seasons',
  'layer-small-roads': 'Small roads to villages',
  'layer-towns': 'Pictures of the towns',
  'layer-traders': 'Traders',
  'layer-unnamed': 'Unnamed villages',
  'layer-villages': 'Villages',
  'layer-weather': 'Weather',
  'layer-wingas': 'Wingas',
  'layer-zones': 'Zones',
  'kind-circle': 'Road circle',
  'kind-city': 'City',
  'kind-landmark': 'Landmark',
  'kind-poi': 'Point of interest',
  'kind-unnamed': 'Village without a name',
  'kind-village': 'Village',
  'kind-water': 'Water',
  'kind-zone': 'Zone',
  'danger-bandits': 'Bandits',
  'danger-hash': 'Hash',
  'danger-nature': 'Nature',
};
export type Words = typeof WORDS;
export type Word = keyof Words;

/** The words with a website's own over them. */
export function speak(own: Partial<Words> = {}): (word: Word, values?: Record<string, string>) => string {
  return (word, values = {}) =>
    (own[word] ?? WORDS[word]).replace(/\{(\w+)\}/g, (all, name: string) => values[name] ?? all);
}
