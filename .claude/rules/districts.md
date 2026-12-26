# Districts

- **The districts of the kingdoms and of Forway** (Deovandski, 2026-12-26: "these are districts of Sanbi Kingdom. Implement that into the map. Sanbi Central would be a new district alongside Sanbi East (which also has a village named Sanbi East)", and "Propose district layers on other kingdoms as well and forway"): items of the kind `district` in `districts` of `drafts/layouts/<town>.json`. Gandew's three `level`s are its districts, so it has no others.
  - **Sanbi's five names are Deovandski's.** Their borders are Claude's. The districts of Forway, Tolerideme and Freeish are Claude's proposals, approved by Deovandski on 2026-12-26. A new one is `proposed` until Deovandski rules on it, and only then does it go into HusbandOutWorld's World Lore.
  - **Neighbours share every corner,** as the zones do: `src/atlas/districts.ts` finds an overlap or a corner that one of them lacks, and `npm test` runs it on every town. Forway Central is the ground inside the badge line and shares all of its corners.
  - **The village Sanbi East is not the district.** Never join the two.
  - They are never drawn in the city views, and HusbandOutWorld's Districts layer reads them from the layouts it copies.
