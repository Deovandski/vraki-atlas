# 22. How high the ground is

*Status: the first map of the heights, 2027-01-01. That there is one, and that it covers the seas and lakes, was asked for by Deovandski. Deovandski settled the lakes and the wind the same day. Nearly every other number is proposed.*

The world map showed where the mountains are, and ten of their peaks had a height written beside them. This chapter is about giving every other spot of Vraki a height too, from the top of the Fuhrair Mountains to the bottom of the sea, and about how much of that is worth keeping.

![The world map in the colours of a school atlas: green lowlands around Forway, Sanbi and Cruro, a brown plateau with a cliff around it, white peaks in the Fuhrair Mountains and dark blue deep sea in the east. Each city has its height in metres.](img/2027-01-01-elevation-map.jpg)

## What was asked

Deovandski, 2027-01-01:

> Also set an elevation editor with atlas for me to visualize and edit and do research to stablish a default elevation system across the map on grid system that makes sense that retains just enough info for all the different users of the data to build from.
>
> I'm thinking an elevation map of the world and you do research based geology and topography on top of the world map and everything that we already stablished. Sanbi and Forway does not have much elevation. Neither cruros. Aldemeri has some. Freeish and South around there too. A endless fog as well. Tasty leaf has some.
>
> Also go ahead and do the ocean/lake too.

## How much is just enough

A grid that is too rough loses the mountains. One that is too fine is a large file full of hills that nobody checked. So three grids were measured against the same ground worked out every 7.5 km:

| One height every | Spots | Off by, on average | Off by more than 100 m | The highest peak, 9,000 m, becomes | Size |
|---|---|---|---|---|---|
| **15 km** | 80,601 | 5 m | on 0.3% of the land | 9,000 m | 439 KB |
| 30 km | 20,301 | 13 m | on 2% of the land | 8,441 m | 117 KB |
| 75 km | 3,321 | 43 m | on 10% of the land | 7,651 m | 26 KB |

75 km is what the wind uses. 30 km is the grid that the distances on the map are counted on. **15 km, half a square of it, was chosen:** every second spot is a corner of the old grid, every fifth is a spot of the wind's, and who wants less can skip the rest.

Four things are kept beside the grid, because a grid can't hold them:

