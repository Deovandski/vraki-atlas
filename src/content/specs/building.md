---
title: Building, checking and publishing
order: 170
group: out
summary: What happens between a pull request and the live website.
chart:
  title: From a pull request to the website
  steps:
    - { kind: start, icon: "🌿", title: "A pull request" }
    - { icon: "🧪", title: "The checks", text: "layout of the code, types, tests, city views, white paper, build, people, faces, photos, secrets" }
    - { kind: decision, title: "All green, and Deovandski agrees?", branches: [
        { label: "Yes", steps: [{ title: "Merged" }] },
        { label: "No", steps: [{ kind: warn, title: "Back to work" }] } ] }
    - { icon: "⚙️", title: "The website is built again", text: "after a merge, and once a day" }
    - { kind: end, icon: "🌐", title: "GitHub Pages" }
sheet:
  reads: "The repository, the pictures of HusbandOutWorld, and the backers of The Lenders of Vraki"
  writes: "`_site/`, which goes to GitHub Pages"
  checked: "GitHub Actions, on every pull request"
  code: [".github/workflows/ci.yml", ".github/workflows/pages.yml", "tools/", "perf-budget.json", "package.json"]
why:
  - { what: "Astro and TypeScript", because: "The type check finds a mistake before a page breaks, and a small repository can grow without a new stack. The whole discussion is in `docs/ARCHITECTURE.md`." }
  - { what: "Building and publishing are two jobs", because: "When GitHub has a hiccup while publishing, only that part runs again." }
  - { what: "Lists are A to Z, one item on each line", because: "Many pull requests are open at once, and they should not meet on the same line." }
---

The website is plain files. There is no server and no database, so whatever a page shows was either built beforehand or is worked out in the browser.

- **Tests** run without a browser. The model of the editor, the weather and the odds are all code without a screen. Two badges in the README say how many tests pass and how much of the code they run, and are drawn again after each merge.
- **What is made from something else** is checked against it: the city views, the faces, the sprites and the examples. When one is out of date, the check says so.
- **Each page has a budget** for how much a visitor downloads. A page over its budget gives a warning.
- **No photo with a location** can be merged, and neither can a key or a password.
