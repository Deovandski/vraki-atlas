# 03. Every town has a layout

*Status: decided, 2026-12-24. Many of the spots are drafts for Deovandski to check.*

A dot on a world map is enough for a story. A game needs to know where the market is. This chapter tells how all 126 towns, villages and unnamed dots got a street plan.

## Starting from the author's map

Deovandski's own tracking map has big round pictures of the cities, with numbers for the famous places and lines for the streets. Those were traced first. For 17 cities, the main streets and the walls are Deovandski's own.

The rest was harder. A village is often one paragraph in the World Lore: what it lives from, which water it's near, one joke about its people. The layout had to take those facts, add the way the road reaches it on the world map, and fill in the rest with the least surprising guess.

Every item in a layout says where it came from. Counted on 2026-12-30:

| Basis | Items | What it means |
|---|---|---|
| Drawn | 910 | On Deovandski's maps and sketches |
| Stated | 287 | Said in the World Lore or the novels |
| Proposed | 4,105 | Claude's suggestion, to check or move |

So more than three in four items are a suggestion. The editor shows them as such, and they become official one at a time.

## 126 places

| Places | How many |
|---|---|
| Cities and kingdoms | 23 |
| Villages with a name | 49 |
| Dots on the map with no name yet | 54 |

The dots without a name are real villages. Nobody has said what they are called. They have a list of their own in the editor, "Places that are currently unnamed", where Deovandski gives them a name when one comes up.

## Only the major roads

The first layouts looked like small towns with a few wide streets. Deovandski corrected that: "all of them are the major roads. so it's actually much bigger city" (2026-12-24).

That changed how a layout is read. It is the skeleton of a town, not the town. The small streets, the yards and the thousands of houses are filled in between the major roads, the way an architect draws a city plan. They are never written in the layout. So a layout stays short enough to edit by hand, and the city still looks full.

## Districts

Three names stood on two old pictures of Sanbi, Sanbi West, Sanbi SouthWest and Sanbi SouthEast, and nothing in the World Lore said what they were. Villages, or parts of the city? Deovandski answered: "these are districts of Sanbi Kingdom", with "Sanbi Central" as a new one "alongside Sanbi East (which also has a village named Sanbi East)" (2026-12-26). So Sanbi has five, and the village keeps its name.

Deovandski asked for districts in the other kingdoms and in Forway too, from the hints in the books and the World Lore. These were proposed, and Deovandski approved them the same day:

| Place | Districts | What they come from |
|---|---|---|
| Forway | Central, North, NorthEast, SouthEast, South, SouthWest, West | The badge line is the border of Central. The books and the World Lore name a southwest and a south; the Lishin Ruins are in the west |
| Tolerideme | North, Alcohol District, Harbor, Central, South | A North Tolerideme, the Alcohol District and a harbor area are in the World Lore |
| Freeish | West, Central, East, Governor State | Deovandski's own drawing circles its villages in three groups, and Governor State is an island |
| Gandew | Low, Mid and High Gandew | Nothing new: its three levels are its districts already |

The borders follow the major roads and the canals, because that is where a person in the street would say that one part ends. Neighbours share every corner, the way [the zones](02-one-set-of-borders.md) do, so moving one border can't open a gap.

## Shops and markets

A town had one market, and what was sold there was left to each game. On 2026-12-30 Deovandski asked "to have physical locations for the different type of markets", taken from Sinoi the Fisherman "alongside common medieval ones like blacksmith": "The idea is so that we establish all those points on the actual map."

There are twenty types now, in one list for every game (`shops/shops.json`):

| From | Types |
|---|---|
| Sinoi the Fisherman | Market, fishmonger, stable, restaurant, Nari Gel shop, tailor, fishing store, camping store, goods store, Steen seller, toy store |
| Deovandski's example | Blacksmith |
| Proposed, and kept by Deovandski on 2026-12-31 | Butcher, baker, cheesemaker, brewer, tanner, paper and ink, herb dryer, wood and stone |

**Which town has which** was worked out, not guessed town by town. The game's shops are where the game has them. A trade goes by [the people who live there](08-four-hundred-thousand-people.md): a town has a butcher when at least four of its people in the sample are butchers.

**Where each one stands** follows from what it is. A fishmonger is near the water, a blacksmith and a stable near a road out of town, and a tanner away from the houses, because of the smell. A program found a free spot for 339 shops. No place that was there before moved, because the games count on those. Two towns were too small: Gandew is cut into a mountain and Waterfall lies between cliffs, so there some of the shops sell on the market square instead.

