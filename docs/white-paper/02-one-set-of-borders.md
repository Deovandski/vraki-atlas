# 02. One set of borders

*Status: decided, 2026-12-24.*

The world map had many layers, and each one had drawn its own borders. This chapter is about replacing 112 outlines with 53 zones, and why nothing on the map draws a border of its own anymore.

![The 53 zones of the Vraki world map in flat colours: greens for forests, tan for open land, browns for highlands, one swamp, and blues for fresh and salt water. The four kingdoms and Forway are marked.](img/2026-12-26-zones.png)

## The problem

Animals, plants, factions, dangers and seas had each been added to the map at a different time. Each layer came with outlines drawn by hand: 112 of them in the end. Put on top of each other, they didn't fit.

- About a tenth of the land lay in two regions at once.
- The same forest had one edge for its animals and another for its bandits.
- A change to a coast had to be made again in every layer, and one was always missed.

Deovandski asked for one zoning under everything: "That way, we establish the zoning and all the structural for fauna, beasts, factions, hash, and everything else on top of the same universal zoning" (2026-12-24).

## What was measured first

Before proposing anything, every outline was laid over every other one, and the overlaps and gaps were counted. That gave a list of places where two layers disagreed, and each one needed a reason to go one way. Where the Nari Mountains and a forest claimed the same ground, for example, the mountains won.

## The result

There were 53 zones, in 39 named regions. Since 2027-01-01 there is a 54th: the lakes in the far south-west were part of the Blood Lakes, and Deovandski made them the Woodland Lakes, lower down and a region of their own.

| Kind of ground | Zones |
|---|---|
| Salt water | 14 |
| Forest | 13 |
| Fresh water | 10 |
| Open land | 8 |
| Highland | 7 |
| Swamp | 1 |

Ten large regions were split, because their two ends differ too much to share one answer. Three pairs were joined, each a piece of land and the water in it. One highland, Endlessboil, became a zone of its own. The pieces have working names, and Deovandski changes them in the editor: "Have the names also be editable on vraki-atlas for me to tweak as needed."

## The rules

1. **Every spot of the map is in exactly one zone.** No gaps, no overlaps.
2. **Neighbours share their border.** It's one line, not two lines that happen to touch. Moving a corner in the editor moves it for both.
3. **A layer never draws.** It says "this zone, this value". Where the Winga nests, how dangerous the ground is and which faction holds it are all lists of zones.
4. **A zone's id never changes,** even when its name does.
5. **History is a value with a date.** The ground stays, and what is true about it changes with the years.

A program checks the first two every time the website is built. It says which corner is wrong and between which zones.

## The two exceptions

Two homes of animals and plants keep an outline of their own, because no set of zones can say them: the coast, which is a thin line along everything, and the fringe of the desert.

## What it changed

The biggest gain came later. The faction history, the climates, the danger levels and the economic regions were all written after the zones, and none of them needed a single new border. Each one is a short list.
