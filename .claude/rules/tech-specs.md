# The About page and the Tech Specs

- **Tech Specs** (Deovandski, 2026-12-26: "On the Vraki Atlas create an about page and tech specs pages"): one file per part in `src/content/specs/`, and each gets a page of its own (`src/pages/tech-specs/[id].astro`). **When a part changes, its spec changes in the same pull request.** A new part is a new file with an `order` between its neighbours; the list, the numbers and "Before" and "Next" follow. The front matter is checked by `src/content.config.ts`, and the build stops when a spec names a file or a white paper chapter that is gone (`src/lib/specs.ts`).
  - **What goes in one:** a flowchart, the spec sheet (what it reads, writes, keeps in the browser and is checked by, and its code), how it works in a few short paragraphs, and why. The research stays in the white paper, and `papers` links to it.
  - **Reasons come from the record** (the white paper, these rules, a pull request), quoted when they are Deovandski's words. One that was worked out afterwards has `guess: true`, and the page says so.
  - **No number that grows is typed.** Count it at the build, in `counted()` in `src/lib/specs.ts`.
  - The wording rules of the site and of the white paper hold here too: Deovandski and the illustrators by name, and no spoilers.
- **The websites of the project are listed once,** in `src/lib/sites.ts`: a card on the About page is an item there, with its picture in `src/assets/sites/` (960 x 600, of the live site). List only a website that is live. The Writers' Room is linked straight to its page, which asks before it shows spoilers.
