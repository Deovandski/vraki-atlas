# 05. Going inside

*Status: decided, 2026-12-24 to 2026-12-26.*

Some places can't be shown from above. Gandew is inside a mountain, an embassy has floors, a castle has rooms. This chapter is about stacking views, and about who may walk through which door.

![An embassy in pixel art, cut open to show its seven floors: the hall with its desks at the bottom, libraries and offices above it, Wingas near the top, and one stairwell up the middle.](../../views/sides/pixel/embassy.png)

## One place, several views

The idea came with the first mountain city: "I think we need to actually propose two views" (Deovandski, 2026-12-24). One from the outside, and then one from the inside. It grew from there into a stack: the world map, the town, the building, the floor, and back.

There are 31 second views. Nineteen are lighthouses, because every lighthouse on the map got one. The others are the inside of Gandew, the outside of Sundeath, an embassy, Forway's palace, seven views of Sanbi Castle, and Tolerideme's castle.

## Doors

Two views are joined by a door. A door has a spot in each view and an id that never changes. A program checks two rules each time:

1. Every door leads to a view that exists.
2. Every door has its other side, so there is always a way back.

A game that doesn't know a kind of view yet leaves it out, together with the doors that lead to it. So new insides can be added before every game can show them.

## In by the icon

At first the Atlas had a list of maps beside the search box, with all 126 layouts in it. It is gone: "just let me enter into "enterable places" by clicking their icon on the world map inside the detailed view like the Sinoi game does" (Deovandski, 2026-12-26).

So an icon with a door in it goes in with one press. The map comes closer to the town first, and then the town opens. The way back stands where the list was: World map › Sanbi › Castle grounds › First floor. Each step can be pressed, and the world map comes back at the spot where the reader left it.

That raised a problem the game doesn't have. In the Atlas a press used to select a place, so that it could be moved. Now a place that opens is held to select it, or pressed with the right button. Everything else is still selected with one press.

A list also hides what it doesn't have, and a map doesn't. Of the 41 points of interest, none had anything behind its icon. Two castles had no inside either. Those are now in the Add panel, where Deovandski can say what is inside, start a layout, or say that there is nothing to go into. About 175 inns, shops and other buildings are listed there too, city by city.

## Who may go where

"We will build the pipeline to allow travel everywhere, but only certain people can go certain places" (Deovandski, 2026-12-25).

The Atlas says what is true about a door. It never says what a game does about it.

| Word | Who may pass |
|---|---|
| public | Anyone |
| badge | Whoever has a Forway badge |
| citizens | People of that town |
| guests | Whoever is invited |
| staff | People who work there |
| danger | Anyone who is brave enough |
| closed | Nobody |

In one game a guard may turn the player away at a staff door. In another, a thief may get through it. Both are right about the door.

## One embassy for every town

Many towns have an embassy, and the lore says they are built alike. So there is one view that all of them share. Whoever walks out of it comes back to the town they came from. A new embassy costs one line.

Its floors came from asking. The World Lore had a question mark for two of them, and Deovandski filled both in. Forway's own embassy is the lowest floors of its palace, so those two drawings share the code that draws a floor, and a change to one is a change to the other.

Who may go up is settled too. "Floor 1 can be entered by anyone, floors above require badge, and purpose with certain floors being staff only" (Deovandski, 2026-12-25). Which ones are staff only was Claude's proposal, and Deovandski approved it a day later: "everything proposed as is good".

| Floor of an embassy, and of the palace | Who may pass |
|---|---|
| 1, the hall with its quest boards | Anyone |
| 2, the bank and badges | Whoever has a badge, and a reason to be there |
| 3, administration, library and contract room | Whoever has a badge, and a reason to be there |
| 4, administration | Staff |
| 5, Winga mail | Whoever has a badge, and a reason to be there |
| 6, where the Wingas rest | Staff |
| 7, the general's room | Staff |
| 8 and up, in the palace only | Sapphire adventurers and officials |

Where the desks stand on those floors is settled: "make sure this is set in stone as to where things are at" (Deovandski, 2026-12-26). The games open their menus at these spots, so a desk that moved would take a menu with it.

## Learning a building by drawing it

- **Gandew** has its elevators in the middle of the mountain, and stairs scattered around "like a shopping mall".
- **Sundeath** has two main tunnels, not the web of them that a first draft had.
- **The palace** has to be three times as tall as an embassy. Its stairs go up the middle, "like a spiral shape. But with hard corners".
- **Sanbi Castle** follows Deovandski's own floor plans. Its rooms were laid out together with Sinoi the Fisherman, the first game that needed them.
- **Tolerideme's castle** had no floor plan at all, only one picture of its outside and one of its great hall. The hall is drawn from the picture. The lore says that everything there is built tall, about five floors, so the castle has five, with a loft in the roof and a lookout at the top of its tower. It has the same shape as on the town's picture, with the front door in the foot of the tower. What is on the upper floors is a proposal.

![Tolerideme's castle in pixel art, cut open to show its floors: a stone hall with a red staircase, a fireplace and a bar at the bottom, a long feast table above it, then a courtroom, two bedrooms, the guards' bunks and a loft under the slate roof, with a round tower up the middle.](../../views/sides/pixel/tolerideme-castle.png)

Each of these was wrong at first, and each was found by looking at a picture. A drawing is a good way to ask a question.
