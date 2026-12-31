# The sound library

- **Sounds are kept in the Atlas** (Deovandski, 2026-12-31: "add sounds of footsteps, wingas flying about (parrots, Brazilian Amazon birds chirps like Bentivi, etc) Trots of éguas, water, etc.", and of Sinoi the Fisherman: "bring over the fx it generates to atlas too so other places uses it"): `sounds/` holds the files, whose they are, and what each place sounds like. The format is in [sounds/README.md](../../sounds/README.md), and the checks are `src/sounds/check.ts`.
  - **No sound without its author, its source and a licence that lets it be passed on.** A new licence is a question for Deovandski. When in doubt, leave the sound out.
  - **Never edit or cut a file that came from another project.** Sinoi's are byte for byte the game's, and change there first (in Sinoi-the-fisherman `tools/sound_gen.py` makes the .ogg files, and `game/tests/export_blips.gd` saves the .wav ones). Copy a changed one again and give it its new `sha256`.
  - **Never bring or make music.** It is Deovandski's.
  - **Where a creature lives is `world/habitats.json`,** and what a road in a town is made of is its layout. Never write either a second time in `sounds/`. A new creature there needs its line in `voices.json`, among the voices, the `silent` or the `untold`: `npm test` says so.
  - **A likeness to a real animal comes from the World Lore's Scientific History or from Deovandski.** Any other is `proposed`. Never copy a recording in because the animal is named here.
  - **The bem-te-vi's call is the Benti's** (Deovandski, 2026-12-31: "when you hear the bem-te-vi call it's from an actual bird"), and a Winga has "the parrot calls". Never give it to another bird. What the Benti looks like is `looks` in `models/creatures.json`.
  - **Never edit `sounds/made/`.** Run `npm run sounds` after a change to `sounds/`, to `world/`, to a layout or to `views/` (CI runs `--check`).
  - **The ids are in the games:** never rename one. Vraki-Wanderer copies the folder and runs nothing.
  - Some of the calls are only in the Behind The Scenes part of the World Lore. They may be in the data, and never in the white paper or in an issue.
