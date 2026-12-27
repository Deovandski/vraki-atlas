# Trade between the regions

What is traded in Vraki, who makes it best, and what the law says, for every game in any engine. Deovandski asked for it on 2026-12-26: "I want you to work with the atlas to establish ground rules, regions, etc. because there is one core thing in the word rules which is tied to comparative advantage."

[trade.json](trade.json) is the one file. It is a draft, shown on the site's Trade page. It gives the start and the limits. **The market itself belongs to each game:** no price of a day, no event and no deal is written here.

| List | What it holds |
|---|---|
| `regions` | The four Economic Regions, by the ids of `people/regions/`, and what each is known for |
| `goods` | What is traded. `price` is the usual price at home in Pearls, for one `unit`. `prices` is `steady` or `moving`. `tier` is its Distance Cost Tier. `holders` are the regions with the comparative advantage. `season` is there when it comes in one season, by the calendar's name. `makers` are trades of `people/trades.json`, for a game that wants somebody who makes it |
| `routes` | What it costs to carry one unit between two regions: first for tier 1, then for tier 2. The same in both directions |
| `prices` | The two kinds of prices. `rules` says how they work. `services` lists the services that barely change. See below |
| `law` | What the Prosperity Treaty and the lore say about the comparative advantage |
| `moves` | What can make a price go up or down. How much is up to the game |
| `limits` | What every game keeps |
| `free` | What each game decides |

## Steady prices

Deovandski, 2026-12-26: "a lot of the basic goods and services barely changes in price. And then you have stuff that can go more dynamic so that Forway is not seen as too oppressive. It's kinda like a dual economy system". His whole message is in HusbandOutWorld's World Lore Q&A › Prices.

- **A steady price holds for `years` years** and then goes up by `rise`. The prices in this file count from the year `since`. A price in any year is `steadyIn()` in [src/trade/trade.ts](../src/trade/trade.ts): `max(1, round(price × (1 + rise) ^ floor((year − since) / years)))`. Always start from the price in this file, never from the last century's rounded one.
- **What travel costs isn't here.** `priced` says where the number is in HusbandOutWorld's `content/travel.json` (also at www.husbandoutworld.com/data/travel.json): each step is a key, or in a list the `id`.
- **A game that never leaves one century** only needs to know what is steady: that price is the same every day.
- **Deovandski made the rules official** on 2026-12-26: which goods and services are steady, the tenth, the update day, the tax money and what happens in a bad year (World Lore Q&A › Prices, Q1 to Q5). Only `at-ceiling` is still proposed.
- **What somebody gets for a thing** is a service too: `nari-stone-spent` is what a spent Nari Stone sells for. One with a `place` (an id of the world map) is the price in that place alone, and wins there over the one without: Forway pays more for spent stones. The Two Pearl Hostel, whose bed has a price of its own, is `nights.exceptions` in the travel rules.

## The rest

- **`basis` says whose word a line is,** as in the [fact sheets](../facts/README.md). A good marked `written` has its price and its holders from the lore. Its `makers` are proposed.
- **An id never changes.** A game keeps ids in its saves.
- **The prices come from Deovandski's spreadsheet** `Formulas - Economy.xlsx` in HusbandOutWorld, rounded to a Pearl. Where it says that carrying a good to a region costs nothing, that region is a holder. Where the World Lore says more than the spreadsheet, the World Lore wins: Fanchaki farms are everywhere, and only Freeish has the advantage in large ones.
- **After an edit** run `npm test`: it checks the ids, the regions, the trades and the sources (`src/trade/trade.ts`).
- `format` goes up only when an older reader would misread the file. Skip a key or a list you don't know.
