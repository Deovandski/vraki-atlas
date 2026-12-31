---
title: Sounds
order: 138
group: world
summary: The sound library that every game can use, and which animals, ground and water one hears in each place.
chart:
  title: What does somebody hear in a forest at dawn?
  steps:
    - { kind: store, icon: "🗺️", title: "The map", text: "which creatures live in this zone", code: "world/habitats.json" }
    - { kind: store, icon: "🦜", title: "The voices", text: "what each one sounds like, and when", code: "sounds/voices.json" }
    - { icon: "👂", title: "Both are put together", text: "for each kingdom, zone and town", code: "npm run sounds" }
    - { kind: decision, title: "Is there a sound for the call?", branches: [
        { label: "Yes", steps: [{ kind: end, title: "The game plays it", text: "and keeps to its licence" }] },
        { label: "Not yet", steps: [{ kind: warn, title: "The game knows what to look for", text: "the real animal it is like" }] } ] }
sheet:
  reads: "`sounds/`, `world/`, the layouts in `drafts/layouts/`, and how much of a town's picture in `views/` is water"
  writes: "`sounds/made/heard.json`"
  checked: "`npm run sounds -- --check` and `tools/test-sounds.ts`"
  code: ["sounds/README.md", "src/sounds/check.ts", "src/sounds/heard.ts", "tools/sounds.ts", "tools/data/steps/sounds.ts"]
why:
  - { what: "One library for every game", because: "Deovandski, 2026-12-31, about the effects of Sinoi the Fisherman: “bring over the fx it generates to atlas too so other places uses it”." }
  - { what: "Every sound names its author and its licence", because: "A sound that is passed on from game to game soon loses the note that came with it. Here it is in the same line as the file, and the check stops when it is missing.", guess: true }
  - { what: "The facts stand apart from the files", because: "What a Winga sounds like stays true when a better recording arrives. And a place can be described before there is a sound for it.", guess: true }
papers: [what-vraki-sounds-like]
---

The library is a list with one line for each sound: what one hears, how long it lasts, where it came from, whose it is and what one may do with it. The first ones are the effects of Sinoi the Fisherman, which a program makes out of numbers, without any recording. The check compares the fingerprint and the length of every file with its line.

Beside it are three lists of facts. The voices say which calls each creature has, at which hours and in which seasons, how far they carry, and which real animal to listen to. The ground says what a road is made of and how a foot, a hoof and a wheel sound on it. The water says where one hears waves, a river or a fountain.

Where a creature lives is on the map already, so the voices don't repeat it. A program puts the two together, because some games copy the files and run nothing of the Atlas. When a creature moves on the map, its voice moves with it.
