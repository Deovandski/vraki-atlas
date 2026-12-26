# 01. One world, many games

*Status: decided, 2026-12-24 to 2026-12-26.*

Several games and a tabletop campaign now share the world of #HusbandOutWorld. This chapter says why they needed one place to agree on that world, and how a change travels from a drawing to all of them.

## Why an Atlas

The novels came first, then the World Lore, then the map. After that came Sinoi the Fisherman, a Dungeons & Dragons campaign and The Lenders of Vraki. Each of them needs to know where a village is, how long a road takes and who lives at the end of it. When each one works that out alone, they drift apart: a town moves in one and stays put in another.

Deovandski asked for a tool that "lets me interact with the word map, place points, change things, etc., and then generate a JSON file that I'll drop for you to make it official" (2026-12-24). That was the map editor. Within two days it had also become the answer to a bigger question: what must be the same everywhere, and what may each game decide?

> with the [Vraki] Atlas being the boundary, the truths, etc., determining the mechanics, so to speak. Rather than just fully implementing a gamified version of it
>
> Deovandski, 2026-12-25

So the Atlas doesn't hold a game. It holds truths and limits. Deovandski put it another way the same day: "it's more like helping build the system for other games to tap into".

## Who keeps what

| Where | What it keeps |
|---|---|
| The novels and the World Lore | What is true in the story. Always wins |
| [HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld) | The official map, the zones and the travel rules, as data that every game reads |
| Vraki Atlas | What is being worked out: town layouts, faction history, people, trade, fact sheets, and the tools to look at them |
| Each game | How it plays: its rules, its numbers, its look |

A fact has one home. Everybody else copies it when they build, and nobody edits the copy. That is the rule that keeps the rest standing.

## How a change travels

1. Deovandski moves something in the editor and saves a file. The file holds only the changes, and says which version of the map they were made on, so it still fits when the map has moved on since.
2. A program reads the file and says what it would change, and where two changes clash. Nothing is written yet.
3. The change goes to its home as a pull request. Deovandski reads it and merges it.
4. HusbandOutWorld looks for new work in the Atlas several times a day, and keeps one pull request open with whatever it finds.
5. The games take it from there the next time they are built.

A town that is redrawn on Monday is in the games without anybody typing anything twice.

## Saying whose word it is

Much of the work is filling gaps. The World Lore may say that a town has a market and not where it stands. A program can suggest a spot, but a suggestion must never pass for lore. So every line of every list says whose word it is:

| Word | Meaning |
|---|---|
| written | The lore already says it. The line names the source |
| ruled | Deovandski decided it, on a day that is noted |
| proposed | Claude suggested it. It waits |

The town layouts use two more exact words for what comes from a drawing: *drawn* is on Deovandski's own maps, and *stated* is in the lore's text.

A suggestion that was turned down stays on the list, marked as such. Otherwise somebody would suggest it again a month later.

## Small rules that turned out to matter

- **Ids never change, names may.** Everything that points at a place points at its id. So Deovandski can rename a forest without breaking a game.
- **The first press selects, and only what is selected can be dragged.** Moving around the map must never move a village by accident.
- **No game's code is shared.** The Atlas gives data that any engine can read. A few small programs exist in more than one language, and come with worked examples, so each can be tested against the others.
- **Skip what you don't know.** A game that meets a new kind of thing leaves it out instead of stopping. That way the Atlas can grow before every game has caught up.
