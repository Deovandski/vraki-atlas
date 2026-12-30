# Reusable components

Components here follow "Build reusable components" in CLAUDE.md: one `.astro` file each (or one `.ts` file when it's only a script), no imports from the
site, everything in through props or data attributes, scoped styles themed with CSS custom properties.
Copy one into another repo as is.

| Component | What it is | Used on |
|---|---|---|
| [PhotoViewer.astro](PhotoViewer.astro) | The one photo viewer (lightbox) for a page: every content picture, gallery button and link to an image file opens in it, with its caption and date; ‹ › between pictures. From Deovandski/Deovandski, with translatable words and dates in the page's language. | Every page (in `Base.astro`) |
| [InstallApp.astro](InstallApp.astro) | An "Install app" button for an installable site (PWA): shown only when the browser can install it right now, otherwise a short line on how (open in Chrome on Android, Share → Add to Home Screen on iPhone), and "You’re using the installed app" inside the app. From Deovandski/Deovandski (Deovandski#292), unchanged. | Settings › App (#17) |
| [SharePage.astro](SharePage.astro) | A "Share this page" button: the device's share sheet with the page's title and address, or, where there is none, it copies the address and says so. `when="installed"` shows it only inside the installed app (no address bar there). Saves and sends nothing. From Deovandski/Deovandski (Deovandski#452), unchanged. | Settings › App, under Install app, in the installed app only (#27) |
| [NavMenu.astro](NavMenu.astro) | The site's main menu: a row of pill links while they fit; when they don't, one button with the current page's name and ▾ that drops down every link (44px rows). It measures itself (a `ResizeObserver`, no fixed breakpoint), so it never wraps onto a second row. A `<details>`, so it works without JavaScript (640px and narrower get the drop-down); closes on Esc, a press outside, following a link, or when the row takes over again. From Deovandski/Deovandski (Deovandski#402); measuring follows HusbandOutWorld#166 (#25). | The header, every page (in `Base.astro`, from `NAV`; #23) |
| [PixelLoader.astro](PixelLoader.astro) | A full-screen "one moment" cover while a page loads: a pixel-art sprite (drawn from shapes on a 32 × 32 grid at build time, no image file) under a speech bubble. Lifts once the page's scripts and fonts are ready. From Deovandski/Deovandski (Deovandski#337), unchanged. | Every page (first in `Base.astro`): Peeta, "Please wait a sec" (#21) |
| [ShrugDeo.astro](ShrugDeo.astro) | Pixel Deo in his yellow robes, shrugging: shoulders and open palms up, brows raised. Drawn at build time into one inline SVG from his sprite (`pixel-deo/`), with no image file and no script. Shrugs again every few seconds; holds still with reduced motion. From Deovandski/Deovandski (Deovandski#618). | 404 page (#42) |
| [TerminalScreen.astro](TerminalScreen.astro) | An old-school computer terminal (green on black, amber headings, scan lines, blinking cursor) that types its text out one character at a time, fast. Click or any key shows it all; reduced motion shows it all at once. New here (nothing like it in the other repos). | Stats for nerds (`/debug/`, #19) |
| [WelcomeDialog.astro](WelcomeDialog.astro) | A short welcome that opens by itself on someone's first visit and never again in that browser: a title, a few lines, links and one button. Waits for the loading screen to lift. New here. | Every page but `/debug/` and 404 (`src/components/Welcome.astro` has its words) |
| [ReelPicker.astro](ReelPicker.astro) | A View-Master-style picker: choices are cards in a window, with a sliver of the one before and after. Drag, swipe, press an arrow or use the arrow keys; `orientation="horizontal"` lays them in a flat row. A card can have a picture (`photo`). From Deovandski/Deovandski, with `photo`, an id on the window and a fix for scrolling a phone's page over it added here. Props, events and theming are at its top. | The editor: World Map and Detailed View |
| [PillSwitch.astro](PillSwitch.astro) | A pill switch between two or more options: tabs that show a panel each, or, without panels, a choice between ways something works (added here). Arrow keys, Home and End move between them, and it fires `switch:change`. From Deovandski/Deovandski (Deovandski#296), by way of HusbandOutWorld-SoundAlike. | The editor: Dynamic or Static on the Detailed View |
| [FlowChart.astro](FlowChart.astro) | A flowchart from a list of steps, in plain HTML and CSS: boxes, pills, stores and decisions that split into branches. The text is ordinary page text, so screen readers read it as a list. `across` runs it in a row on a wide screen. From Deovandski/Deovandski (Deovandski#401). Usage, props and theming are at its top. | Tech Specs and About |
| [StatusBar.astro](StatusBar.astro) | A thin row that always stays at the foot of the window, green on black like TerminalScreen. On the left: what is still loading and how much of it is there, for scripts, data and pictures that come after the page itself (`loading()` and `loadingPicture()` in `loading.ts` beside it count them, and lazy pictures count by themselves). On the right: live stats (`status-stats.ts`): FPS, memory, what was downloaded, processor cores and graphics card. Usage, props and theming are at its top. New here (nothing like it in the other repos). | Every page (in `Base.astro`) |
| [MasterReset.astro](MasterReset.astro) | A button that removes everything a site keeps in this browser (its own local and session storage, offline copies and service worker), so it opens as on a first visit. Asks first, and offers to save a copy of work that only the browser has. Other open tabs start over too. Usage and options are at its top. New here. | Settings |
| [pan-zoom.ts](pan-zoom.ts) | Moves and zooms a big SVG drawing: drag, wheel, pinch, buttons and keys, with hooks so the page can take a press for itself (to drag a pin) or a hold and the right button (to select one). Made here for the map editor. Usage and options are at its top. | The editor |
| [ModelViewer.astro](ModelViewer.astro) | A 3D model (a `.glb` file of plain triangles) to turn round: drag, pinch, the wheel, arrow keys, + and −, and buttons for the front, side, back and top. With [model-viewer.ts](model-viewer.ts) (WebGL2, no library) and [read-glb.ts](read-glb.ts) (reads the file, also in Node). It draws only when something changes. Usage, options and colours are in its top comment. Made here. | Models |

## NavMenu

```astro
---
import NavMenu from './reusable/NavMenu.astro';
---
<NavMenu class="site-nav" items={[
  { href: '/notes/', label: 'Notes', current: true },
  { href: '/#privacy', label: 'Privacy' },
]} />
```

| Prop | Default | |
|---|---|---|
| `items` | (required) | `[{ href, label, current? }]`. `current` marks the page you're on (`aria-current="page"`); on a phone its label is the button's text. |
| `label` | `Main` | The menu's name for screen readers. |
| `menu` | `Menu` | The button's text on a page that isn't in the menu. |
| `class` | | Extra class (Base.astro uses `site-nav` to theme it). |

The row shows while its links fit in the menu's width; when they don't, the menu gets `.navmenu--compact` and shows the
button instead. The script measures the links (first to last, so right to left works too) against the `<nav>`, and a
`ResizeObserver` on the `<nav>` and each link re-checks when a size changes (window, language, fonts), so it switches once
each way and never wraps. Give the menu the room it may use: in a flex row, `flex: 1 1 0; min-width: 0`. Each link is in
the page twice; the copy that isn't showing is `display: none`, or `visibility: hidden` while it's measured, so screen
readers and Tab skip it. Without JavaScript, 640px and narrower get the drop-down. One `ResizeObserver` and one
`pointerdown` listener per menu, no scroll or resize listeners. It slides in unless reduced motion is on. Theming:
`--nav-accent`, `--nav-on-accent`, `--nav-text`, `--nav-muted`, `--nav-hover`, `--nav-surface` (keep it solid),
`--nav-line`, `--nav-font`. Here the links, the button and the drop-down line up at the menu's end edge (rules in
`site.css`), because the menu sits next to the gear; on deovandski.com it sits after the logo and starts at the start edge.

## PixelLoader

```astro
---
import PixelLoader from './reusable/PixelLoader.astro';
import { LOADER } from '../lib/loader';
---
<!-- once, first thing in <body> -->
<PixelLoader shapes={LOADER.shapes} text={LOADER.text} label={LOADER.label} />
```

| Prop | Default | |
|---|---|---|
| `shapes` | (required) | The sprite on a 32 × 32 grid: `ellipse`, `rect`, `poly` and `px` shapes, each with a colour `c`. Later shapes paint over earlier ones. The same format as Deovandski's `PixelPet`. |
| `text` | (required) | What the speech bubble says. |
| `label` | `Loading` | What screen readers hear while it shows. |
| `outline` | `#111` | The sprite's outline colour, or `none`. |

A full-screen cover shown while the page loads, so nobody sees it half laid out. It lifts once the page's scripts have
run and its fonts are in (at most 1.5 s for fonts, 8 s in all), lifts at once on Back, and never shows without
JavaScript. Theming: `--loader-bg` (set to `--night` in `site.css`), `--loader-bubble`, `--loader-ink`, `--loader-px`.
The sprite bobs and the dots blink only without prefers-reduced-motion.

**Changing the character or the words (for a new repo):** edit `src/lib/loader.ts`, the one source for both. Draw the
character on a 32 × 32 grid with the shapes above (the black outline is added for you). The drawing must come from the
author's art or say-so. New words are English; run the translation loop afterwards so every language gets them.
The template ships with Peeta saying "Please wait a sec", as on deovandski.com.

## ShrugDeo

```astro
---
import ShrugDeo from './reusable/ShrugDeo.astro';
---
<ShrugDeo label="Pixel Deo in his yellow robes and crown hat, shrugging" />
```

| Prop | Default | |
|---|---|---|
| `label` | none | What it shows, for screen readers. Without one it's decorative and hidden from them. |
| `colors` | the yellow robes | Any of the sprite's colours: `hat`, `hatTrim`, `skin`, `beard`, `robe`, `pattern`, `hem`, `boots`. |
| `class` | none | Extra class. |

Theming: `--shrug-width` (default `15rem`). The sprite and its poses are in `pixel-deo/`; the originals are Deovandski/Deovandski's.

## PhotoViewer

```astro
---
import PhotoViewer from './reusable/PhotoViewer.astro';
---
<!-- once, at the end of the layout's <body> -->
<PhotoViewer />
```

| Prop | Default | |
|---|---|---|
| `label` | `"Photo"` | The dialog's name for screen readers. |

What opens in it, with no extra markup:
- **any `<img>` with alt text**; ‹ › step through the other visible pictures on the page, or in the nearest `[data-zoom-group]`;
- **links straight to an image file** (they open in the viewer instead of leaving the page);
- **gallery buttons**: `<button data-gallery="name" data-full="big.webp" data-alt="…" data-date="YYYY-MM-DD">`; ‹ › step through the same gallery.

**Pictures added after the page loads** (a tab's content, a gallery, search results) need nothing extra: the viewer
watches for new pictures and links and gives them the same tab stop, "Enlarge" name and zoom cursor. Give a picture its
`alt`, and its `width` when it's small, before adding it to the page; a change to those afterwards isn't noticed.

It skips decorative pictures (`alt=""`), pictures inside links or buttons, the header and nav, maps,
pictures under 64px, and anything in `[data-no-zoom]`. `data-zoom` forces a picture on.

The caption is the alt text, then the date in the page's language: `data-date="YYYY-MM-DD"` or
`data-date-label`, else a `YYYY-MM-DD` at the start of the file name. The picture shown is `data-full`, else
the largest srcset size. Its button labels and the "Enlarge" word sit in its markup, so translations cover
them. Theme with `--photo-viewer-accent`, `--photo-viewer-bg`, `--photo-viewer-text`, `--photo-viewer-muted`
and `--photo-viewer-backdrop` (set in `src/styles/site.css`). Keyboard: Tab to a picture, then Enter or
Space; ← → move between pictures; Esc closes and returns focus.

## SharePage

```astro
---
import SharePage from './reusable/SharePage.astro';
---
<SharePage />                    <!-- always shown -->
<SharePage when="installed" />   <!-- only inside the installed app -->
```

| Prop | Default | |
|---|---|---|
| `when` | `"always"` | `"installed"` shows it only in the installed app (`display-mode: standalone`, or iOS's home-screen app). |
| `text` | `{}` | Replace any of its words: `share` ("Share this page"), `copied`, `failed` (with a `{url}` slot). |
| `class` | none | Extra class. |

Pressing it opens the device's share sheet (`navigator.share`) with the page's title and its address as it is now, query
and hash included. Where there is no share sheet (most desktop browsers) it copies the address and says "Link copied";
if even that is refused, it shows the address. Closing the share sheet says nothing. Nothing is saved or sent. Its words
are in the page, so they're translated. Theme with `--share-accent` and `--share-muted`; here `site.css` sets a darker
teal for the light theme, because the outline button's text is the accent colour. From Deovandski/Deovandski
(Deovandski#452), unchanged.

## InstallApp

An "Install app" button for a site that's installable (this template is: `manifest.webmanifest` and `sw.js`). The browser
fires `beforeinstallprompt` when the site can be installed; a tiny inline script keeps that event, and the button calls its
`prompt()`. When the browser can't install it right now, a short line says how: on Android, open the page in Chrome (links
opened from WhatsApp, Instagram or Gmail land in a viewer with no install option); on iPhone and iPad, Share → Add to
Home Screen; elsewhere, which browsers can. Inside the installed app it says so. Nothing is saved.

```astro
---
import InstallApp from './reusable/InstallApp.astro';
---
<InstallApp />
<InstallApp text={{ install: 'Get the app' }} />
```

| Prop | Default | |
|---|---|---|
| `text` | | Replace any of its words: `install`, `installed`, `done`, `android`, `ios`, `other`. |
| `class` | none | Extra class. |

Theme with `--install-accent`, `--install-ink` and `--install-muted` (this site sets them in `:root` in `site.css`).

## TerminalScreen

```astro
---
import TerminalScreen from './reusable/TerminalScreen.astro';
---
<TerminalScreen title="sysinfo" label="Build details">
  <div class="term-h">== CODE ==</div>
  <div class="term-row"><span class="term-k">Commit</span><span class="term-v">abc1234</span></div>
  <div class="term-gap"></div>
  <div class="term-hi">READY.</div>
</TerminalScreen>
```

Each direct child is one line, shown in order as its text is typed. To fill in values first, pass `wait` and fire
`terminal:start` on the element when ready (it fires `terminal:done` at the end). `terminal:start` again types it again.

| Prop | Default | |
|---|---|---|
| `label` | `"Terminal"` | What screen readers call it. |
| `title` | none | Text in a title bar with three dots; no bar without it. |
| `duration` | `1800` | About how long the whole text takes, in ms. Long texts type more characters per frame. |
| `wait` | `false` | Wait for `terminal:start` instead of starting by itself. |
| `class` | none | Extra class. |

Line classes: `.term-h` (amber heading), `.term-row` with `.term-k` and `.term-v` (key and value columns), `.term-dim`,
`.term-hi`, `.term-amber`, `.term-warn`, `.term-gap` (empty line), `.term-bar` and `.term-pre` (keep spaces). It is
always left to right and `translate="no"`. Theme with `--term-bg`, `--term-ink`, `--term-dim`, `--term-amber`,
`--term-warn`, `--term-font`, `--term-size`, `--term-size-phone`, `--term-key` and `--term-key-phone`.
