# Why Astro + TypeScript

> From Deovandski-repo-template, kept as it was written. Vraki Atlas is an internal, English-only tool, so it has no translations and no files for AI readers (`tools/llms.ts`); what the text below says about them applies to the other repositories.

Claude Code and Deo bashed heads on the technical architecture for the template. This page records how that went, the pros and cons we weighed, and why we landed on **Astro + TypeScript**. Read it before proposing a different stack, so the same argument doesn't have to happen twice.

## How we got here

1. **Claude's first cut was plain HTML and JavaScript.** It copied vraki-windows: one hand-written page with no build step, and a Node script with one dependency for translations. It worked, but nobody had chosen it. It was a default carried over from the last repo.
2. **Deo asked why not Astro or TypeScript**, given that the Deovandski site already uses Astro, and asked for the pros and cons.
3. **Claude laid them out** and first recommended a middle path: keep plain JavaScript and add type checking through comments (`// @ts-check` and JSDoc), with no build step.
4. **Deo changed the question.** Claude does the grunt work in these repos, so the stack should make Claude's work easier and safer. And one template has to fit small and big repos alike, so a repo can grow without being moved to a new stack later.
5. **With those two goals, Astro + TypeScript won.** Claude agreed and rebuilt the template on it.

## The options

### Plain HTML and JavaScript
**Pros**
- No build step: open the HTML file and it works.
- Almost nothing to install or upgrade. Fast CI.
- Anyone can read and edit it.

**Cons**
- The header, footer and Settings dialog get copied into every page. Fine for one page, painful at ten, and every copy is a place to forget an edit.
- No types: a typo in a setting name or a wrong argument only shows up when someone happens to run that code.
- Bigger sites end up rebuilding what a framework already has (layouts, Markdown pages, page lists).

### TypeScript (for the scripts and tools)
**Pros**
- Type errors catch mistakes before anything runs, and editors autocomplete properly.
- Current Node runs `.ts` files directly by stripping the types, so the tools need no compile step.

**Cons**
- Browser code needs a build step to turn TypeScript into JavaScript (Astro does this for free).
- A few more files: `tsconfig.json`, `@types/node`.