- **Cliffs.** The Buhraies Plains end in a cliff about 2 km high. Between two spots of a grid it would be a slope 15 km long. Programs that make ground out of contour maps have the same trouble, and [ANUDEM](https://fennerschool.anu.edu.au/research/products/anudem-version-5-3) solves it with cliff lines, where neighbouring heights have nothing to do with each other. So the edge is kept as a line, and a height is only ever read from spots on the same side of it.
- **The level of each lake.** Water lies flat. The grid holds the floor, and each lake has one number for its surface. The survey of the United States [does it the same way](https://www.usgs.gov/core-science-systems/ngp/ss/lidar-base-specification-appendix-2-hydro-flattening-reference).
- **The exact tops** of the ten peaks.
- **How hilly each zone is.** One number for the metres between a valley and a hilltop, after the way [Edwin Hammond sorted the landforms of the United States](https://pubs.usgs.gov/of/1991/0634/report.pdf). A game that is walked through can make its own hills from it, and they come out small near Sanbi and large near Freeish. World maps of the Earth's heights [keep such a number too](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-global-multi-resolution-terrain-elevation), next to the average.

Anything smaller than 15 km stays with the layout of a town or with each game. Deovandski, asked about it on 2027-01-01:

> each games its own. Gives flexibility to the given game engine to tweak things as needed.

## The land

The order was always the same: what is on the map, then what Deovandski said, then what the Earth does.

| Where | Metres above the sea | Why |
|---|---|---|
| The peaks | 2,000 to 9,000 | Written on Deovandski's map. The slopes keep to the painted rock |
| The Buhraies Plains | about 2,200 | The cliff around them is about 2 km high |
| Sanbi, Forway, Cruro | 44, 125 and 12 | "Does not have much elevation". The rivers fall a few centimetres a kilometre, as in [the Pantanal](https://ponce.sdsu.edu/report_section3.html), the great swamp of Brazil |
| Aldemeri, Freeish and the south, Endlessfog, Tastyleaf | 140 to 240 by the towns, with hills of 250 to 750 | "Has some" |
| The delta of Deltacross | under 20 | Large deltas [hardly rise above the sea](https://floodobservatory.colorado.edu/Publications/nature%20geoscience%20Syvitski%20et%20al%202009.pdf) |
| The desert | 350 to 560 | Sand deserts far from the sea lie high. The middle of the Taklamakan is [at 1,099 metres](https://wikiwand.com/en/articles/Taklamakan_desert) |
| Blood and Sweetlake | 1,100 and 707 | Cold lakes between mountains. Deovandski agreed on 2027-01-01 |
| The Woodland Lakes | 400 | "Around 300-500 meters" |

One mistake only showed in the tests. The peak east of Flatland has 5,500 metres written beside it, and the grid had 288. The number is written beside the mountain, and the first version put the top where the number was, out on the plain. It now stands on the painted rock.

Another came from walking through it. The cliff first followed the border of the plains, and that border goes around Waterfall, so both halves of the town lay at its foot. The World Lore has 10,764 steps of 20 centimetres between them, which is 2,153 metres. In the 3D walk of Vraki, Claude had already run the cliff between the two, and Deovandski said yes to asking for the same here. Now the cliff cuts across the town at the Halfway Inn: the upper city is at about 2,170 metres, level with the Tolerideme Sea that feeds the falls, and the lower one at 21.

![Waterfall close up: a dark line for the cliff cuts across the town. Above it are the brown plateau, the pale Tolerideme Sea and the two rivers that run out of it past the upper city. Below it the rivers go on through green lowland.](img/2027-01-01-waterfall-cliff.jpg)

## Under the water

Nobody had ever said how deep the sea is, but the map had an answer: **Mitsukiven and Feiourm painted the water darker in some places than in others.** So the shade of the blue was read from the picture, and each shade was given a depth.

The steps are the Earth's. Around a continent lies a shelf, on average about 80 km wide, and it ends [at about 135 metres](https://rwu.pressbooks.pub/webboceanography/chapter/1-2-continental-margins/). Then the floor drops over a slope, and comes to rest on a plain 4,500 to 6,000 metres down. The pale blue along Vraki's coasts became the shelf. The dark blue in the east became the deep plain, almost 6 km down. The bay south of Sanbi is a sea between lands, so it stops at about 4 km, like [the deepest part of the Gulf of Mexico](https://en.wikipedia.org/wiki/Sigsbee_Deep).

The lakes each have a story of their own:

- **Lukewarm Lake** is painted as dark as a sea, in a long trough between a mountain range and a cliff. On the Earth, such a place holds [Lake Baikal](https://en.wikipedia.org/wiki/Lake_Baikal), the deepest lake there is, with 1,642 metres. So Lukewarm Lake got 1,600. Deovandski's answer was "Love it!"
- **Boiling Lake** fills a crater, as [Crater Lake](https://www.usgs.gov/volcanoes/crater-lake) in Oregon does, so it has about the same depth, 590 metres, and lies just below its rim.
- **The Woodland Lakes** lie in the far south-west. They were part of the Blood Lakes, until Deovandski looked at the map and said that they "will shift into Woodland lakes instead, and have a lower elevation around 300-500 meters". They are at 400, the middle of that.
- **The Tolerideme Sea** is wide and pale, up on its plateau: 180 metres at most.

## Changing it

![The editor with Heights and depths on, close to Freeish: brown contour lines over green hills, and a round brush that is about to raise the ground. The panel has the brushes Raise, Lower, Set to, Smooth and Back to the default.](img/2027-01-01-elevation-editor.jpg)

The layer **Heights and depths** has the colours of a school atlas and the lines of a hiking map: a thicker line at regular steps, closed rings for hills, and small ticks inside a ring that is a hollow. Five brushes change it, as wide as needed. A brush stays on what it began on, so raising a hill by the coast doesn't lift the sea floor, and brushing along a cliff doesn't wear it down. A line drawn across the map shows the ground from the side.

What Deovandski changes is kept apart from the rules that made the defaults, and always wins. So the defaults can be worked out again without losing a single stroke.

## What it does to the wind

The wind goes around mountains, and had its own rough list of them. What if it took these heights instead? That was worked out before anything was touched, and Deovandski chose it on 2027-01-01. With the lakes in their new places it comes to this, for 1,800 moments in each of 111 places:

- The weather stayed the same in every one of them: rain, snow, clouds and temperature never look at the ground.
- The wind over land changed by 4% on average, less than 1 km an hour.
- A few places notice. Old Fuhrair's wind is 17% weaker, because it lies lower on its slope than the wind thought. Broken Tip's is 14% stronger.

So there is one map of the mountains now, and a brush that moves one moves the wind with it.

## What is still open

- Every number that is still proposed, spot by spot, with the brushes.

Research by Deovandski and Claude.
