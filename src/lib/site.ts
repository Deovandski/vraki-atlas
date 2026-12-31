// Shared helpers for pages and components.
import config from '../../site.config.json' with { type: 'json' };

export const site = config;

// One source for what the site says about itself. Pages, the layout and the app manifest read these; don't type them
// again anywhere (see "One source" in CLAUDE.md).
/** The site's name: header, home page, browser tab and installed app. */
export const SITE_NAME = 'Vraki Atlas';
/** One or two sentences: the home page's description for search engines and link previews, and the app's. */
export const SITE_DESCRIPTION =
  'Internal tool: place points, names and city layouts on the world map of #HusbandOutWorld, and save the changes as JSON.';
/** What a shared link shows (LinkedIn, WhatsApp, Discord…): a 1200 × 630 picture in public/ (the
 *  template's placeholder: this is an internal tool), and its description. */
export const LINK_PREVIEW = { src: 'link-preview.jpg', alt: SITE_NAME };
/** Browser bar and app colour: the icon's background. CSS can't import this, so --night in site.css repeats it. */
export const THEME_COLOR = '#07090a';
/** localStorage key for Settings. Base.astro puts it on <html data-store>, where its inline script and
 *  src/scripts/settings.ts both read it. */
export const STORAGE_KEY = 'vraki-atlas-site';
/** localStorage key that remembers the welcome was seen (src/components/Welcome.astro). */
export const WELCOME_KEY = 'vraki-atlas-welcome';
/** Deovandski's own website, and the series'. */
export const AUTHOR_URL = 'https://deovandski.com/';
export const SERIES_URL = 'https://www.husbandoutworld.com/';

/** The base path without a trailing slash: "" at a domain root (atlas.husbandoutworld.com), or "/<repo>" on github.io. */
export const BASE = (config.base || '').replace(/\/$/, '');

/** A link inside the site: url('notes/') -> "/notes/". tools/i18n.ts moves these into each language. */
export function url(path = ''): string {
  return `${BASE}/${path.replace(/^\//, '')}`;
}

/** The repository on GitHub, for "source" and "issues" links. */
export const REPO_URL = 'https://github.com/Deovandski/vraki-atlas';

/** The header menu (NavMenu in Base.astro): a row of links on wide screens, a drop-down on phones. Add a page by adding
 *  a file under src/pages/ and, if it belongs in the menu, a line here. An empty list shows no menu at all. */
export const NAV: { href: string; label: string }[] = [
  { href: url(), label: 'Map' },
  { href: url('facts/'), label: 'Facts' },
  { href: url('models/'), label: 'Models' },
  { href: url('people/'), label: 'People' },
  { href: url('adventurers/'), label: 'Adventurers' },
  { href: url('trade/'), label: 'Trade' },
  { href: url('mail/'), label: 'Mail' },
  { href: url('climate/'), label: 'Climate/Weather' },
  { href: url('translations/'), label: 'Translations' },
  { href: url('tech-specs/'), label: 'Tech Specs' },
  { href: url('about/'), label: 'About' },
  { href: REPO_URL, label: 'GitHub' },
];

/** Is this menu link the page you're on? A link to a page matches that page and the pages under it (Notes is current
 *  on /notes/first-note/); the home link only matches the home page. Links to a #section or another site never do. */
export function isCurrent(href: string, pathname: string): boolean {
  if (href.includes('#') || /^[a-z]+:/i.test(href)) return false;
  const path = (p: string) => p.replace(/\/?$/, '/');
  return path(href) === url() ? path(pathname) === url() : path(pathname).startsWith(path(href));
}
