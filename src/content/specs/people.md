---
title: People and their faces
order: 100
group: world
summary: Everybody who lived in Vraki over seven centuries, in one small file, each with a face that is never stored.
chart:
  title: Somebody in a year
  steps:
    - { kind: store, icon: "📜", title: "The people of a region", text: "each person once, with the years something changed", code: "people/made/" }
    - { icon: "📅", title: "Choose a year", text: "who is alive, where, and what they do" }
    - { icon: "🧬", title: "Work out the face", text: "from the parents, the age and the trade" }
    - { kind: end, icon: "🙂", title: "The same person, with the same face, in every game" }
sheet:
  reads: "The rules and names in `people/`"
  writes: "`people/made/<region>.vppl.gz` and `people/faces.vpfc.gz`"
  checked: "`npm run people -- --check`, `npm run faces -- --check` and their tests"
  code: ["people/README.md", "src/people/make.ts", "src/people/face.ts", "src/people/face-parts.ts", "src/people/adventurers.ts", "people/read.gd"]
why:
  - { what: "Each person is stored once, and not once a year", because: "It was measured first. A full list every five years took 151 MB to download, and this way takes 6 MB." }
  - { what: "Approved people are never made again", because: "A saved game knows a borrower by number, and that number would turn into a stranger." }
  - { what: "Faces are drawn by a program", because: "No image model is used. The parts are drawn pixel by pixel, and a family looks like one." }
papers: [four-hundred-thousand-people]
see: { page: "people/", name: "The People page" }
---

About 10,000 people are alive in each of the four regions at any time. A program made them from the lore’s own rules: its races, its trades, and the way a badge name is made. They aren’t lore. The people of the lore are written by hand, and have only what the lore says about them.

A person is one row: when they were born, who their parents are, and the years in which their home, trade, guild or partner changed. The list of any year is worked out from that.

- **The page** opens one region’s file, unpacks it in the browser, and works out the year from there.
- **A face** is 48 by 48 pixels. It comes from who somebody is, so nothing has to be saved. The games have their own reader, and finished faces to check it with.
- **Adventurers** are people on this list whose trade that year is a rank of adventurer. What is true about them in every game is one more file.
