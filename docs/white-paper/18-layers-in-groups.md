# 18. Layers in groups

*Status: decided, 2026-12-27, with details to check.*

The Atlas's map had 26 boxes to tick, from cities to clouds, in one long list. This chapter is about how they came to stand in groups, and how everything the map can do got a place where it can be tried.

## What was asked

The list was called "Show". Of it Deovandski said: "it is busy, so we need to do something better to group layers, and ensure that we have all the features that the map engine offers available to be played with/tested etc." (2026-12-27).

So it was two questions. How does somebody find a layer? And what can the map do that nobody can reach?

## What was measured

There were 26 boxes, and 15 of them were ticked when the map opened. On a laptop the panel was 1,523 dots tall in a window that shows 697 of them, and the first box came after 568. On a phone it was 1,459 in a window of 338. So the list began below the screen, and nobody could see at once what was on.

Then the map's own program was read from top to bottom, and everything it can do was written down next to what the panel offered. The Atlas's map is also the map of other websites, which had asked for abilities of their own. Several of those had no switch in the Atlas at all:

- the trip planner
- how much snow there is
- a ring on the circles of a journey, and the ones that are done
- the numbers of the circles from far away
- what is at a spot: the zone, who holds the ground, the roads and the regions
- the ways of the Winga mail, which only the Mail page had

And three more could only be reached by waiting for them: a season, an hour, and a day with a storm.

## Two ways that could be tried

Both were built on the real map, on a page of their own.

- **Groups that fold.** The list stays in the panel, in six groups. A folded group still says in small words what is on in it, so the whole state of the map can be read without opening anything.
- **Buttons on the map.** Six round buttons at the edge of the map, each with a small panel. It leaves more room for the map, but nothing says what is on until a button is pressed.

Deovandski chose the groups that fold, with one change. The pictures of the map and of the towns were chosen by buttons on that page, and in the Atlas by two rows of cards that slide. The cards stay: "I want you reuse the existing horizontal sliders."

## How it works now

- **Six groups:** Pictures, Places, Roads and travel, Colours over the map, What moves, and Seasons, sky and time. A box turns a whole group off, and a second press brings back what was on in it.
- **What a layer can do is right under it,** and only while it is on. The list is short until somebody wants more of it.
- **One colour at a time.** Two colours on top of each other can't be told apart. Whoever wants to compare can ask for more than one.
- **Ready-made choices.** One press for a map to travel with, for one of the sky, or for the layers that another website starts with.
- **No layer that seems broken.** The people in the streets only show up close. The panel says so while the map is too far away, and offers to go there.

The panel is now 737 dots tall when the map opens for the first time, in place of 1,523, and the first group comes after 106. On a phone it is 775, in place of 1,459.

## Days that are really in the calendar

A switch for "storm" would have been easy, and wrong. On this map the weather comes from the date alone ([chapter 11](11-weather-from-the-date.md)), and so do the seasons and the light. A storm that is switched on would be a day that doesn't exist.

So the panel asks another question: when is the next storm in Sanbi? The map goes to that day, and the date changes with it. Everything else on the map is then as it is on that day too. A season is the middle of that season, and an hour is that hour of the day that is shown.

The snow on the ground is the one exception. The slider lays as much of it as somebody wants, to see what it looks like, and a button gives it back to the weather.
