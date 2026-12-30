# 19. Things to walk around

*Status: the order is decided, 2026-12-30. The format is proposed.*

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

A size in metres is written down once. Deovandski gave the castle's: its house is 40 metres long (2026-12-30). The Atlas knows where that house begins and ends on the picture of the grounds and on both floor plans. From the one number it works out how large everything else on those pictures is. A tower comes out at 8 metres across.

How high a floor is can't be read from a plan. It stands at 4 metres, an estimate from the illustrations that nobody has confirmed.

## How a town builds

Between the named houses there are hundreds that nobody will ever name. A game fills those streets by itself, and for that it needs to know the habits of the town.

- **In Sanbi** the houses are a bit disorganized. Near the castle they are usually three storeys tall and stand wall to wall. Farther from the center they go down to one or two storeys.
- **In Tolerideme** they are strictly organized, and packed almost down to the millimeter. They are about five floors tall and nearly identical.

The five floors, the "nearly identical" and Sanbi's wall to wall were in the World Lore already. The rest came from Deovandski on 2026-12-30. Where near the castle ends was not said, so the list doesn't say it either.

## What comes next

- The furniture of the castle, room by room, out of the drawing program and into the list. The picture will then be drawn from the same list.
- Whatever else the Wanderer finds that it had to make up.
