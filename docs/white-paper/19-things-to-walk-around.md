# 19. Things to walk around

*Status: the order is decided, and so is what to add, 2026-12-30. The format, the sizes of the houses, the widths of the roads, how a Big Winga flies and where the guards stand are proposed.*

The Atlas draws its towns from above. A game where somebody walks through them needs to know more: how large a thing is, what its back looks like, and which way it faces. This chapter is about how the Atlas came to keep that, beginning with a fountain.

![The fountain in front of Sanbi's castle as a 3D model, seen from its front and from its side: a round basin of blue stone with a large pale blue fish in the middle, water falling from its mouth, and a grey figure of a person beside it for scale.](img/2026-12-30-fountain.png)

## What was asked

Vraki-Wanderer is a walk through Vraki, seen through the eyes of whoever plays it. It takes everything it shows from a copy of the Atlas. But the Atlas had never needed a third dimension, so the Wanderer made up whatever was missing. The fountain in front of Sanbi's castle was wrong, and so were some things inside the castle.

Deovandski asked for the Atlas to store 3D models, or something of the sort, with one rule: anything factual lives in the Atlas and nowhere else (2026-12-30). The way the two pass things on comes first, and the corrections inside the castle come after it.

## What was missing

- **Shapes.** The Atlas had a picture of a fountain, 15 dots wide and the same in every town. In volume 1 this one has the statue of a large Sanbi fish in its middle.
- **Furniture.** The rooms of the castle were data, with an outline and a name. The beds and tables in them were only in the program that draws the picture, where no game can read them. So the Wanderer guessed.
- **Sizes.** No building had a size in metres. The Wanderer had to choose one, and its castle came out 68 metres long.

## Files, or a description?

There were two ways to keep a shape, and each has something the other lacks.

| | A model file | A description in words and numbers |
|---|---|---|
| Any game can open it | Yes | Only one that learns to read it |
| It says where each part comes from | No | Yes |
| A change can be read in a pull request | No | Yes, a line at a time |
| Somebody can make it in a 3D program | Yes | No |

So the Atlas keeps both, and only one of them is written. The description is the source: each part has a size in metres, a colour, and the place where it was found. A program makes the model file from it, the same one each time, with a picture beside it. When somebody makes a better one by hand, that file takes its place, as with the pictures of the towns ([chapter 4](04-towns-from-above.md)).

A second list says what stands where. A fountain stands at a spot of its town, by the id that the spot always had. A bed stands in a room, with its size, and with the way its front looks. A room can be marked as told: then all of it is known, and a game adds nothing of its own.

## Measuring a fountain

Mitsukiven and Feiourm drew the fountain twice in volume 1. The people around it are the ruler. The head of the fish is about 1.2 metres wide, its top is about 1.9 metres over the street, and the basin comes up to an adult's waist. Three whiskers curl up from the head, and water falls from the mouth.

Neither picture shows the body, or both ends of the basin. The body follows the illustration of the fish itself, and the basin's width is a guess. The file says so, part by part: what was drawn is marked as drawn, and the rest as proposed.

## One length gives all the others

A size in metres is written down once. Deovandski gave the castle's: its house is 40 metres long (2026-12-30). The Atlas knows where that house begins and ends on the picture of the grounds and on both floor plans. From the one number it works out how large everything else on those pictures is. A tower came out at 8 metres across.

How high a floor is can't be read from a plan. The illustrations suggested 4 metres. Deovandski confirmed both that and the towers the same day: "Makes sense". The towers became 10 metres wide a day later, for their stairs (below).

## The rooms of the castle

The furniture of the two floors was compared, piece by piece, with Deovandski's floor plans, the novels and their illustrations. A good part of it was wrong. The dining room has two long tables from east to west, with a couch at its west end. The drinking parlor has a bar, a dartboard and a fireplace. The two offices have no door between them, and neither do the kitchen and the parlor.

All of it is now a list, 107 things long, and each one says whether a picture shows it. The Atlas's own picture of the floors is drawn from that list. So there is no second place where a table could stand somewhere else.

![The second floor of Sanbi Castle from above, drawn from the list: two long red tables with golden chairs in the dining room on the west side, the stairs in the middle, and the two offices on the east side, with blue bookshelves, desks and couches.](../../views/sides/pixel/sanbi-castle-2.png)

## How a town builds

Between the named houses there are hundreds that nobody will ever name. A game fills those streets by itself, and for that it needs to know the habits of the town.

- **In Sanbi** the houses are a bit disorganized. Near the castle they are usually three storeys tall and stand wall to wall. Farther from the center they go down to one or two storeys.
- **In Tolerideme** they are strictly organized, and packed almost down to the millimeter. They are about five floors tall and nearly identical.

Being strictly organized holds for the whole kingdom of Tolerideme, villages included. The World Lore says that each village under its protection acts like an extended version of it, and names them: fourteen, from Tobame to Totame. Bahyum and Waterfall lie in the same region, but they aren't part of it. The five floors stay in the city, whose houses are glued together as in a Greek village. The villages have "smaller houses" (Deovandski, 2026-12-30). They are 5 to 6 metres wide. That they have one floor or two is an estimate.

The maps of those villages were older than that rule, and drew houses of 9 to 13 metres. So whoever walked through one found larger houses there than in the city. Deovandski had them redrawn. Each house stands where it stood along its road, but within a village all are the same size now, with their fronts in one line, as the strict order of the kingdom asks for.

How large a house is stands nowhere. The one thing to measure is an old sketch by Deovandski of a home with a single room. Next to its bed, the home is about 5 metres wide and a bit less deep. The list starts from there: 5 to 10 metres wide in Sanbi, where no two houses have to be alike, and 7 in Tolerideme, where they nearly are. A storey is 3 metres high. Those began as estimates, and Deovandski confirmed them. How deep a house is still is one.

In the Atlas's own picture of Sanbi, every roof was blue. The World Lore says orange or blue, and an illustration in volume 1 shows them side by side, so now half of them are orange.

The five floors, the "nearly identical" and Sanbi's wall to wall were in the World Lore already. The rest came from Deovandski on 2026-12-30. Where near the castle ends was not said, so the list doesn't say it either.

## The road around the castle

On the first walk through Sanbi, the fountain stood 54 metres to the side of the castle's gate. It belongs right in front of it (Deovandski, 2026-12-30). On the world map the mistake was two dots wide. One dot there is about 27 metres of Sanbi, so what looks close enough from above is a street away on foot. The fountain now stands straight in front of the gate.

There was no road around the castle either, and there should be one, with bigger and smaller roads that go off in different directions (Deovandski, 2026-12-30). The World Lore has a sketch of that corner, and the novels walk through it:

- **The sketch** has a full road around the wall, the fountain in the middle of a crossing in front of the gate, a full road going north from it, and two of half the size to the north-west and the north-east.
- **Volume 1** calls the place in front of the gate a large roundabout, with a large fountain in the middle.
- **Volume 2** goes around the wall in a carriage. Past the first side road comes a second one, straight and as large as the road around the castle. It leads east.

![A plan of the castle's surroundings, to scale. A road goes around the oval wall. In front of the gate, to the north, it meets a roundabout with the fountain in the middle. Three wide roads leave to the north, the east and the south, and three narrow ones to the north-west, the north-east and the west. A row of street lamps runs down the middle of the wide roads.](img/2026-12-30-roads-around-sanbi-castle.png)

**How wide they are** comes from the sketch. Where its castle is 40 metres long, a full road is about 6 metres wide, and so half a road is 3. Every main street in Sanbi has the first width now, and every smaller street the second.

**What they are made of** is in two illustrations by Mitsukiven and Feiourm: large flat stones, no two alike, in grey mortar. One shows the fountain and the other the castle's gate. That the rest of Sanbi looks the same is a guess, and the Atlas marks each road as drawn or as a guess.

## Lamps in the middle of the street

In volume 2 a carriage goes around the castle and avoids "even the sturdy-looking brick fost lamp that littered the middle of the streets, equally spaced out from one another". On the next road, each post is "surrounded by a small garden of bluish flowers".

![A street lamp beside a person of 1.7 metres: a square post of red brick, nearly three metres high with the white lamp on top, in a round bed of blue flowers.](img/2026-12-30-street-lamp.png)

**How far apart** isn't written anywhere in the World Lore or the three volumes. But the sketch of the fountain has a row of dots down the middle of both full roads, and none on the half-size ones. Nothing beside them says what they are. They fit what the volume says, so they are read as the lamps here. With the castle at 40 metres, the dots are between 4 and 5.5 metres apart, and mostly 5.

That was tried first. But 2,400 posts in rows looked like a brick wall from far away in the walk, so Deovandski chose 15 metres.

**Where each one stands** is worked out from the roads: about every 15 metres, always equally far apart, and none where another road crosses, so that a carriage can turn. One street follows the edge of the bay down to the harbour, and on the world map its last stretch lies in the water. The lamps there are left out. Only the road around the castle and the one to the east are named in the volume, and the one to the north is in the sketch. That every wide road of the city has them is a guess. No illustration shows a post, so its height, its red bricks and the size of its garden are guesses too.

## A picture and a list

In the Atlas's picture of the town the road around the castle was there already, because the drawing program puts one around every castle. But the program draws the castle several times too large, so that one can see it. A picture like that can't tell a game where to walk, and a list in metres can.

## A white lamp by the door

Two houses of a village of Sanbi are drawn in volume 2, at night, by Mitsukiven and Feiourm. They have white plaster with a few stones showing through, a blue roof, a blue door under a pale beam, and a window with four panes. By the door hangs a lamp.

![A Fost lamp beside a person of 1.7 metres: a small box of white light, about as high as a forearm is long, in a frame of dark wood that is open at the top.](img/2026-12-30-fost-lamp.png)

The lamp is the second model. A few stones lie behind glass, in a wooden frame that is open on top for salt water, and they shine white. Its size comes from the women who stand under it in the picture. In the model file the glass gives light by itself, so a game doesn't have to know what a Fost stone is.

"Houses in villages and the city too have fost stone lamps," Deovandski wrote. So the lamp is told for both, together with the colour of its light, which is the same everywhere in Vraki. The pictures of the fourteen villages follow the illustration now. Before, they had green and brown roofs that came from nowhere.

## Seen from across the street

The fountain has about 5,000 triangles. That is little for one thing up close, and a lot for a street full of things. So each model now comes twice. The light one leaves out what nobody sees from far away, such as the joints between the stones, and round things get fewer sides. The fountain's has 750 triangles, and it is as large as the full one, so a game can change from one to the other.

A model also says what one bumps into, as a few boxes and drums. A fountain is a single drum. An arch is two boxes, one for each pillar, and between them one walks through. A thing on the wall or the ceiling is walked under when it hangs 2 metres up, and a rug is walked over.

## A bird to ride

The Wanderer lets one ride a Big Winga, and so it had to know how large one is. Deovandski's answer to keeping that in the Atlas was: "Yes, store the winga" (2026-12-30).

![A Big Winga beside a person of 1.7 metres: a blue macaw with a white face, a black beak and a red crest, and rows of yellow and red feathers on its folded wings.](img/2026-12-30-big-winga.png)

The World Lore has its height, and a person comes up to its shoulders. Its look comes from two illustrations by Mitsukiven and Feiourm. One of them shows a guard of Forway on its back, on a seat with a back, holding the reins. So the seat is a model of its own, and a Winga without a rider goes without.

**No picture shows a big one with its wings spread.** But the small Winga that flies past the guard does, and it is about 2.5 times as wide as it is high. With the same shape, a big one would have about 7.3 metres from tip to tip. The Wanderer had guessed 7.5, and that number stays until Deovandski gives another.

**How fast it flies** isn't written anywhere. The Wanderer flies 12 metres a second, 28 in a hurry, and no higher than 120 metres. Those numbers are in the Atlas now, each marked as a guess, so that the next game starts from the same ones.

A bird in the air doesn't have the shape of a bird on its feet, so there are two models. The head is described once, and the one that flies borrows it. A game gets the spot around which each wing turns. How the wings beat is up to the game.

## As large as in the picture

The White Roundies visit Freeish, Sanbi and other towns by the water. In words they were the size of a human. In their illustration, by Mitsukiven and Feiourm, there is a ruler, and by that the male is about 4.6 metres from its tail to the top of its head, and the female 4.1. A game that shows one in 3D can't have both. Deovandski decided: "The illustration takes precedent" (2026-12-31).

So the Atlas has the two sizes and what a White Roundie looks like, and no model yet.

## A statue and a ballista

Two landmarks existed only as a name and a spot, so the 3D walk had to make them up. Deovandski looked at its geysers, ballista, statue, quarry and mine on 2026-12-31, and said what was wrong with two of them.

- **The Red Winga Statue** in Wingarest had the wrong colours and some of the wrong looks. "On the world map zoom into the winga rest and you can see the symbolic point. That exact statue is what the statue in the city is." So the model is that symbol by Mitsukiven and Feiourm, part for part: a pink Winga on a round foot with its wings half open, white and red at the tips, with large white eyes.
- **The ballista at Goodbye Cliff** in Gandew "should have spaces that fit babies, like an indent on the wood that each fits a baby". The board that it shoots from now has two rows of eight hollows.

![Two models with a person beside each for scale. On the left a pink statue of a bird, more than four times as tall as the person, with half-open wings that end in red feathers. On the right a wooden ballista as long as a cart and its horse, with two rows of round hollows along its board.](img/2027-01-01-statue-and-ballista.png)

What they look like is settled by the map and by these words. How large they are isn't: 8 metres for the statue and 9 for the ballista are guesses, and so is the number of hollows. Both are in the towns' own pictures too.

## The people in the streets

On the Wanderer's first walks everybody was human, and only Forway had guards. Deovandski asked for "the other races from the world too", and for the guards that belong to each place, "like Sanbi guards to Sanbi" (2026-12-30).

![Eight figures, each beside a grey person of 1.7 metres. Above, a tall Darfaries woman in a light blue robe and a man in a violet one, and two small Wozefaries in shorts. Below, two Sorefaries who come up to the thigh of the grey person, and two Cruros, dark reptiles with green hair.](img/2026-12-30-races.png)

**How they look** was drawn long ago by Mitsukiven and Feiourm: each race with a ruler beside it, and the guards of the four kingdoms and of Forway. The models follow those pictures part by part. The backs, which most of the pictures don't show, are guesses. Humans have no picture of their race, and got their models a little later.

![Five guards, each beside a grey person of 1.7 metres. Sanbi's in blue with a fin on the helmet and a large bow, Tolerideme's in red with a wide hat and spiked gauntlets, Forway's in white plate with a crossbow, Gandew's in brown chitin with a spiked club, and Freeish's in white armour of bone-wood with a green cloth.](img/2026-12-30-guards.png)

**Where they live** needed no new list. The Atlas already has about 40,000 people, each with a race and a home ([chapter 8](08-four-hundred-thousand-people.md)), so a program counts them. Flatland comes out mostly Wozefaries, Gandew all Darfaries, and Forway a mix. Only the Cruros weren't among them. They have Cruro to themselves, and a few live in Sanbi.

**Who stands guard** is known for the four kingdoms, and Forway's guards are at every embassy, where one of them is always in the air on a Big Winga. For the other cities the World Lore names nobody else, and Deovandski settled it: "Cities uses Forway guards." (2026-12-30). So Flatland, Sundeath, Triangle and the others have Forway's at their gates too. In Wingarest and Sweetlake they rarely come by, so there they are only at the embassy. Tolerideme's guards always go in large packs, Forway's in groups, and Gandew's alone. The other two aren't told, and pairs and small groups are guesses. So are the exact posts: at the gates of a town and at the doors of its castle.

**Who comes by on patrol** is Deovandski's answer too: "Within the region of a kingdom, you can see sometimes guards of the kingdom outside the main kingdom "city" as well, usually a group patrolling about like Forway guards do in the roads." (2026-12-30). The regions are already on the map, so the villages around Sanbi now and then see Sanbi's guards, and the ones around Freeish see Freeish's. How often is a guess: on a day, a kingdom's patrol is at about one road circle in ten of its region, and Forway's at one in five of the roads it keeps. So is how many go together. Gandew's guards go alone on patrol too, because that is their custom.

**A body that can walk** has to bend. The arms and legs are parts of their own, and a list says around which spot each shoulder, elbow, hip and knee turns. Another list says which colours may change, so that a hundred Wozefaries don't all have the same green hair.

## Somebody with a name

Humans came next. Deovandski asked for a roster of them, "dressed according to the region, plus taking into account who they are", with "fat humans included too" and "a lot in Tolerideme" (2026-12-30). A player should be able to see a name over somebody, press it, and read who they are.

![Nine people walking: a fat farmer with a straw hat and a shovel, two maids in black and blue, a fisherman with his rod, a man of Sundeath in white and gold, a boy with a feather in his hat, a woodcutter with an axe, a fat man in purple stripes, and a queen in blue. Below them nine people of Tolerideme, nine of Sanbi and nine tall Darfaries of Gandew.](img/2026-12-31-roster.png)

**What they wear** depends on where they grew up. No picture shows the race as a whole, but the illustrations by Mitsukiven and Feiourm are full of people. So each of seven regions got clothes after those: bare arms and bright blue in Sanbi, stripes and braces in Tolerideme, fur in Gandew. That everybody there dresses that way is a guess.

**A body for each person would be thousands of files.** So there are few bodies, and what goes on them is separate: ten hats, nine kinds of hair, four beards, aprons and twelve tools. The Atlas already gives everybody a face with a hat and a tool ([chapter 8](08-four-hundred-thousand-people.md)). The same hat and tool now go on the body, in the same colours. So a farmer of the People page is the same farmer in the street.

**How many are fat** the World Lore tells in words: "fairly common" in Tolerideme, and "a decent number" in Waterfall, close by. The Atlas made numbers of it: 45, 25, and 12 of 100 everywhere else. Those are guesses. A round face belongs to a fat body more often than a thin one does.

**The people of the World Lore** are there one by one, 77 of them, with their height, their colours and the place where one finds them. Most of them had no written spot, only a town or a job. So the list says for each what the lore tells and what is guessed. Four have no model: about two the lore says nothing, one is a baby, and one belongs to a race that nobody has drawn a model of yet.

**What there is to read about them** stays in one place, the World Lore's own page of the characters, in 15 languages. A program copies it for the games, and marks what would give away the story. A game can keep those lines closed until somebody asks.

## Turned round on a page, and found on the map

At first the models could only be seen as small pictures in the repository. Deovandski asked for more: "a new page that lists all 3d models but also have a new layer that shows where on the map a given 3d model is referenced as well" (2026-12-30).

**On the page** one drags a model to turn it, with a person beside it for its size. Three switches show what a picture can't: the light model, what one bumps into, and how sure each part is. For the last one, every part takes one of three colours, so a guess is seen at once.

The page could have used one of the well-known 3D libraries. These models are plain triangles with one colour for each part, so a small viewer was written for them instead. It is a part that any other website of the project can take.

**On the map** a model is shown where it is used. There are three ways to be used, and each needs its own mark:

- **At a spot,** as the fountain is. It has a sign, and the sign moves with the spot.
- **Along a road,** as the street lamps are. Sanbi has hundreds of them, so each is a dot, and from far away the dots join into a line.
- **On the houses,** as the lamp by the door is. No list says where every house stands, so there is no mark, only words with the names of the towns. A mark on each house would claim something that nobody has decided.

A Big Winga flies about, so it has no place on the map at all, and the page says so.

## The windows and doors of Sanbi Castle

The furniture of the castle stands where the floor plans have it, but its rooms don't look like the illustrations yet. So Claude Duet compared the Wanderer with every picture of volumes 1 to 3 that is set inside the castle, and Deovandski had the part about the Atlas done here (2026-12-31).

![Twelve models, each beside a person of 1.7 metres: a tall arched window with a lotus in its arch, a wide brown double door, a blue door with a round top, one with a straight top, one with a round hole to look through, a white board with coloured buttons, four black pans, a rack of plates, three small shelves, a copper pipe, a pale blue cloth with a fish, and a plan of Sanbi in black lines.](img/2026-12-31-castle-models.png)

The first step is twelve models. Mitsukiven and Feiourm's illustrations show most of them. The door between the atrium and the kitchen is only in the text, which says that it swings and has a hole to look through. So its colours come from the other doors, and it is marked as a proposal. The leaves of each door are parts of their own, so a game can open them.

The second step is the rooms of the two floors. Until then, the Atlas only knew what stood in them, so the Wanderer made up everything around it. Now each room says what its walls, its floor and its ceiling are like: white plaster, brown planks and a thin dark red strip at the foot of the wall nearly everywhere, a pale floor in the kitchen, dark tiles with flowers in the bathrooms, and a deep blue ceiling with dark fish over the dining room. Every window and door has its spot and its size.

![The two floors of Sanbi Castle from above, before on the left and now on the right. Now all rooms have brown planks, apart from a pale kitchen and two dark bathrooms. Upstairs, each long wall has three brown double doors, each between two tall arched windows.](img/2026-12-31-castle-rooms.png)

A program checks these lists. Two rooms that meet need a door between them, each of the six ways out needs one too, a window has to be in an outside wall, and nothing may stand in front of a door. The picture of each floor is drawn from the same lists, so the two can't drift apart.

Four things were not clear from the pictures, and Deovandski answered them on 2026-12-31. There are two dining tables. The wall behind the royal couch is plain, with a tall window on each side of the couch. On the first floor, a tall window is beside each of the two doors of the atrium. In the towers, a floor that nothing shows has a landing with two doors, and they stay shut.

Some of it is still a guess and is marked so: which side of its door each window of the atrium is on, and the two windows of the storage.

The third step is the staircase. In the first drawing the stairs were three plain strips, with nothing to say where they led. Deovandski's floor plan has them round three sides of a square, and the side to the north is open. Volume 2 says what is in the middle: somebody stands there, "surrounded by stairs and a sizeable fost lamp above". So the middle stays free, and the floor above is open over it. From the gallery one looks down on the lamp and the rug.

![The atrium of Sanbi Castle from above, the first floor over the second, before on the left and now on the right. Before, brown strips lay round a dark patch. Now stairs with blue rails go round an open square with a rug and a lamp, and upstairs a blue railing goes round the opening.](img/2026-12-31-castle-stairs.png)

A storey is 4 metres high, which takes 30 steps of 13 centimetres. That is a low step for a house, but it fills the three sides as the plan has them. The steps under the lower half are closed, and one can walk under the upper half. The blue rail and the pale bars are the ones that an illustration shows on the stairs of a tower. No source says which way round the staircase goes up. It starts at the northeast corner and ends at the northwest one, and that is a proposal.

The fourth step is the towers. Sanbi Castle has three, and each has four floors to walk through under its roof. Until now the Atlas had one floor of each and one more of the south tower. Deovandski's floor plan of a tower shows a landing with the stairs in the northeast, a bedroom, a storage and a bathroom. The novels say what is on some of the floors: the large living room of volume 1, the laboratory at the top of another tower, the room where Harry sleeps with its dark tiled bathroom, the workshop of volume 2 with its shelves of jars, and Eori's room.

![Four floors of the towers of Sanbi Castle from above, before at the top and now at the bottom. Before, each had a few pieces of furniture. Now a workshop has shelves along the wall, cauldrons and a stone table with a stove. Two living rooms have couches around a rug, and one of them easels and a table with a battlefield on it. On an upper floor is a bedroom all in purple. Winding stairs with a blue rail go up along the wall.](img/2026-12-31-castle-towers.png)

![Three floors that had no picture before. The laboratory has shelves round the wall and a large table in the middle. The next one is a bedroom with a yellow bed beside a bathroom with dark tiles, and behind one shut door nothing is drawn. The last is only a landing with the stairs, a lamp and two shut blue doors.](img/2026-12-31-castle-tower-floors.png)

The stairs wind along the round wall with wide brown steps, and have a blue rail with white bars, as in an illustration of volume 1. They have 20 steps of 20 centimetres to a storey. On the ground floor they pass over the large door, so a program checks that there is room for a head there. Where they start and which way round they go are proposals.

Then somebody walked up them in the Wanderer, and got stuck on the third floor. On a plan the stairs looked fine. In metres, the wall of the rooms stood about 33 centimetres from the first step, and a walker is 70 centimetres wide. At the top, the end of the rail stood in the way. So Deovandski had the towers widened from 8 metres to 10 (2026-12-31). The stairs are as large as before and follow the wider wall, so the new space is all around them: the wall is now 1.4 to 2.1 metres from the first step. The rail ends two steps before the top, where one steps off onto the floor anyway. The furniture kept its size too, and stands at the walls again.

![The landing on the third floor of the Southeast Tower from above, before on the left and now on the right. Before, the first step of the stairs was right by the wall of the rooms. Now there is a wide free floor between them, and the rail stops before the last steps.](img/2026-12-31-castle-towers-wider.png)

A program now walks there too. With a body 70 centimetres wide it goes up every flight, steps off at the top and walks on to the next one. In the towers of 8 metres it doesn't get through.

Nothing shows six of the twelve floors. They have the landing of the plan, and its two doors stay shut. That is better than furniture that somebody made up, because a reader of the lists can tell a room that is empty from one that nobody has described.

The last step is the clothes of the maids. The first models had them in long navy dresses with white aprons, as maids are often drawn. Those of Sanbi Castle look different. Volume 1 has a "tight blue corset on top of the black clothing", and Mitsukiven and Feiourm drew three of them from head to foot. So now they have a short black dress with a frilled edge, a blue corset that is laced at the front, a blue petticoat, a black band with a blue bow at the neck, and tall black boots.

![Three maids of Sanbi Castle, before on the left and now on the right. Before, two had long navy dresses with white aprons, and the third had a dark shirt, blue shorts and brown boots. Now all three have a short black dress with a blue corset, a blue petticoat and tall black boots, and the third one has a black cap.](img/2026-12-31-castle-maids.png)

One of the three in the pictures is a Wozefaries, a race that is smaller than humans. She had the shirt and shorts of her race in other colours, and got a model of her own in the uniform. Another has short sleeves in her picture. The model has long ones, as the other two do. Whether maids elsewhere in Sanbi wear the uniform of the castle is a guess.

## Where each picture was taken

Volumes 1 to 3 have 88 pictures, one for each subchapter. Deovandski wants to be able to stand where each of them was "taken" (2026-12-27). So the Atlas has a list with a line for every picture: the place it shows, the room, the landmark beside it, and then the spot itself and which way to look.

The places are filled in, read from the text of the volumes, and they are proposals. The spots are empty until Deovandski sets them. The list also shows what the Atlas can't show yet: 34 of the pictures are in rooms or places it has no view of.

## What comes next

- What is behind the shut doors of the castle's towers.
- Hats and armour of single people, such as a witch's hat, that no model shows yet.
- Whatever else the Wanderer finds that it had to make up.
