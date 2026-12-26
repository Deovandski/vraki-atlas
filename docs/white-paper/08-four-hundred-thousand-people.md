# 08. Four hundred thousand people

*Status: decided, 2026-12-25 and 2026-12-26. Some of the numbers are proposed.*

When a player lends money to a baker, the baker should be somebody. This chapter is about giving Vraki a population that lives, marries, moves and dies over seven centuries, and fits in a download.

![Rows of small pixel art portraits of people from Vraki, each with a different face, hair and work clothes.](img/2026-12-26-faces.png)

## The request

Deovandski asked for "10,000 people per region and they will have a property of where they live", with names, traits, vices and families, and "all of that info will live on the Vraki atlas so that all games share that info" (2026-12-25). There are four regions, so 40,000 people are alive at any time. From 680 to 1390 A.G. that adds up to about 400,000 lives.

## Store the life, not the year

The first idea was a list of everybody, every five years. It was measured before it was built, and it was far too big.

| Way to store it | Size | Packed for download |
|---|---|---|
| A full list every five years | 1.1 GB | 151 MB |
| Each person once, with the years something changed | 15 MB | 6 MB |

In the second way, a person is one row: born, lived so many years, mother, father, and then the years in which their home, trade, guild or partner changed. The list for any year is worked out from that in a few milliseconds. The file opens in Godot, the engine of both games, in 27 milliseconds.

It works because most years nothing happens to most people.

## People like people

The made-up people follow the World Lore's own rules: its races, its trades, the way a badge name is made. Where the lore says nothing, real history helped.

- **How often people move.** In Clayworth, an English village, 38 in 100 people had moved away after twelve years. In Cogenhoe it took ten. Three villages in north-east Japan lost about 4.6 in 100 people a year. Most of those moves were too short to show on a map where villages lie 30 km apart or more, and people in Vraki live about twice as long, so the number here is about 50 in 10,000 a year.
- **How many come from another kingdom.** In England around 1440, about 1 person in 100 was born abroad. Vraki has one badge and one money for four kingdoms, so there it's about 5 in 100.

Deovandski then changed the balance between the regions and approved it. People leave Freeish, and hardly anybody leaves Gandew.

## Frozen once approved

A saved game remembers a borrower by a number. If the population were made again, that number would be a stranger. So once a region is approved, its people are never made again. A change is written down and applied once, and it never touches a number, a name, a family or a home.

## A few limits for every game

The people come with rules that each game keeps. Nobody works, marries or has a vice before they are grown. Nobody marries a first cousin or anyone closer. People from the novels have only what the lore says about them. And the made-up ones are never lore: a game may tell stories about them, but those stories stay in that game.

## A face from who they are

Every person has a face of 48 by 48 pixels, and not one of them is stored. A face is worked out from the person: skin, hair and nose from the parents, lines and grey hair from the age, clothes from the trade. The same person has the same face in every game, and children look like their parents.

The parts are drawn by a program, pixel by pixel, without an image model. To see whether 48 pixels are enough, 79,114 people from two years were compared. Two of them had the same face as somebody in their own town.

## Adventurers

Adventurers aren't extra people. They are the ones in this list whose trade that year is a rank of adventurer. What they earn, which quests exist and how one disappears is written once for all games, and the quests themselves belong to each game. Thirty-six are famous: eight from the lore, and 28 picked by hand from the made-up people and approved by Deovandski.
