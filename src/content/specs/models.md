---
title: 3D models and furniture
order: 75
group: towns
summary: What a thing looks like from every side and where it stands, in metres, for a game that is walked through.
chart:
  title: From a picture to a model
  steps:
    - { kind: start, icon: "🖼️", title: "Something in the lore", text: "a picture, a plan, a sentence" }
    - { kind: store, icon: "📐", title: "Describe its parts", text: "in metres, each with its source", code: "models/shapes/" }
    - { kind: decision, title: "Is there a model made by hand?", branches: [
        { label: "Yes", steps: [{ title: "Use that one", text: "it always wins" }] },
        { label: "No", steps: [{ title: "Make it from the parts" }] } ] }
    - { kind: store, icon: "🧊", title: "A file that opens anywhere", code: "models/made/" }
    - { icon: "📍", title: "Put it somewhere", text: "at a spot of a town, or in a room", code: "models/places/" }
sheet:
  reads: "`models/shapes/`, `models/places/`, `models/houses.json`, `models/creatures.json`, `models/folk.json`, `models/by-hand/`, `people/`, `drafts/layouts/` and `drafts/sides.json`"
  writes: "`models/made/`: a model file (glTF 2.0) and a picture each, a list of them all, where the street lamps stand, and who lives and stands guard in each place"
  checked: "`npm run models -- --check` and `tools/test-models.ts`"
  code: ["models/README.md", "src/models/", "tools/models.ts", "drafts/sides.json"]
why:
  - { what: "It is in the Atlas, and not in a game", because: "Deovandski, 2026-12-30: anything factual lives in the Atlas and nowhere else." }
  - { what: "A description and a file, and only the description is written", because: "A file can’t say which part is from a picture and which one is a guess. A description can’t be opened by every game.", guess: true }
  - { what: "A building has one length in metres", because: "The scale of each of its pictures is worked out from it, so the same number never stands in two places.", guess: true }
  - { what: "A room can be marked as told", because: "A game has to know the difference between an empty corner and one that nobody has described yet.", guess: true }
  - { what: "The light model is made by the program too", because: "Two models of one thing, both written by hand, would stop looking alike.", guess: true }
  - { what: "Who lives where is counted and not written", because: "The Atlas already has the people of each region, with a race and a home. A second list would soon say something else.", guess: true }
papers: [things-to-walk-around]
---

A thing is described by its parts, and there are five kinds of part: a box, a ball, something turned as on a potter’s wheel, a flat sheet, and a tube that bends and swells. A fish is a tube with sheets for fins.

Everything is in metres. East is x, up is y and south is z, and the front of a model looks south until somebody turns it. The model file uses the same directions, which are the usual ones for such files.

**Every part says how sure it is:** drawn in a picture, stated in the lore, or proposed. The word is in the model file too.

What stands where is a list for each town and each floor. A thing stands at a spot of the town, by the spot’s id, or in a room, with its size and the way its front looks. A program checks that it fits inside the room. The Atlas’s own picture of a castle floor is drawn from the same list, so a bed that moves in one moves in the other.

Street lamps stand in rows, so a road only says how far apart they are. The program works out every spot, equally far apart and clear of the crossings, and writes them into a list for the games.

How the houses of a town stand is a short list too: how straight their rows are, how far apart they are and how many storeys they have. A game fills the streets between the named houses with it. What is true of a whole kingdom is written once, with the towns and villages it holds for. The list also has the colours of the walls, the roofs and the light, and the lamp that hangs by the door.

**Each model comes twice:** in full, and light, with few triangles, for whoever sees it from across a street. It also says what one bumps into, as a few simple boxes and drums. Whatever is outside of them is free, so one can walk under an arch.

A creature has a few numbers beside its models: how tall it is, how far its wings reach and how fast it flies. The program compares the sizes with the models. A creature that flies has two models, one with folded wings and one with spread ones, and the list says around which spot each wing turns.

The people of the streets work the same way. Each race has a model of a female and of a male, and each kingdom’s guards have one in their uniform. Beside them is a list of where a body bends, so that a game can make it walk, and which of its colours may change. For every town the program then writes down how many in a hundred are of each race, counted from the Atlas’s own people, and which guards stand at which gate.

Beside each model is a picture of it with a person for scale, made without a browser or a graphics card, so that a pull request shows what changed.
