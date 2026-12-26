---
title: Districts
order: 85
group: towns
summary: The parts of a kingdom or a city that have a name of their own.
chart:
  title: How a district gets its name
  steps:
    - { kind: start, icon: "🏘️", title: "A part of a city" }
    - { kind: decision, title: "Does the lore or Deovandski name it?", branches: [
        { label: "Yes", steps: [{ title: "Stated or drawn", text: "HusbandOutWorld shows it on its map too" }] },
        { label: "Not yet", steps: [{ title: "Proposed", text: "it is shown here only, until Deovandski decides" }] } ] }
    - { kind: end, icon: "🗺️", title: "In the Districts layer", text: "on the world map and in the city’s layout" }
sheet:
  reads: "The kinds `district` and `level` in `districts` of `drafts/layouts/`"
  checked: "`tools/test-districts.ts`"
  code: ["src/atlas/districts.ts", "drafts/layouts/README.md"]
why:
  - { what: "Sanbi has five", because: "Deovandski said on 2026-12-26 that the names on two older pictures of Sanbi “are districts of Sanbi Kingdom”, with Sanbi Central as a new one. The village Sanbi East is a place of its own." }
  - { what: "Neighbours share every corner", because: "Moving a border moves it for both, as with the zones, so no gap can open between them.", guess: true }
  - { what: "Gandew has no others", because: "Its three levels already divide it.", guess: true }
papers: [every-town-has-a-layout]
see: { page: "", name: "The map, with Districts on" }
---

A district is a shape in a city’s layout, over its streets and houses. It changes nothing about the city’s picture, its roads or its gates.

The layer is off at first. Turned on, it colours the ground of each district and writes its name. A district can be picked, renamed and reshaped like a zone, and a corner that two districts share moves for both.

Sanbi’s names are Deovandski’s, with borders drawn by Claude. The districts of Forway, Tolerideme and Freeish were Claude’s proposals, from hints in the books and the World Lore, and Deovandski approved them on 2026-12-26.
