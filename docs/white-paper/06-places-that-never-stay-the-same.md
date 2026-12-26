# 06. Places that never stay the same

*Status: decided, 2026-12-25, with some limits proposed.*

The rooms of Bahyum Castle change every day. No map can show a place like that. This chapter is about describing one with facts and limits, so that every game can build its own and it's still the same castle.

## A castle that can't be drawn

The castle is alive and moody, and huge, and in ruins. Deovandski's idea for it "came from playing and watching stuff about Castlevania, But also the dungeons of Skyrim" (2026-12-25): many kinds of rooms that shift over time, for science, for storage, for dining and for worse. Asked how often they change, the answer was "Every day".

The first idea was a dungeon builder in the Atlas that every game would use. Then Deovandski drew the line somewhere else: the Atlas is the boundary, "Rather than just fully implementing a gamified version of it". Games are made in different engines, and a shared dungeon would make them all play alike.

## A fact sheet

What they share is a sheet of facts. It has five parts:

| Part | What it says | Example |
|---|---|---|
| Facts | What is true about the place | It is alive and moody |
| Kinds | The rooms there are, and who may be in them | Rooms of one group stay together, as a wing |
| Changes | What doesn't stay the same, and how often | The rooms, every day |
| Limits | What every version has to keep | On average, a worse mood means more enemies |
| Free | What each game decides | The shape, the size, the look |

Each fact says whose word it is (chapter 01). Each limit names the fact it comes from, so nobody has to wonder why it's there.

## Limits that a program can check

"More enemies the moodier it gets" is easy to say. For a program, it has to become a question with an answer: make some twenty days in each mood, count the enemies in each, and compare the averages. Twenty days, because on one day chance can turn it around.

So every limit has a test, and they are of two kinds:

- **Always.** A version that breaks it isn't this castle.
- **Usually.** A game may break it, if it says why.

A game writes down what it made, in one simple shape, and the check says which limits hold. It doesn't look at the game's code, and it doesn't care which engine the game uses.

## How to test the test

A check that never complains proves nothing. So for every limit there is an example that breaks that limit and only that one, next to one example that keeps them all. If a game writes its own version of the check, it can try it on these: the good one must pass, and every broken one must be caught.

## The daily mood

The castle's mood of the day is the same for everyone who asks, on the website and in every game, because it's worked out from the date. Nothing is stored and nobody has to be told. It's a small thing that was built first as a sign on the website, and it became the pattern for the weather (chapter 11).

## A second sheet

A second sheet describes a cave system whose tunnels are dug anew all the time. Its facts are behind the website's spoiler switch, so they aren't told here. What it proved is that the format holds for something that isn't a building at all: its steps are days of walking instead of rooms, and nothing else about the sheet had to change.
