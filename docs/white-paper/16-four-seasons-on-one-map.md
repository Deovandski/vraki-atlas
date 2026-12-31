# 16. Four seasons on one map

*Status: decided, 2026-12-26.*

The world map was painted in summer, and it was summer there all year. This chapter is about giving it the other three seasons without painting it three more times, and about how one turns into the next.

**Who made what:** the original world map was drawn by Mitsukiven and Feiourm. On top of it, AI only changed the map's own layers, to add the seasons and above all the transition between them. No image model was used.

## What was asked

Deovandski asked for "a filter or something that we could use on the world map itself to help shift the colors and be able to deal with the seasons", and if that didn't look good, for a map of each season (2026-12-26). In the end the map should "have the four seasons of world map and be able to transition between them".

## Three ways to do it

All three were built and put side by side on the real map.

- **One filter over everything.** Turn the greens towards orange and the picture looks like fall. It also turns the sea, the cliffs and the roofs, and it can't make snow or a bare tree.
- **A filter that knows what it's looking at.** With a second picture that says "tree, grass, water, stone", only the plants change. That looks right for the colours. But a leaf that falls has to show what was behind it, and a flat picture has nothing behind it.
- **The painting's own layers.** The map by Mitsukiven and Feiourm was painted in layers, and the ground goes on under every forest. So a tree can really lose its leaves.

Deovandski remembered that the trees were a brush, not single trees. They are: all the large pines were stamped with three brushes on one layer. Finding the three stamps in the paint again gave back 1,019 single trees, and each of them can now turn on its own day.

![The middle of the world map in spring, summer, fall and winter](img/2026-12-26-seasons.webp)

## Why not just four pictures

Four finished pictures would have been the shortest way: export the map once per season and swap them. But a swap is a jump. Leaves don't change on one evening everywhere, and there are many days on which a map should be neither summer nor fall.

Deovandski's reason for doing it from the layers was to prepare the map for transitions in code and let it have many states, which is easier than putting out a finished picture for each. So what is kept is small: three seasons, one snowy day, and one picture that isn't meant to be looked at, with a number for every tree. Out of those five come every day of the year, any amount of snow anywhere, and a turn that can be as fast or as slow as a game needs.

## What the first try got wrong

Spring came out too bright, with flowers everywhere and green paint on the cliffs. Deovandski turned it around: spring isn't a season with its own colours, it's the way back. Leaves turn orange and fall, and "those trees in the spring will start to grow leaves, but not be at full blown yet, and only be there in the summer". The ground lies "between winter and summer", and cliffs and mountains stay stone.

## Winter in the desert

A desert isn't hot all year. The weather of chapter 11 says how it goes here: on a winter day it is about 23 °C at noon and 6 °C at midnight, with some fifteen nights of frost and a day or two of snow in a year.

That's close to what happens on Earth. In January 2018 snow fell on the Sahara. It covered the dry mountaintops and the crests of the tall dunes, and [much of it melted within a day](https://science.nasa.gov/earth/earth-observatory/a-dusting-of-white-in-the-sahara-91556). In the Tarim Basin in China, pictures from space show [the river valleys dry and brown in January, and green in August](https://science.nasa.gov/earth/earth-observatory/winter-and-summer-in-the-tarim-basin-51678/).

So the sand gets paler and cooler in winter, the scrub and the oases go brown, and after a rare night of snow there is a thin veil that is gone by noon.

## Where it's always warm

Endlessfog has Singapore's weather (chapter 11), so it has no winter and no snow. But trees lose their leaves in Singapore too. The sea almond there [turns a striking red before its leaves fall](https://nparks.gov.sg/nparksbuzz/apr-issue-2022/main-feature/colouring-our-shores-and-streets), twice a year, with no cold to tell it when. So on Endlessfog a tree here and there turns and gets thin, and the island as a whole stays green.

## Snow isn't a season

A winter day in the lowlands is about 10 °C. A map that's white from the first day of winter to the last would be wrong. So winter is brown and bare, and snow is weather: it lies where it snowed in the last days and it was too cold to melt. The mountains are white for long stretches, also in spring and fall, and the forests only in a cold spell. Deovandski agreed: "for this continent it doesn't make sense to be completely snowy".

The large pines keep their green in fall, as pines do, and the leafy trees between them turn. Deovandski liked that it "does add a good variety".

This needs no memory, as with everything else on the map. The Atlas looks at the last five days of weather and adds up what fell and what melted.

## The towns

The towns on the map are pixel art, drawn in summer, and more than half of each picture is grass and trees. On a winter map they were bright green squares. Drawing each of them four more times would work, until somebody paints a season anew and none of them fit any longer.

So the build measures the map instead: what became of the greens around this spot? Each town's own greens then go to the same colour. Streets and roofs stay as they were.

That was good from far away. From close by, a town in winter had grey-green trees in full leaf, and no snow on its roofs.

The towns are drawn by a program from their street plans (chapter 4), and that made a better way possible. The program now paints five pictures at once: every dot that it sets in the summer picture is also set in spring, fall, winter and snow, in that season's colour. A tree is drawn a second time where it has to be bare. Nothing moves, so the places, the doors and the ways on foot are the same all year, and the summer picture is the same as before, dot for dot. A whole year takes about a second, not five times as long as one picture.

It also answers the question that Deovandski asked: should the seasons wait until the map and the towns match? They don't have to. The seasons come from the same street plan, so a street that is moved today is moved in all of them.

![Sanbi, Tolerideme, Hifuna and Endlessfog in spring, summer, fall, winter and snow](img/2026-12-27-town-seasons.webp)

The seasons differ by place, as on the map around them. Sanbi's trees turn orange and fall. The redtrees of the Wood People go deep red and then fade. The desert only gets a veil of snow, and Endlessfog gets none. The pink fields of Domar Carbey around Tolerideme are green in spring and stubble in winter. The lore didn't say how that crop goes through the year, so it began as a proposal, and Deovandski made it official on December 30, 2026.

For now only the Atlas shows these. The final pictures of the towns will be painted by the illustrators in summer, and their other seasons can come from that painting as the map's did. That only works if a town is painted in layers, with the ground whole under the trees: a flat picture has nothing to show behind a leaf that fell.

## What the games get

The pictures, the days and the steps are copied to HusbandOutWorld, which publishes them for every game and website of the project. The steps are there for Godot and for the web, with 180 worked examples to test any other version against. Snow is the one thing that each game brings itself, from its own weather, until the weather of chapter 11 is official.

At first the plan was that new illustrations would take the place of the generated seasons. After seeing the map turn, Deovandski didn't think that they were needed. The door stays open: a painted season would slip into the same place, and the turns, the snow and the towns would follow it by themselves.
