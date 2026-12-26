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
  code: ["public/sw.js", "src/lib/kept.ts", "src/layouts/Base.astro", "src/components/reusable/MasterReset.astro", "PRIVACY.md"]
why:
  - { what: "The network comes first", because: "The first visit after a change always shows the new version." }
  - { what: "Every name starts the same way", because: "Deovandski asked for a Master reset that “basically purges everything from local storage etc”. It finds everything by that start, and touches nothing of Deovandski’s other websites on the same address." }
  - { what: "Search engines are asked to stay away", because: "It is an internal tool. Anyone with the address can still open it." }
see: { page: "debug/", name: "Stats for nerds" }
---

The website can be installed as an app. A small program in the browser, the service worker, saves each page that is opened, with its styles and scripts. Pictures and the map’s data are never saved, so they need a connection.

Files whose name changes with every build are taken from the saved copy first, because they can never be old. Everything else is asked for again each time.

**Settings** (the gear) has the text size, the install button and **Master reset**, which removes everything this website keeps. It asks first, and offers to save the changes to the map and the facts.