### Astro
**Pros**
- Layouts and components: the header, gear and dialog are written once.
- Content collections: a folder of Markdown files with a schema, so a big repo adds content by adding files, and a file with a missing or wrong field fails the check.
- Pages are files: `src/pages/about.astro` becomes `/about/`.
- The same stack as the Deovandski site, so what is learned in one repo carries over.
- It outputs plain HTML, which is exactly what the translation tool needs (Deovandski#87 already planned to translate Astro's built pages).

**Cons**
- A build step, and a bigger dependency tree (Astro, Vite and friends).
- Astro releases a new major version now and then, and some of them change things.
- More than a one-page site strictly needs.

## Why Astro + TypeScript won

**Claude does the grunt work, so the stack should catch Claude's mistakes.**
- `npm run check` type-checks the scripts, the tools, every `.astro` file and every content file against its schema. Claude gets a list of exact errors to fix instead of discovering a broken page later, or never.
- Components mean one edit per change. Without them, changing the footer means editing every page, and missing one is easy at scale.
- Astro and TypeScript are widely used and well documented, so Claude knows them well and makes fewer guesses.
- The conventions are written down in CLAUDE.md ("Where things go"), so every repo made from the template is laid out the same way.

**Small and big repos alike, with no move to a new stack later.**
- A small repo is one page (`src/pages/index.astro`) inside the shared layout. That is barely more than the plain HTML version.
- A big repo adds pages and content collections to the same structure. Going from one page to a hundred never means switching stacks.
- The translation tool works on the built pages, so it doesn't care whether a page came from a component, a Markdown file or a collection. It now finds nested pages (`/notes/first-note/`) and keeps links inside the reader's language.

**What we gave up, on purpose**
- **"Open the HTML file and it works."** Now it's `npm run dev` for English or `npm run build` and `npm run preview` for every language. Claude runs those anyway.
- **A tiny dependency list.** Upgrades get their own PR and go through check, build and a look at the pages.
- **vraki-windows stays plain HTML.** It's a finished one-page archive site, and moving it would be churn. If it ever grows, the template is ready.

## How the pieces fit

```
src/ (English, Astro + TypeScript)  ──astro build──▶  dist/  ──tools/i18n.ts build──▶  _site/  ──▶  GitHub Pages
                                                                  ▲                          ├─ /…          English
                                       content/i18n/<lang>/  ─────┘                          └─ /<lang>/…   each language
```

- `site.config.json`: the one place for the address, the base path and the language order.
- `npm run check`: types and schemas. `npm run build`: Astro, then translations. `npm run preview`: serves `_site/` the way GitHub Pages does.
- `npm run init -- <repo-name>`: the first step in a new repo. It fills in the name everywhere and keeps the stored translations matching.
- `tools/llms.ts` runs last, on `_site/`: `llms.txt`, `llms-full.txt`, an `index.md` Markdown copy next to every English page, `sitemap.xml`, and `robots.txt` at a domain root. It reads the finished pages, so it sees exactly what visitors see, and it runs after the translations so the sitemap only lists languages that are translated enough to be indexed (`INDEX_COVERAGE`).

## How the city views travel

Added for this repository on 2026-12-24. Deovandski asked for one source of the city, kingdom and village views, which every game takes, and where a picture can be replaced.

```
drafts/layouts/<id>.json ─┐
drafts/pixel.json ────────┤
drafts/scenery.json ──────┼─ npm run views ─▶ views/ ─▶ HusbandOutWorld content/city-views/ ─┬─▶ Sinoi the Fisherman
drafts/pictures/<type>/ ──┘                                                                 └─▶ The Lenders of Vraki
```

- **A view** is one data file per place (spots, ways out, lamps, where a person can walk) and one picture per background type. `pixel` (Pixel (AI)) is the first type, and `pixel-illustrators` goes over it, one picture at a time. The data is the same for every type, so an oil painting of Sanbi needs no new spots.
- **Drawn, unless someone made one:** `src/atlas/pixel/` draws the pixel picture from the layout. A picture in `drafts/pictures/<type>/` takes its place.
- **The country around a town is read, not guessed:** `tools/scenery.ts` traces HusbandOutWorld's world map into `drafts/scenery.json` (what the ground is on every 2 x 2 map units), so a delta stays a delta. The editor draws the same pictures in the browser, and can't read a 48 megapixel map there, which is why the trace is a small file of its own.
- **Committed, though it could be built:** the other repositories copy files and never run this one's code, and a pull request here shows each picture that changed. CI runs `npm run views -- --check`, so the folder can't fall behind the layouts.
- **Pulled, not pushed:** HusbandOutWorld's own workflow looks here several times a day and keeps one pull request open. Sinoi the Fisherman does the same with HusbandOutWorld, and The Lenders of Vraki reads the newest ones at each build. That way no repository holds a key to another, and Deovandski sees every step before it lands.
- **What the games count on:** the ids of places, spots and exits, the framing, and the `format` number. The format is in [views/README.md](../views/README.md).

## Making the site readable by AI tools

Background: Deovandski/Deovandski#147. An outside AI reader couldn't read the Deovandski site at all. The usual causes: some AI tools and company networks block `*.github.io`; search-based assistants only see pages Bing or Google have indexed, and new sites usually aren't; fetchers ignore `#fragments`, drop hidden content, don't run JavaScript and cut off long files. The fix there (Deovandski/Deovandski#150) is built into the template, so every repo starts with it:

- **`llms.txt`** ([llmstxt.org](https://llmstxt.org/)): the site's title and summary, then one line per page with its description, linked to the page's Markdown copy. Pages in a folder (a content collection) get their own section.
- **Markdown copies** (`<page>/index.md`): the page's `<main>` only, with no menu, footer, scripts, buttons, hidden text or `data-llms-skip` decorations.
- **`llms-full.txt`**: every page in one file. Past about 200 KB, `llms.txt` warns that readers may cut it off.
- **`sitemap.xml`**, and `<link rel="alternate" type="text/markdown">` in every page's head pointing to its copy and to `llms.txt`. The footer links both text files, the same as the Deovandski site.

### How to test

1. `npm run build`. The last line says how many pages, Markdown copies and sitemap URLs were written.
2. `npm run preview` and open `/llms.txt`, a page's `index.md` and `/sitemap.xml`. Check that each page is listed with its description, that the copies hold the page's text and nothing from the menu or footer, and that every link is a full address.
3. After a deploy, ask two different AI assistants (say Claude and ChatGPT) to read `https://<address>/llms.txt` and summarize the site. If one can't reach github.io at all, that is the blocking described above, not a bug in the files.

## When to revisit this

- Astro stops being maintained, or a new major version would mean rewriting most pages.
- Most repos turn out to need an app (a backend, logins, live data) rather than a static site.
- Node's type stripping goes away, and the tools would need a compile step.

If any of these happen, write the new options down the same way, pros and cons, and decide together again.

-Deo & Claude Code
