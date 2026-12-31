# AI Disclosure

This repository was built with an AI assistant, **Claude** (by Anthropic), working from Deovandski's map and direction. This page says plainly which parts are human work, which parts the AI wrote, and how the two fit together.

## The short version
- **The world, its map and its names are human-made.** They are Deovandski Skibinski Junior's, with artwork by Mitsukiven and Feiourm. This repository keeps no copy of the map or its pictures: they come from [HusbandOutWorld](https://github.com/Deovandski/HusbandOutWorld) when the site is built.
- **No image model was used.** The pixel pictures of the cities and villages are drawn by code the AI wrote, from the layouts. They are called Pixel (AI). The ones by Mitsukiven and Feiourm, who go over them, have a type of their own, Pixel (Mitsukiven & Feiourm).
- **The editor is AI-written:** the website's code and its own text, the tools and the docs.
- **The world map was drawn by people, and its seasons were made with AI.** Mitsukiven and Feiourm drew the original world map. On top of it, AI was used to change the map's own layers, so that it has a spring, a fall, a winter and snowy days, and above all to turn one season into the next. No image model was used, and the original map is unchanged. The reasons are in the [white paper](docs/white-paper/16-four-seasons-on-one-map.md).
- **The drafts are AI-made proposals.** Claude traced the city layouts from Deovandski's sketches, proposed the village layouts along the map's roads, and proposed the zones, which he approved on 2026-12-24. Every item in a layout says whether it was drawn or stated by the author, or proposed by Claude. No layout is official until Deovandski approves it.
- **A human decides.** Deovandski directs the work, edits the map, sets the rules and chooses what becomes official.

## Attribution statement
Modeled on the questions in IBM's [AI Attribution Toolkit](https://www.research.ibm.com/blog/AI-attribution-toolkit):

> **AI system:** Claude, a large language model by Anthropic, used as an assistant with access to the repository files (December 2026).
> **Human contribution:** the world, its map and names, the idea of this editor, the rules, and the review and approval of changes.
> **AI contribution:** designing and coding the editor and its tools; drafting the layouts and the zones; writing the docs.
> **Human modification:** Deovandski reviews and requests changes.
> **Accountability:** Deovandski Skibinski Junior.

## File by file

