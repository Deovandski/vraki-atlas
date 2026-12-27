# The status row at the foot

- **A row in the debug style stays in sight at the foot of every page** (Deovandski, 2026-12-27: "have it on the bottom in the footer. We will have a sticky footer with a debug style (like debug stats) with the row being dynamic like when its loading stuff it show info on that, but also gpu, memory, etc on the right side."). It is `src/components/reusable/StatusBar.astro`: `loading.ts` beside it counts what is still loading, and `status-stats.ts` writes the live stats.
  - **Whatever loads after the page goes through it:** `loading('the towns', …)` around a promise (an `import()`, a `fetch()`), or `loadingPicture()` for a picture in an SVG. The words follow "Loading", so they are short and plain.
  - **Something that is asked for again and again gets a name** (the third argument, such as its address), so that it counts once. The clock of the map changes the towns every day: without it the row would never say Ready.
  - Pictures with `loading="lazy"` count by themselves.
  - **A stat shows what the browser really tells,** or n/a. There is no such thing as how busy the graphics card is.
  - The map on other websites runs the same code but has no row.
