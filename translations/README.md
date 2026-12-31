# Translations

How every project of #HusbandOutWorld is translated, and how each name is spelled in each language. This is the one home of both. Deovandski, 2026-12-31: "transfer all the glossary and translation rules to the atlas as well and have a new page on the atlas that displays these rules. That way all #HusbandOutWorld projects follows the same rules."

The [Translations page](https://atlas.husbandoutworld.com/translations/) of the Atlas shows them. The translations themselves stay in each project.

| File | What it holds |
| --- | --- |
| [rules.json](rules.json) | The rules, the languages, what stays in Latin letters everywhere, and what each project reads |
| [glossary/](glossary) | One file for each language: how names are spelled, and that language's own rules |
| [questions.json](questions.json) | What isn't settled yet, and who can settle it |
| [behind-the-scenes.json](behind-the-scenes.json) | The entries that the Atlas's website doesn't show, because they give something away |

## Reading them

Take the files from `https://raw.githubusercontent.com/Deovandski/vraki-atlas/main/translations/` (`rules.json`, `glossary/ja.json`), or from a clone of this repository. `format` is 1; it goes up when an older reader couldn't read the files any more. A new key may come at any time.

Before translating, read `rules.json` and the glossary of your language. A project that needs the spellings in a program looks a name up like this:

1. **In `names`, `landmarks` and `terms`**, and then in the lists of `projects` that `rules.json` gives for the project (`projects[].words`).
2. **An entry may end in brackets** to tell two things with the same name apart: `balls (currency)`, `Sanbi shit (noun)`. Never show the brackets.
3. **A name that isn't there** stays as in English in the languages whose `names` is `latin` in `rules.json`. In the others it is missing: add it.
4. **What is in `keep_as_is`,** in `rules.json`, in its project and in the glossary, is never written another way.

Don't keep a copy that somebody edits. A build that can't fetch the files may keep the last ones it got.

## A glossary

| Key | What it holds |
| --- | --- |
| `rule` | How this language writes names, in a few sentences |
| `register` | How it speaks: to the reader, in the voice of each character, and how strong its swear words are |
| `formats` | Dates, captions, the titles of chapters |
| `notes` | Rules for single words, and rulings about this language |
| `keep_as_is` | What stays in Latin letters in this language only |
| `names` | Coined names: people, places, creatures, guilds |
| `landmarks` | Names made of plain words, translated: landmarks, businesses, inns, books, water regions |
| `terms` | Words of the world: soul energy, sigil ring, the names of pages |
| `projects` | Words that only some projects need. What each list is for is in `rules.json`, under `words` |
| `about` | What to know about an entry, by `<list>/<entry>`. A remark never goes inside a spelling, because programs show the spellings |

## Whose word a rule is

- **ruled:** Deovandski said it.
- **written:** the projects' own rules said it before they came here.
- **practice:** the translations already do it, and nobody has ruled on it.
- **proposed:** it waits for Deovandski.

## Changing them

- **A new name** is added the first time it is translated. Write a file such as `{ "list": "names", "languages": { "ja": { "Sanbi": "サンビ" }, "zh": { "Sanbi": "桑比" } } }` and run `npm run translations -- --add <file>`. With `"behind": true` the Atlas's website doesn't show the names. The lists are `names`, `landmarks`, `terms` and the ones under `words` in `rules.json`.
- **A spelling that is there already** never changes that way. Change it by hand, in the pull request that says why, and tell the projects: texts that are translated already keep the old one until somebody goes through them.
- **`npm run translations`** puts every list from A to Z and says what is wrong. CI runs it with `--check`.
- **`npm run translations -- --of "Soul Wood"`** says how a name is spelled in every language.
- **A rule** is `ruled` only with Deovandski's word, and its `source` says where that is. Its `id` never changes.
- **A question can list its `names`,** so that a program leaves them as they are until it is answered. The campaign does this with its place names in Portuguese and Spanish.
- **An answered question** leaves `questions.json`, and the answer goes into a rule or a glossary.

## Where they came from

Until 2026-12-31 the rules stood in the `CLAUDE.md` of eight repositories, and each had glossaries of its own. They were put together here. HusbandOutWorld's won wherever they disagreed, because most of Deovandski's rulings were written there (HusbandOutWorld issue #310 above all).
