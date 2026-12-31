// The websites of the project, one source for every page that lists them (the About page shows them as cards). Only sites
// that are online belong here. The pictures are each site's own home page, in src/assets/sites/ (960 x 600): take one
// again when that site's home page looks different.
import type { ImageMetadata } from 'astro';
import deovandski from '../assets/sites/deovandski.webp';
import husbandoutworld from '../assets/sites/husbandoutworld.webp';
import lenders from '../assets/sites/the-lenders-of-vraki.webp';
import sinoi from '../assets/sites/sinoi-the-fisherman.webp';
import soundAlike from '../assets/sites/sound-alike.webp';
import westMarch from '../assets/sites/west-march.webp';
import wanderer from '../assets/sites/vraki-wanderer.webp';
import windows from '../assets/sites/vraki-windows.webp';
import writersRoom from '../assets/sites/writers-room.webp';
import { AUTHOR_URL, SERIES_URL } from './site';

export interface ProjectSite {
  id: string;
  name: string;
  href: string;
  /** What it is, in one word or two: the small line over the name. */
  kind: string;
  /** What somebody finds there. */
  about: string;
  /** What it takes from the Atlas, or gives to it. */
  atlas?: string;
  /** Said before the link, because some pages tell more of the story than others. */
  spoilers?: string;
  picture: ImageMetadata;
}

/** The series' own website: everything else starts from it, so it comes first. */
export const SERIES: ProjectSite = {
  id: 'husbandoutworld',
  name: 'HusbandOutWorld',
  href: SERIES_URL,
  kind: 'The series',
  about:
    'The home of A Husband Out of This World: the light novel, the webcomic, the World Lore, the glossary and the Interactive World Map, in fifteen languages.',
  atlas: 'It holds the novels and the lore, which always win. It takes the official map from the Atlas once a day.',
  picture: husbandoutworld,
};

export const WRITERS_ROOM: ProjectSite = {
  id: 'writers-room',
  name: 'The Writers’ Room',
  href: `${SERIES_URL}writers-room/`,
  kind: 'On HusbandOutWorld',
  about:
    'For writers, and for people looking for inspiration: the dream that started the series, how the map grew, old versions of the world, and a short worldbuilding course. Nothing in it is part of the lore.',
  spoilers: 'It is part of Behind The Scenes, which has spoilers, so the page asks before it opens.',
  picture: writersRoom,
};

/** The rest, in the order they are shown: the games, then the walk, then the campaign, then the tools. */
export const SITES: ProjectSite[] = [
  {
    id: 'sinoi-the-fisherman',
    name: 'Sinoi the Fisherman',
    href: 'https://sinoi.husbandoutworld.com/',
    kind: 'Game',
    about:
      'A pixel art fishing game made for touch. Every fish is a fight of taps, slides and spins. It is free, plays in the browser, and is still being made.',
    atlas: 'Its towns, and what happens on its roads, come from the Atlas.',
    picture: sinoi,
  },
  {
    id: 'the-lenders-of-vraki',
    name: 'The Lenders of Vraki',
    href: 'https://lenders.husbandoutworld.com/',
    kind: 'Game',
    about:
      'An idle game about lending money, from 700 to 1390 A.G., while factions rise and fall around the lender. An early version plays in the browser.',
    atlas: 'Its factions, its borrowers and their faces, its towns and its trade come from the Atlas.',
    picture: lenders,
  },
  {
    id: 'vraki-wanderer',
    name: 'Vraki Wanderer',
    href: 'https://wanderer.husbandoutworld.com/',
    kind: 'A walk in 3D',
    about:
      'Walk through the towns of Vraki in the browser, seen through the eyes of somebody who is there. It starts at the gate of Sanbi Castle, and is still being made.',
    atlas: 'Every street, house and shore in it comes from the Atlas, and so do the date and the weather.',
    picture: wanderer,
  },
  {
    id: 'west-march',
    name: 'Vraki West March',
    href: 'https://westmarch.husbandoutworld.com/',
    kind: 'D&D 5e campaign',
    about:
      'An open table campaign in the same world, for players and for the DM: rules, quests, stat blocks, dice, handouts and a travel planner.',
    atlas: 'Its city views are the ones drawn in the Atlas.',
    spoilers: 'Its World Lore and its DM pages have spoilers.',
    picture: westMarch,
  },
  {
    id: 'sound-alike',
    name: 'HusbandOutWorld Sound-Alike',
    href: 'https://soundalike.husbandoutworld.com/',
    kind: 'Tool',
    about:
      'Type something, and read it the way a character of the series would say it. The AI runs in the visitor’s own browser.',
    picture: soundAlike,
  },
  {
    id: 'vraki-windows',
    name: 'Vraki Language for Windows',
    href: 'https://vraki.husbandoutworld.com/',
    kind: 'Where the writing began',
    about:
      'The Windows app of 2017 that turned English into Vraki, the writing behind the series, with its converter working in the browser.',
    picture: windows,
  },
];

export const AUTHOR_SITE: ProjectSite = {
  id: 'deovandski',
  name: 'Deovandski’s website',
  href: AUTHOR_URL,
  kind: 'The author',
  about: 'Who is behind the series, the games and the Atlas, and what else Deovandski makes.',
  picture: deovandski,
};

/** The research behind the Atlas, as pages on the series' website. */
export const WHITE_PAPERS_URL = `${SERIES_URL}white-papers/`;
export const paperUrl = (chapter: string): string => `${WHITE_PAPERS_URL}vraki-atlas/${chapter}/`;