**A free spot isn't always a good one.** Vraki-Wanderer, which shows the towns in 3D, soon found a butcher in the water and a fishmonger alone in a field, and Deovandski asked for every shop like these to move to "a street among the houses of its own town". So all 339 were measured: how far the water is, how many houses stand around the shop, and how much of the land beside it is fields and woods. 45 of them stood against the water or by themselves, and more had few houses near. The program now looks for a street among the houses first, and 99 shops have moved. Two things came out of it:

- **The shore was drawn twice, and not at the same spot.** A layout has a rough outline of the water, and the picture has the finer shore of the world map. A shop on land in one could be in the water in the other, which is how Endlessfog's butcher got wet. A shop now has to be on land in both.
- **Two more towns are full.** Deltacross lies on small islands, and Tolerideme's houses stand wall to wall between its farms. Six of the trades in each now sell on the market square, so 327 shops have a spot of their own.

The same question was then asked of every other place, and some of them stood in the water too. Three inns of Endlessfog and a lender in Triangle had been put there by the program, so they moved to the shore. In Freeish the outline of the lake had left out Governor State's island, which Deovandski's map shows. And Tastyleaf stands over its swamp on purpose: its places now say that they are on posts, and the great tree that it has roots there.

In the smallest towns a few shops still stand at the edge, right beside the last houses.

