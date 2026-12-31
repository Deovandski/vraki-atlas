---
title: Translations
order: 139
group: world
summary: The rules that every project translates by, and how each name is spelled in each language.
chart:
  title: How does a name get its spelling in Japanese?
  steps:
    - { kind: start, title: "A text with a name in it", text: "in any of the projects" }
    - { kind: decision, title: "Is the name in the glossary?", branches: [
        { label: "Yes", steps: [{ kind: end, title: "It is written that way", code: "translations/glossary/ja.json" }] },
        { label: "Not yet", steps: [
          { icon: "📜", title: "The rules say how", text: "by sound, or translated", code: "translations/rules.json" },
          { kind: store, icon: "📖", title: "It goes into the glossary", text: "for every other project", code: "npm run translations -- --add" }] } ] }
sheet:
  reads: "`translations/`"
  writes: "`npm run translations` puts the lists from A to Z. The build writes a file for each language for the page, without what is only Behind The Scenes"
  checked: "`npm run translations -- --check` and `tools/test-translations.ts`"
  code: ["translations/README.md", "src/translations/translations.ts", "src/translations/check.ts", "tools/translations.ts", "tools/data/steps/translations.ts", "src/pages/translations.astro"]
why:
  - { what: "One home for the rules", because: "Deovandski, 2026-12-31: “That way all #HusbandOutWorld projects follows the same rules.” Before that, eight repositories had rules of their own, and six of them still said that a name is never translated." }
  - { what: "The translations stay in the projects", because: "A translation belongs to its English sentence, and both change together. Only what the projects share is here.", guess: true }
  - { what: "Every rule says whose word it is", because: "So that nobody takes a habit of the translators for a ruling by Deovandski, or the other way round.", guess: true }
papers: [one-name-in-fifteen-languages]
see: { page: "translations/", name: "The Translations page" }
---

The rules are a list with one line for each: what to do, and whether Deovandski ruled it, the projects had it written down, or the translators simply do it. Some are only for one project, such as the official D&D words of the campaign.

A glossary has three lists that every project reads: coined names, names made of plain words, and words of the world. After those come short lists that only one project needs. It also says how the language speaks to the reader, how strong its swear words are, and how each character talks.

The check looks for what went wrong while the glossaries were apart: one name with two spellings, a spelling in the wrong script, a remark that a program would show to a reader. A name may have two spellings only while a question about it is open.

The projects read the files from here when they translate or when they are built. A changed spelling reaches the texts that are translated already only once somebody goes through them.
