# The official map and the travel rules (world/)

- **`world/` is the one home of the official map's data** (Deovandski, 2026-12-27: "I think that if anything in Json or tied not the actual text, or makes sense to be on the atlas side, it should be move there. That way the HusbandOutWorld repo has the legacy, the novels, the text, while the atlas holds all the "database" like items"). The files, their fields and who reads them are in [world/README.md](../../world/README.md).
  - **HusbandOutWorld's `content/` has a copy of the six files,** brought by its daily workflow (`tools/atlas_data.py` there). Never edit it there, and never write a change into both.
  - **The words stay in HusbandOutWorld.** A number, a name or a region that its World Lore says too changes in both, each in its own pull request: the README lists which. The ruling itself goes into the World Lore Q&A there. The lore wins.
  - **After an edit** run `npm run world`, which makes `paths.json` again and says what doesn't fit. A road, a zone's border and a travel rule all change that list.
  - **A new check** goes in `src/world/check.ts`, with a broken example in `tools/test-world.ts`.
  - **The names, the fields and the ids are in the games.** A new field may come at any time. Changing or removing one means telling the Sinoi the Fisherman and The Lenders of Vraki projects first, and HusbandOutWorld's `tools/` read them too.
  - **What stays in HusbandOutWorld:** data that quotes the books or belongs to one page of its website (families, trivia, fixes, picture texts, translations), and Deovandski's own workbooks and pictures in `Legacy/`.
- **`public/data/` is made from it at each build** and never committed. Code that runs in the browser reads it there.