![Sanbi's pixel picture, up close: small houses with striped awnings in different colours, each with a square sign beside its door, among the plain blue roofs](img/2026-12-30-shops.png)

*Shops in Sanbi. Each type has its own awning and sign, the same in every town.*

**When are they open?** Whoever walks through a town at night should find the stalls empty. The World Lore had no hours for shops, so Deovandski was asked, and chose one set for every game (2026-12-31):

| What | Open | On Forrday, the day off |
|---|---|---|
| Market stalls and shops | 6:00 to 18:00 | Closed |
| Bakeries | 4:30 to 18:00 | Closed |
| Taverns and restaurants | 10:30 to midnight | Open |
| Inns | Always | Open |

Two towns show how different they are. Tolerideme is "sharp to exact timehunks", and works on Forrday as on any other day, because "they are overworkers". Places like Sanbi are not as punctual.

### Every region has a market culture

At first a shop stood wherever the town had a good spot for it, and every town was laid out the same way. On 2026-12-31 Deovandski said how the regions differ, in answers to questions of Sinoi the Fisherman, and that "Cities will follow the culture of the region they are in":

| Region | In Deovandski's words | On the map |
|---|---|---|
| Tolerideme | "a very clear separation between business and housing. They are very strict with zoning like America." | One central market with every stall, and the shops around it. In Tolerideme itself no house stands among them |
| Sanbi | "group of markets, like fish related market, food related market etc." | Four groups of shops, side by side: fish, food, road and craft, and home |
| Gandew | "all in the middle region so it sits somewhere in between Tolerideme and Sanbi" | All shops in the middle of town. In Gandew itself, on the middle terrace |
| Freeish | "will not have a central market" | No market square, and no two shops of a kind side by side |
| Forway | "a mixture of cultures, pending for individual stores like Freeish" | A market square, and each shop by itself |

![Four towns with a coloured mark on every shop. Sanbi has four clusters, each in a colour of its own. Tolerideme's shops stand together on the bare neck of land in the north, away from the houses. Flatland's stand in one belt beside its market. Freeish's are spread over the whole town.](img/2026-12-31-market-cultures.png)

*Four ways to lay out the same shops. Blue is fish, yellow food, orange road and craft, and pink home. White is the market square.*

Which shops make a group is the proposal of the Sinoi the Fisherman project, and so is the distance of 48 units within which shops count as one market. Of 50 towns with shops, 24 went against their culture and were laid out again.

**Tolerideme had to be zoned.** Its island is full of houses and farms, so there was no ground where a market could stand by itself. The neck of land in the north has room, and every wagon comes in there. It is a business quarter now, with no houses.

**Three towns lost shops by it.** Gandew's middle terrace is narrow and has room for two shops besides its market. All the others sell at the market there, and nine do in Tolerideme. In Deltacross and Sweetlake a few trades found no spot among the houses that was theirs alone. Without a market square, whoever makes these goods sells them at their own door.

None of the new shops has a name: names are Deovandski's. All the spots, and the looks, are proposals until Deovandski has seen them.

## How large is it?

A map drawn by hand has no size in metres, but a game that one walks through needs one. For most towns it is worked out from the people: 150 of them to a hectare of the streets that are drawn. Six places have too little drawn for that, or nothing at all, and Vraki-Wanderer, the 3D walk, had to leave them out. Each now has an estimate, and says where it comes from:

- **Aldemeri** is a bit larger than the Lishin Ruins, as Deovandski said (2026-12-24). Counting its people would have made it smaller.
- **Bahyum** is measured by its watchtowers. They are 8 metres across, as the towers of Sanbi Castle were when Bahyum was measured. Those have been 10 since 2026-12-31, and Bahyum stays as it is.
- **Cruro** and **Fuhrair** go by their people, counted over the land they live on.
- **Endlessboil** has nothing to measure, so it has the size of Endlessfog, its neighbour.
- **Hifuna** is one camp, about as large as a village of 15 houses.

All six are proposals.

## How high is it?

Gandew's three terraces and Waterfall's two halves lie one above the other. The picture always showed that, but only the picture knew it: in the layout they were outlines side by side. On 2026-12-31 Deovandski said yes to writing the heights down, so each level now says how many metres it is above the lowest ground of its town.

- **Waterfall** needed no guess, because its height follows from the World Lore.
- **Gandew** has a World Lore that says it in words, not in metres. So its three numbers are proposals.

Every place of the two towns also says which level it stands on. One doesn't: Waterfall's Halfway Inn, which hangs between the two.

## Why the big cities have no list of houses

The villages have every house in their layout, with an id. The big cities have none, because their thousands of houses are filled in by the picture. A list of them was asked for once, so that a shop in The Lenders of Vraki would stay where it is when a street is redrawn. The [shops](#shops-and-markets) came first and solved it: each has an id and a spot of its own, and that game now stands its shops there. So the houses stay out of the layouts of the cities until a game needs them (Deovandski's yes, 2026-12-31).

## Questions the drawing raised

Drawing a place shows what the words left open. Some that came up:

- **Where is Sanbi's fish gutting district?** The map had it in the west, the novel in the east. The published novel won.
- **What do people in Midridge fish in,** when the map shows no water beside them? In the lakes to the west, Deovandski answered, so the village now has a way there.
- **What is the black ring around the Moody Castle,** which is Bahyum Castle? A road with barriers, "warzone protection like the north-south division in Korea".

- **Do Flatland's two famous bathhouses share one spot?** No. OutBalls and InBalls now have one each, and "face each other", as Deovandski asked (2026-12-31). The men's has a blue roof and the women's a pink one, each on its own hill, with a lane between them. Whether they share a hill was left open at first. Later the same day it was settled, about the walk: "we could put each one in a different hill" (Deovandski, 2026-12-31).

![Flatland's pixel picture, up close: a bathhouse with a blue roof on a hill, and straight below it one with a pink roof, seen from behind, with a narrow lane between them.](img/2026-12-31-bathhouses.png)

Each question and its answer is kept word for word in the World Lore's own list of questions, so the reason isn't lost.

## Schools that look like Forway

Forway has nine specialized schools, and the pictures drew them like any other large house: white walls, and a roof in any colour. The 3D walk did better, and asked Deovandski whether its schools looked right. They do, he answered, but they "should be more" in Forway's own architecture, which the Atlas "needs to officially do" (2026-12-31).

The lore already says what that architecture is. Forway is gothic, "like the Addams Family", black with red corners, and its corners are always hard. How a public building of that kind looks is in an illustration by Mitsukiven and Feiourm, which shows an embassy by day: black brick in steps, flat tops with battlements, and dark bands. So the schools are small relatives of that embassy now.

![The schools of Forway in its pixel picture, before on the left and now on the right. Before, nine houses with white or sand-coloured walls and roofs in all colours. Now nine black buildings with red corners and battlements, each with a smaller storey on top.](img/2027-01-01-forway-schools.png)

The same facts are in a short list for the games, each with its source, because a game that builds in 3D can't use a picture. The style is the lore's, and the steps and the battlements come from the illustration. That a school has two storeys is a guess. What the ordinary houses of Forway look like isn't said anywhere, so the list doesn't speak of them, and the picture leaves them as they were.

## Why the format is so plain

A layout is a text file with one item on each line: a street, a gate, a building, a name. That has two advantages. Two people can change the same town at the same time without getting in each other's way. And everything after this chapter is made from these files by a program, so changing a street is all it takes to change the picture, the walking map and the game.