| Path | Where it comes from | What the AI did |
|---|---|---|
| [danger/](danger), [src/danger/](src/danger), the Danger panel | Deovandski's rulings on danger and road events (2026-12-04 to 2026-12-26), the World Lore, the Vraki West March campaign's encounters, and the road events of Sinoi the Fisherman. | Gathered the rules with their sources, proposed the rest (marked), worked out the bandit levels by year from the faction history, and wrote the check and the panel. |
| [daylight/](daylight), and day and night on the map | Deovandski's request of 2026-12-26, and what the World Lore says of the sun, the moon and the Time Keeper. The Time Keeper and the Bahyum-meter are HusbandOutWorld's. | Proposed the numbers marked `proposed`, wrote the code that works out the sun and the moon and draws them, and wrote the white paper's chapter. |
| [docs/white-paper/](docs/white-paper) | Deovandski's requests and rulings, quoted word for word, and the research done with him. | Did the measuring and the reading, and wrote the chapters. |
| [drafts/factions.json](drafts/factions.json) | The factions, dates and events in the World Lore and the novels. | Proposed the other dates, how strong each faction is where, and fifteen new factions. Deovandski approved them on 2026-12-24, all but one. What the lore already said is marked `written`, with its source; what still waits for him is marked `proposed`. |
| [drafts/layouts/](drafts/layouts) | Deovandski's sketches, map and World Lore. | Traced the cities; proposed the villages. Found the gates where the world map's roads meet the streets, and traced Sanbi again. Each item's `basis` says which. |
| [drafts/unplaced.json](drafts/unplaced.json) | Names in the World Lore. | Listed the ones no map shows. |
| [facts/](facts), [src/facts/](src/facts) | Bahyum Castle and the Nari Caverns in the World Lore, and Deovandski's rulings of 2026-12-25. | Gathered the facts, proposed the rooms and limits marked `proposed`, and wrote the check and the examples. |
| [.github/](.github), the docs and this page | The template. | Written by the AI. |
| [life/](life), and everything that moves on the map | Deovandski's request of 2026-12-26, the Flingas, Wingas, embassies and travel rules of the World Lore, and the look of the city views. | Gathered the rules with their sources, proposed the rest (marked), and wrote the program that moves everything and draws the sprites. No image model was used. |
| [models/](models), [src/models/](src/models) | The lore, the illustrations by Mitsukiven and Feiourm, and Deovandski's request of 2026-12-30. | Described each shape part by part, measured it in the illustrations, proposed what they don't show (marked), chose clothes, colours and a place for each person of the World Lore where it doesn't say (marked), and wrote the program that makes the model files and the page that shows them. No image or 3D model generator was used. |
| [people/](people), [src/people/](src/people) | The kingdoms, races, professions and naming rules of the World Lore, and Deovandski's requests of 2026-12-25. | Wrote the name lists, the numbers, the traits, vices and secrets, and the program that makes the people. Wrote the program that copies the profiles of the World Lore's people and marks spoilers; their words are Deovandski's, shortened, polished and translated with AI on husbandoutworld.com. Deovandski approved the people of each region. |
| [people/adventurers.json](people/adventurers.json), the Adventurers page | The adventurers, embassies, quests and nari gels of the World Lore, and Deovandski's request of 2026-12-26. | Gathered what the lore says, with its sources, proposed the rest (marked), wrote what the famous ones are known for (approved by Deovandski on 2026-12-26), and wrote the page. |
| [people/faces.json](people/faces.json), [src/people/face-parts.ts](src/people/face-parts.ts), and the faces on the Adventurers and People pages | Deovandski's request of 2026-12-26, the races and clothes of the World Lore, and, for the eight adventurers of the lore, the illustrations by Mitsukiven and Feiourm. The guards' armour follows their illustration of the guards. | Wrote the program that draws every part pixel by pixel and puts a face together from who somebody is. No picture comes from an image generator. |
| [public/icons/](public/icons), [public/link-preview.jpg](public/link-preview.jpg) | The template's placeholders. | Laid out by the AI. |
| [seasons/](seasons), and the seasons on the map | The world map by Mitsukiven and Feiourm and its layers, and Deovandski's requests and rulings of 2026-12-26. | Wrote the code that made the other seasons out of the painting's own layers, with no image model, proposed the days and the snow, and wrote the code that turns one season into the next. Wrote the code that draws the Pixel (AI) towns in every season. |
| [shops/](shops), and the shops in the layouts | Deovandski's request of 2026-12-30, the shops of Sinoi the Fisherman, and the trades of the people of Vraki. | Made the list, proposed eight of the medieval shops and what each type looks like, and wrote the program that found a spot for each shop. |
| [sounds/](sounds) | Deovandski's requests of 2026-12-31, the novels and the World Lore, and the sound effects of [Sinoi the Fisherman](https://github.com/Deovandski/Sinoi-the-fisherman). | Wrote the program that made those effects, in that repository. Collected what the books say about the voices of animals, the ground and the water, proposed whatever they don't say, and wrote the program that works out what each place sounds like. No recording and no sound model was used. |
| [src/](src) | Deovandski's idea; the layout, Settings and shared components of [Deovandski-repo-template](https://github.com/Deovandski/Deovandski-repo-template). | Designed and coded the editor and its text. |
| [src/content/specs/](src/content/specs), the Tech Specs and About pages | The code and the white paper of this repository, and Deovandski's words where they are quoted. The pictures on the About page are of the project's websites, with the art of Mitsukiven and Feiourm. | Wrote the specs, the flowcharts and the summaries, and took the pictures. A reason that was worked out afterwards says so. |
| [src/shared-map/](src/shared-map), the map on other websites | The Atlas's own map, the map and the trip planner of husbandoutworld.com, and Deovandski's request of 2026-12-26 that the websites share it. | Separated it from the editor, brought over what the lore's own map could do, chose what is handed over and how a page asks for it, and wrote the example page. |
| The backers shown in the editor ([The-Lenders-of-Vraki](https://github.com/Deovandski/The-Lenders-of-Vraki)) | Deovandski's game idea, and the factions of the World Lore. | Proposed every bonus and catch; approved by Deovandski on 2026-12-24. |
| The zones shown in the editor ([world/zones.json](world/zones.json)) | The regions already on Deovandski's map. | Proposed the 53 zones; approved by Deovandski. |
| [tools/](tools) | The template, plus `data.ts` and `apply.ts`, made for this editor. | Written by the AI. |
| [trade/](trade), the Trade page | The Economy, Laws and Treaties, Flora, Fauna and Beasts of the World Lore, Deovandski's spreadsheet of prices, and his request of 2026-12-26. | Gathered the goods, prices, holders and laws with their sources, proposed the rest (marked), and wrote the check and the page. |
| [views/](views), [drafts/pixel.json](drafts/pixel.json) | The layouts, and the pixel look of Sinoi the Fisherman. | Wrote the code that draws every place's city view ([src/atlas/pixel/](src/atlas/pixel)) and chose the colours, roofs and special buildings, all for Deovandski to change. Placed the spots the games need (markets, docks, workshops), marked `proposed`. |
| [weather/](weather), [src/atlas/weather.ts](src/atlas/weather.ts) | The climate tables and places of the World Lore, the weather of Sinoi the Fisherman, the dated weather in Vols 1 to 3, and Deovandski's requests and rulings of 2026-12-26 and 2026-12-27. | Wrote the steps that turn a date into weather in three languages, proposed the odds of each climate, which Deovandski approved, the winds and how the mountains shape them, and picked the fixed number that matches the books. Wrote the program that draws the clouds and the rain on the Atlas, after Sinoi the Fisherman's. Drew the signs of the light weather in code, and wrote what draws it, here and for Godot. Wrote the graphs, the map of the odds and the sums of the Climate/Weather page, and proposed how long the warm and cool spells Deovandski chose last. No image model was used. |

## Contributing
If you used AI for a contribution, say so in the PR description and add a line to the table above.

Every issue, pull request or suggested code from anyone other than Deovandski is flagged (the `needs-deo-interview` label) for him to talk with you first. Nobody, human or agent, runs its code until he has reviewed and approved it.

© Deovandski Skibinski Junior.
