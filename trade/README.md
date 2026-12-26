# Trade between the regions

What is traded in Vraki, who makes it best, and what the law says, for every game in any engine. Deovandski asked for it on 2026-12-26: "I want you to work with the atlas to establish ground rules, regions, etc. because there is one core thing in the word rules which is tied to comparative advantage."

[trade.json](trade.json) is the one file. It is a draft, shown on the site's Trade page. It gives the start and the limits. **The market itself belongs to each game:** no price of a day, no event and no deal is written here.

| List | What it holds |
|---|---|
| `regions` | The four Economic Regions, by the ids of `people/regions/`, and what each is known for |
| `goods` | What is traded. `price` is the usual price at home in Pearls, for one `unit`. `tier` is its Distance Cost Tier. `holders` are the regions with the comparative advantage. `season` is there when it comes in one season, by the calendar's name. `makers` are trades of `people/trades.json`, for a game that wants somebody who makes it |
| `routes` | What it costs to carry one unit between two regions: first for tier 1, then for tier 2. The same in both directions |
| `law` | What the Prosperity Treaty and the lore say about the comparative advantage |
| `moves` | What can make a price go up or down. How much is up to the game |
| `limits` | What every game keeps |
| `free` | What each game decides |

- **`basis` says whose word a line is,** as in the [fact sheets](../facts/README.md). A good marked `written` has its price and its holders from the lore. Its `makers` are proposed.
- **An id never changes.** A game keeps ids in its saves.
- **The prices come from Deovandski's spreadsheet** `Formulas - Economy.xlsx` in HusbandOutWorld, rounded to a Pearl. Where it says that carrying a good to a region costs nothing, that region is a holder. Where the World Lore says more than the spreadsheet, the World Lore wins: Fanchaki farms are everywhere, and only Freeish has the advantage in large ones.
- **After an edit** run `npm test`: it checks the ids, the regions, the trades and the sources (`src/trade/trade.ts`).
- `format` goes up only when an older reader would misread the file. Skip a key or a list you don't know.
