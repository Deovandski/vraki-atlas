---
title: The website, offline and private
order: 180
group: out
summary: What this website keeps in a browser, what it saves for offline, and what it never sends.
chart:
  title: Opening a page
  steps:
    - { kind: start, icon: "🖱️", title: "Somebody opens a page" }
    - { kind: decision, title: "Does the network answer in 4 seconds?", branches: [
        { label: "Yes", steps: [{ title: "The newest page", text: "and a copy is saved" }] },
        { label: "No", steps: [{ title: "The saved copy", text: "if there is one" }] } ] }
    - { icon: "🔒", title: "Everything runs in the browser" }
    - { kind: end, icon: "🙅", title: "Nothing typed here is sent anywhere" }
sheet:
  keeps: "Text size (`vraki-atlas-site`), the welcome (`vraki-atlas-welcome`), changes to the map and to the facts, the layers, and copies of pages for offline"
  writes: "No cookies, no analytics, no ads"
  checked: "`tools/test-kept.ts`: every name starts with `vraki-atlas-`"
  code: ["public/sw.js", "src/lib/kept.ts", "src/layouts/Base.astro", "src/components/reusable/MasterReset.astro", "src/components/reusable/loading.ts", "PRIVACY.md"]
why:
  - { what: "A row at the foot says what is still loading", because: "Deovandski asked for “have it on the bottom in the footer. We will have a sticky footer with a debug style (like debug stats) with the row being dynamic like when its loading stuff it show info on that, but also gpu, memory, etc on the right side”." }
  - { what: "The network comes first", because: "The first visit after a change always shows the new version." }
  - { what: "Every name starts the same way", because: "Deovandski asked for a Master reset that “basically purges everything from local storage etc”. It finds everything by that start, and touches nothing of Deovandski’s other websites on the same address." }
  - { what: "Search engines are asked to stay away", because: "It is an internal tool. Anyone with the address can still open it." }
see: { page: "debug/", name: "Stats for nerds" }
---

The website can be installed as an app. A small program in the browser, the service worker, saves each page that is opened, with its styles and scripts. Pictures and the map’s data are never saved, so they need a connection.

Files whose name changes with every build are taken from the saved copy first, because they can never be old. Everything else is asked for again each time.

Much of a page comes after it has opened: the towns and the seasons on the map, the script of a panel, the data of a graph. While something is on its way, **the row at the foot of every page** says what it is and how many are there, such as “Loading the towns · 12 of 70”. What takes less than a third of a second is never mentioned, and a picture that came in once is not counted again.

On the right the same row shows live stats: how many pictures a second the browser paints (FPS), the memory of the page, what it has downloaded, the processor’s cores and the name of the graphics card. How busy that card is, no browser tells a website. FPS is counted for half a second at a time, so a page that stands still may rest.

**Settings** (the gear) has the text size, the install button and **Master reset**, which removes everything this website keeps. It asks first, and offers to save the changes to the map and the facts.
