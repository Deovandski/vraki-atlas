# Privacy

## The website

The website at https://deovandski.github.io/vraki-atlas/ has no cookies, no analytics and no ads. Everything on it runs in your browser; nothing you type is sent anywhere. The site is hosted on GitHub Pages, so [GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) sees your IP address when it sends you the page.

The Settings menu (the gear, top right) saves your Text size choice in your browser's local storage, under the key `vraki-atlas-site`, so it is remembered next time. It never leaves your device; clearing the site's data removes it.

**The welcome.** The first time you visit, a short welcome opens. Once you close it, your browser's local storage remembers that under the key `vraki-atlas-welcome`, so it doesn't open again. It never leaves your device; clearing the site's data brings the welcome back. Its links open deovandski.com and www.husbandoutworld.com only when you press them.

**Your changes to the map.** The editor saves them in your browser's local storage as you work, under the key `vraki-atlas-work`, so closing the page loses nothing. Which layers and which pictures are on, which groups of layers are open, whether more than one colour may lie over the map, how the pictures follow the zoom, how the weather is shown, how fast the days go by, and whether what moves on the map was stopped, is saved under `vraki-atlas-look`. Neither is sent anywhere. The JSON file is made in your browser, and only you decide who gets it. **Start over** removes your changes; clearing the site's data removes both.

**Your changes to the facts.** The Facts page saves them the same way, under the key `vraki-atlas-facts` for Bahyum Castle and `vraki-atlas-facts-<place>` for any other place. A game's file opened there to be checked is only read, never saved or sent. **Start over** on that page removes your changes to the place it shows.

**The map on other websites.** The files under `/vraki-atlas/map/` are the map without the editor, for the project's other websites to copy. That map and its trip planner send nothing, and they open only the files that are served with them. They save nothing either, unless the page they are on asks for it: the example page, `map/example.html`, keeps which layers were on, under the key `vraki-atlas-example-map`. A trip is only in that page's address.

**Offline copies.** So the site (and the app, if you install it) opens without a connection, a service worker saves copies of the home page and of every page you open, with their styles, scripts and fonts, in your browser's Cache Storage. Images, the map's data and anything from other websites are never saved. The copies stay on your device and are never sent anywhere; clearing the site's data removes them.

**Stats for nerds.** The debug page (Settings › DEBUG, `/debug/`) shows what your browser tells the page about itself: browser and device, screen, storage use, connection, page timings. It reads this only to show it to you on that page. Nothing is saved and nothing is sent anywhere; the page only asks this website for its build file (`stats.json`) and times three small requests to it. The row at the foot of every page shows a few of the same facts (frames a second, memory, what was downloaded, processor cores and graphics card), also only to you: it saves nothing and sends nothing.

**Master reset.** Settings (the gear) › **Master reset** removes everything above from the browser at once: the changes to the map and the facts, the layers, the text size, the welcome and the offline copies. It asks first and offers to save a copy of the changes. Other open tabs of this website start over too. It touches nothing that Deovandski's other websites saved, and nothing is sent anywhere.

Questions: open an [issue](https://github.com/Deovandski/vraki-atlas/issues).

Copyright (c) 2026, Deovandski Skibinski Junior.
