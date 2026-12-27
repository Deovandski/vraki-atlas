# 04. Towns from above

*Status: decided, 2026-12-24 to 2026-12-26.*

Every named place in Vraki has a picture of it from above, which a game can show and walk around in. This chapter tells how the pictures are made, why no image generator is involved, and how the illustrators' own art takes their place.

![Forway from above in pixel art: a round city packed with small roofs, a wall with a gate on every road around its middle, a dark palace inside a round moat in the centre, and roads leaving in every direction.](../../views/pixel/forway.png)

## Drawn by a program, from the layout

The pictures are 640 by 400 pixels. A program reads the layout of a town and draws it: ground, water, walls, streets, houses, trees. It uses no image model, and it doesn't roll dice that nobody can repeat. The same layout always gives the same picture, pixel for pixel.

That sounds like a detail, but the whole thing rests on it. When a street moves, one picture changes and the others don't, so a person can look at the one that did.

There are 101 pictures: 71 of the named places, and 30 second views (chapter 05). Bahyum and the village beside it share one.

## The country around it

The first pictures ended at the town's edge with whatever grass or sand fitted. Deovandski noticed that Sanbi had a lake in the north, where the world map has a river delta that runs to the ocean.

Now the world map itself is traced: coasts, rivers, forests and mountains. The country in each picture is cut from that trace at the spot where the town lies. If the map says there are mountains to the south, there are mountains to the south. Where Deovandski knows better than the map, one line says so.

## Packed like a real city

The layouts hold only the major roads (chapter 03). The program fills each block between them with smaller streets and houses, close together, as on an architect's city plan. A block near the centre gets more roofs than one at the wall.

## The buildings everybody knows

At first a castle was a castle: the program had one drawing, and every kingdom got it. Deovandski looked at Sanbi and wanted "the actual sanbi castle". So the famous buildings have drawings of their own, made from the pictures the series already has. Sanbi Castle has its ring wall, its long house and its striped towers. Tolerideme's is a tall brick house with white stone bands and a round tower up its front.

A great building also keeps some ground to itself. Forway's palace has its moat right at its foot, with a bridge to each quarter of the city, and the houses make room for it. Farther out, a wall follows the badge line. The program puts a gate wherever a street crosses that wall, so a street that moves takes its gate along.

Two spots of Forway are outside the houses. End Lake, the city's sewage pit, is pressed on its bank, because nobody builds a dock there. The Forway docks are on the lake south-east of the city, where the boat to Triangle leaves. That lake is past the picture's edge, but the country around a town draws together towards the edge, and that brings its shore into sight.

![Tolerideme from above in pixel art: a town on a round peninsula, with strips of pink fields between its streets, a blue channel through the middle of each strip, and a tall brick castle in the centre.](../../views/pixel/tolerideme.png)

Tolerideme shows what the program can't guess. Between its streets lie farms of pink Domar Carbey, each with a valley in the middle that people dug for the water. Deovandski's tracking map has them as pink strips with a blue line, so they were traced from it by colour, and the houses stay off them.

## A picture is half of it

A game also needs to know what the picture means. So every picture comes with a file that says:

- **where things are:** the market, the docks, the inn, by an id that never changes;
- **where the ways out are,** and to which road each one leads;
- **where one can walk:** a grid of 160 by 100 squares, each with a letter for street, water, building or open ground.

The games count on those three. The picture can be replaced by a much better one, and nothing in a game breaks, as long as it has the same size and the same town in it.

## Room for the illustrators

Deovandski wanted the games to use the pixel pictures now and "replace it as needed as well, while also supporting different types of background" (2026-12-24). So a picture has a type, and pixel art is only the first. A picture made by hand always wins over the drawn one.

There are two pixel types: one drawn by the program, and one for pictures by Mitsukiven and Feiourm. They can go over the drawn ones one town at a time, and each town changes the day its picture arrives.

## Looking at them at any distance

On the world map, a town's picture has to become a dot when it's far away. The Lenders of Vraki had already solved that for its own map, so the Atlas copied its numbers and rules: the editor has a switch, *Dynamic* to see what the game does, and *Static* to see every picture at every distance.
