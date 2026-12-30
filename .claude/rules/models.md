# 3D models and furniture

- **3D models** (asked by Deovandski, 2026-12-30: the Atlas stores 3D models or something of the sort, for a better pipeline to the Wanderer, and anything factual lives in the Atlas and nowhere else): `models/` says what a thing looks like and what stands where. The format is in [models/README.md](../../models/README.md), and the checks are `src/models/check.ts`.
  - **The pipeline comes first, and the inside of Sanbi Castle later** (Deovandski, 2026-12-30). The furniture of the castle's pictures is still only in `src/atlas/pixel/castle.ts`. When it moves to `models/places/`, the picture is drawn from there, so that it stands in one place.
  - **Never edit `models/made/`.** Run `npm run models`, look at the picture it writes, and commit it (CI runs `--check`). A model made by hand goes in `models/by-hand/` and wins.
  - **Every part and every thing says its `basis` and `source`,** as in a layout. What a picture doesn't show is `proposed`. Never copy a stock photo or a file of the illustrators here.
  - **A size in metres is written once.** A length of a building is a line of `measures` in `drafts/sides.json`, and the scale of its views is worked out from it. Sanbi Castle's house is 40 metres long (Deovandski, 2026-12-30). Its floors of 4 metres are an estimate.
  - **How a town's houses stand is `models/houses.json`** (Sanbi and Tolerideme from Deovandski, 2026-12-30). A town with nothing told isn't there: never fill it in with a guess. The city views don't follow it yet.
  - **Vraki-Wanderer copies the files once a day and runs nothing.** It counts on the ids, the folders, the axes and `format`. Its code is Claude Duet's: never change it from here, and tell that project before any of these changes.
  - **No `Math.random` and no date:** the same shape gives the same bytes.
