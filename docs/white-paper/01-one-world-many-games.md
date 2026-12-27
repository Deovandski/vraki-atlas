# 01. One world, many games

*Status: decided, 2026-12-24 to 2026-12-27.*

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
| [HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld) | The text: the novels, the World Lore, and every question that Deovandski answered |
| Vraki Atlas | The data: the official map, the zones and the travel rules, and what is being worked out, such as town layouts, faction history, people, trade and fact sheets. Also the tools to look at them |
| Each game | How it plays: its rules, its numbers, its look |

A fact has one home. Everybody else copies it when they build, and nobody edits the copy. That is the rule that keeps the rest standing.

## Why the map moved

For the first days the official map lived in HusbandOutWorld, beside the novels, because it had been there before the Atlas. So a village that was moved in the Atlas had to be carried to the other repository, and was copied back at the next build. The home of a fact was not the place where it was changed.

On 2026-12-27 Deovandski drew a simpler line:

> That way the HusbandOutWorld repo has the legacy, the novels, the text, while the atlas holds all the "database" like items.

What makes a thing data is whether it can be checked without reading a sentence. The spot of a village, the border of a forest and the price of a seat can. Who is whose sister can't: that list quotes the line of the novel that says so, and a program compares the two. So the map, the zones, the waters, the homes of the animals, the travel rules and the paths moved, and the lists that quote the books stayed with the books.

The move has one cost. Some numbers are written in the lore too, such as what a seat on a wagon costs. Such a number now has to change in two repositories, once as a number and once in a sentence. The lore still wins, and the daily copy reminds whoever merges it to look at the sentence.

## The numbers inside the sentences

The same day Deovandski asked about the World Lore's own pages, such as the one on the economy: “For the data that is on me files like economy.md, check into us also moving that over to the atlas... If makes sense.” So every page was read for things that are really data.

Most of it isn't. A page of the World Lore is sentences, with the reason for a price beside the price and a link to the question that settled it. The website shows those pages, searches them and translates them into 14 languages. Moving them would take the text away from the text.

But some numbers stood only in a sentence, and each game had typed its own copy. There were two such lists: the calendar, and the 38 creatures with a size and a price for whoever catches them. Both are files in the Atlas now, and the sentences stay where they were. What each ball is worth was already among the travel rules.

A number in two places can drift, so a program reads the sentences too. It finds "A fisherman is paid 10 to 25 Pearls for one" under the Sanbi, and compares it with the Atlas. When they differ it says so on the pull request and changes nothing, because only Deovandski knows which one is right. On its first day it compared the two calendars, the 38 creatures and 19 sentences about money and travel, and found no difference.

## How a change travels

1. Deovandski moves something in the editor and saves a file. The file holds only the changes, and says which version of the map they were made on, so it still fits when the map has moved on since.
2. A program reads the file and says what it would change, and where two changes clash. Nothing is written yet.
3. The change goes into the Atlas as a pull request. Deovandski reads it and merges it.
4. HusbandOutWorld looks for new work in the Atlas once a day, and keeps one pull request open with whatever it finds.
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
