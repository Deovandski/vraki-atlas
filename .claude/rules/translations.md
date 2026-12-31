# The translation rules and the glossaries

- **How the projects of #HusbandOutWorld are translated is kept here** (Deovandski, 2026-12-31: "transfer all the glossary and translation rules to the atlas as well and have a new page on the atlas that displays these rules. That way all #HusbandOutWorld projects follows the same rules."): `translations/` holds the rules, one glossary for each language, and what isn't settled. The format is in [translations/README.md](../../translations/README.md), and the checks are `src/translations/check.ts`.
  - **The translations stay in each project,** and so does the text that a glossary is about. Never translate a project's text here.
  - **After an edit run `npm run translations`** (CI runs `--check`). New names of a batch go in with `-- --add <file>`, which never changes a spelling that is there.
  - **`ruled` needs Deovandski's word and its source.** What the translators do by themselves is `practice`. Never settle a line of `questions.json` for Deovandski.
  - **Cities, villages and other coined names go by sound or stay as in English; names made of plain words are translated** (the last part is HusbandOutWorld issue #310; that cities and villages are coined is an older rule of its glossaries). A name that is both gets two entries, told apart by brackets at the end: `Pharaohs (guild)`.
  - **Two entries never say one name in two ways,** also when one is the plural or a part of the other (`Sigil Rings`, `Three Smart Ladies`): `npm test` says so. Where it is meant, a note under `about` says why.
  - **A remark never goes inside a spelling,** because programs show the spellings: it goes under `about`.
  - **A name that is only in Behind The Scenes or in an unpublished volume** also goes into `behind-the-scenes.json`. The website of the Atlas shows none of those.
  - **A changed spelling doesn't change what is translated already.** Say in the pull request which projects have the old one, so that the translators go through them.
  - **The projects count on** the names of the files, the lists and the ids, and on `format`. A new key may come at any time. Tell the projects before changing one: HusbandOutWorld, the Vraki West March campaign, vraki-windows, SoundAlike, Sinoi the Fisherman and The Lenders of Vraki read them.
