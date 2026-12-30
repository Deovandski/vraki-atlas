# The roads inside a town

- **A road can say how wide it is and what it is made of** (Deovandski, 2026-12-30: each road's type is stored, and its width, so that a walk can show the bigger and smaller ones): `width` in metres and `surface` on a way in `drafts/layouts/<town>.json`. The format is in [drafts/layouts/README.md](../../drafts/layouts/README.md), and `src/atlas/town-roads.ts` has the list of surfaces and the check. Vraki-Wanderer reads both, so never rename a surface.
  - **Of the cities, only Sanbi has them** (many villages have widths, all proposed). A town that nobody has described goes without: never fill one in with a guess that isn't marked `proposed`.
  - **Sanbi's fountain is right in front of the castle's main door, and a road goes around the castle, with bigger and smaller roads leaving it** (Deovandski, 2026-12-30). The widths (6 metres and 3), the six directions, how far away the fountain is and the stones farther out are proposals.
  - **Around the castle, work in metres.** The city view draws the castle several times larger than life, so nothing can be measured in the picture. `tools/test-town-roads.ts` compares the road with the wall's real size. A unit of Sanbi's layout is 26.9 metres, so a spot that is off by one is a street away.
  - **The fountain's spot is written twice,** in the layout and in `world/world-map.json`. The same test compares them.
  - **In the picture, whatever stands in front of a castle's gate stays there,** and its neighbours make room (`spread()` in `src/atlas/pixel/view.ts`).
