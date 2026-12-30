---
title: How the games get it
order: 160
group: out
summary: Every step pulls from the one before it, and Deovandski merges each one, so no repository holds a key to another.
chart:
  title: A town that was redrawn
  steps:
    - { kind: start, icon: "🖼️", title: "A new picture is merged here", code: "views/" }
    - { icon: "🔄", title: "HusbandOutWorld looks for news", text: "once a day" }
    - { icon: "👀", title: "One pull request there", text: "Deovandski merges it" }
    - { kind: store, icon: "🌐", title: "Published", code: "husbandoutworld.com/data/city-views/" }
    - { kind: decision, title: "Who takes it?", branches: [
        { label: "Sinoi", steps: [{ title: "A pull request of its own" }] },
        { label: "Lenders", steps: [{ title: "The next build" }] },
        { label: "West March", steps: [{ title: "The next deploy" }] } ] }
sheet:
  reads: "`world/`, `views/`, `facts/`, `seasons/` and `docs/white-paper/`, copied by HusbandOutWorld"
  writes: "Factions, people, faces, trade and adventurers go to The Lenders of Vraki, and encounters to Sinoi the Fisherman, straight from this repository. So does everything Vraki-Wanderer takes: the map, the towns, the weather and `models/`"
  checked: "HusbandOutWorld checks each copy, and refuses a `format` it doesn’t know"
  code: ["world/README.md", "views/README.md", "docs/ARCHITECTURE.md", "people/README.md", "danger/README.md", "models/README.md", "seasons/README.md"]
why:
  - { what: "Pulled, and not pushed", because: "No repository holds a key to another, and Deovandski sees every step before it lands." }
  - { what: "Ids never change", because: "A saved game may point at one." }
  - { what: "A reader skips what it doesn’t know", because: "The Atlas can grow before every game has caught up." }
papers: [one-world-many-games, towns-from-above]
see: { page: "about/", name: "The About page, with every website" }
---

The Atlas gives data and pictures, and never a game’s code. Three things make that safe:

- **An id** is for good. A name may change, and nothing may be built on it.
- **A `format` number** goes up only when an older reader would misread the file. New keys can come without it.
- **Worked examples** come with every rule that has to be written again in another language, so that a port can be tested.

Where a rule started in a game, it is moved here and then compared. The road encounters came from Sinoi the Fisherman, and the zoom of the Detailed View is the one of The Lenders of Vraki.
