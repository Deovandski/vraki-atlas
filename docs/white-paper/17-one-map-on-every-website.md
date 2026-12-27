# 17. One map on every website

*Status: decided, 2026-12-26, and under way.*

Three websites of the project show the same world map, and until now it was two different programs. This chapter is about how they come to share one, without any of them losing what it does today.

## What was asked

The lore's website, husbandoutworld.com, had its own map long before the Atlas. The Vraki West March campaign borrows that one. The Atlas has a newer one, with zones, towns, weather and seasons. So everything that changes about the map had to be built twice.

Deovandski's first idea was to take the map off the lore's website and link to the Atlas. Then it turned out that the campaign depends on it: "I think we need to take a step back and make a better well rounded solution". The wish became for the websites to "share the same world map engine, but with different views and options pre selected by default" (2026-12-26).

## Three ways to do it

- **Link to the Atlas.** The least work. But a reader who wants to know where a city is lands in an editor, and the campaign loses the map that its Dungeon Masters mark their journeys on.
- **Rebuild the websites first.** The Atlas is made with other tools than the two websites. With the same tools they could share the map as they share a header. But both websites would be rebuilt before anybody sees a better map, and the lore's website is large, in fifteen languages.
- **Publish the map as files.** The Atlas builds its map twice: once with the editor, and once without it, as a script that any page can load. A website copies the files and says which layers it wants.

Deovandski chose the third to begin with, and the second after it: "Shared map first, Astro afterwards".

## Could the map stand alone?

It was tried before it was proposed. The Atlas's map ran on an empty page, twice at the same time, after three lines had changed. All three were the same mistake: the map looked for its own parts in the whole page, and with two maps on a page it found the other one's.

The rest was sorting. What draws the map and what changes it had grown together in one file. Now they are two, and only the editor loads the second.

## What another website gets

The Atlas opens about 1.6 MB of data, and most of that is the streets and houses of 126 places, which only somebody who edits a town needs. The rest holds drafts, notes and questions. A map for readers may not show those, because a reader can't tell a proposal from the lore.

So the shared map has a file of its own, picked field by field: the places, roads, zones, the gates of the towns, the approved districts, and the factions and the danger as they are in 1039 A.G. It is 225 KB, or 46 KB as it is sent. Danger is a second file, for whoever turns that layer on.

## A map in the middle of a page

The Atlas is a map and nothing else, so the wheel can zoom it. In an article that is a trap: somebody scrolls down to read on and zooms into the ocean. So there the wheel and one finger belong to the page until the map is pressed, and a short line says so.

A page also has its own look. The map draws itself in a closed-off part of the page, so the styles of one don't reach the other, and the page hands over only its colours and its typeface.

## What comes next

The trip planner, the creatures, the waters, the links to the lore and the other languages are still only on the lore's own map. They move into the shared one before any website changes over, so that nobody loses anything. Then the lore's website takes it, then the campaign, and only then is the old map deleted.
