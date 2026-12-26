# 11. Weather from the date

*Status: proposed, 2026-12-26. The cold snaps, the slow warm and cool spells, and the climates of Endlessboil and Endlessfog are decided.*

It should rain in Triangle on the same day in every game, without anybody storing a word about it. This chapter is about working out the weather of any place, on any day of any year, from nothing but the date.

## The idea

> I am thinking of using the date itself as a seed value to determine what the weather is... That way the weather is going to be the same for all games on all those days... And we don't have to store so much information
>
> Deovandski, 2026-12-26

A computer's dice aren't really random. Give them the same starting number, the *seed*, and they roll the same numbers again. If the date is the seed, then Paulin 5th of 1039 always has the same weather, whoever asks.

The website already did this with the mood of Bahyum Castle (chapter 06). Weather is harder. A mood is one value a day. Weather has a place, it moves, and tomorrow should look a bit like today.

## How it works

1. **Smooth noise.** Instead of rolling for each town, one roll is made for points of a wide net over the map and the days, and everything between them is blended. Nearby places and following days come out alike. Three nets lie on top of each other: big fronts, small showers, and slow wet or dry seasons.
2. **It drifts.** The first two move from the south-east to the north-west, about 500 km a day. A storm that is over one town today is over the next one tomorrow.
3. **The climate decides what "wet" means.** There are eleven climates over the 53 zones. The same wetness is a shower in a forest and a cloud in the desert.
4. **The World Lore sets the temperature,** by month and by height above the sea. Rain at 2 °C or less falls as snow.

A forecast needs nothing new. It's the same question about a later day.

## It has to agree with the books

Volumes 1 to 3 have 17 moments with a date and some weather in them. Volume 2 also says that the storms at sea are worse than last year. A made-up sky that contradicts the novels is no use.

There is one number that shifts the whole sky, the same for all of Vraki. So the program tried one number after another, and asked each time: is it raining on the days it rains in the books? The number that was kept is the first that gets all 17 moments right, and the storms too.

This has a price. Once games use it, neither that number nor the odds may change, because every day of the past would change with them.

## The same answer everywhere

The steps exist in three programming languages, for websites, for the games' engine and for tools. Computers can disagree in the last digits of a sine or a power, and one wrong digit could turn rain into sun. So the steps use only whole numbers for the dice, and then plus, minus, times, divided by and square roots, which every computer does alike. 20,000 random questions gave the same answers in all three.

## Snow in Sanbi

The lore says that Sanbi's winter month, Adrian, averages 10 °C. On average days it would never snow there. Deovandski was asked to choose, and picked **cold snaps**: a few days go much deeper, the others are a little milder, and the month keeps its average. Sanbi gets some snow on about 12 days a year.

## Two islands of heat

The first graphs gave Endlessfog a mild winter, and Endlessboil, on its mountain, a cool year. Deovandski looked at them and corrected both:

> EndlessBoil is constant [warmth]. Like Singapore, but 30% hotter.
>
> EndlessFog is Singapore weather, plus always foggy, and more rainy.
>
> Deovandski, 2026-12-26

Singapore stays between 25 and 32 °C all year, and it rains there on 171 days. So Endlessfog now has those temperatures in every month. Endlessboil has 1.3 times as many degrees, 32 to 41 °C. Days there hardly differ from one another, and a cold snap barely reaches them.

Always foggy needed something new. A day used to have one kind of weather, so a rainy day couldn't be a foggy one. Now the answer also says whether there is fog, and around Endlessfog there always is: a dry day is only fog, and the rain falls through it. At noon it rains on about 238 days a year, 1.4 times as many as in Singapore, and every afternoon as the lore says. How much "more rainy" is was left open, so the 1.4 is a proposal.

The 17 moments of the books all happen elsewhere, so they still come out right.

## A climate that changes

Deovandski asked for graphs of the weather, and for the trend of each region over 50 years. The first try showed that there was nothing to see. No part of the sky took longer than a few months to change, so over 50 years the line was flat, apart from the luck of single years.

So Deovandski was asked whether Vraki's climate should change over the centuries, and picked **slow warm and cool spells**. A fourth net was added, with a point every 30 years. Over the decades a region runs up to about 1 °C warmer or cooler than the lore's average, and over the centuries it evens out. In 1038 and 1039, the years of the books, there is no spell, so all 17 moments still come out right. The spells only move the temperature. How often it rains stays the same.

The Climate/Weather page of the [Vraki Atlas](https://deovandski.github.io/vraki-atlas/climate/) shows it: every kingdom and city through the year, and every region over 50 years. A trend is only called one when it is bigger than the ups and downs from year to year could make by themselves.

## The wind

> Can you also add wind direction average and speed for weather? On Climate you will show an overlay of the world map with the overall trends, usually jet stream graphs do that.
>
> Deovandski, 2026-12-26

The books feel the wind, humid and salty in Sanbi, but nothing says where it comes from or how hard it blows. So this part had to be proposed.

It starts from the map. The South Pole lies past the Whiteland Sea, at the bottom, so Vraki is on the southern half of its globe. On the Earth, the steady winds of that half, the trade winds, blow from the south-east. The clouds already came from there. Eighteen points of the map got a usual wind for each season, and everything between them is blended. The strongest one comes off the Whiteland Sea and crosses Midwater.

A usual wind alone would blow the same every day. So the air also goes round the rain, clockwise, as it does round a storm on the southern half of the Earth. When a front passes, the wind turns and gets stronger, and then settles again. Afternoons are windier than nights.

The page shows it in two ways. Each kingdom and city has *wind roses*: a bar for every direction the wind comes from, longer when it does so more often, with colours for the speed. The whole map has the usual winds, drawn like a map of the jet stream. Sanbi averages 21 km/h from the south-east, and Triangle, the windiest city, 28.

The wind only reads the weather and never changes it, so the 17 moments of the books didn't move.

### The mountains

> I think for the winds you're not taking into account the mountains and how that affects the terrain.
>
> Deovandski, 2026-12-26

That was right. The first version blew straight through the Fuhrair Mountains, and only a few numbers set by hand made it calmer inland. So the mountains went in: the two halves of the Fuhrair Mountains, the Nari Mountains, Gandew, Sundeath, Endlessboil, and the cliffs of the Buhraies Plains. The World Lore says how high Gandew's mountain and the cliffs are. The other heights are a proposal.

They do four things to the wind:

- **It goes around.** High ground lets less air through, so the wind that reaches the Fuhrair Mountains from the sea turns north and follows them.
- **It hurries through the gaps,** such as the Flatland pass and the one between the Fuhrair and the Nari Mountains.
- **It is calm behind a mountain,** on whichever side that is that day. On the desert side of the Fuhrair Mountains the wind is less than half as strong as on their tops.
- **It is hard on the heights.** The top of a mountain stands in the free air. Old Fuhrair, up there, averages 26 km/h.

How the air finds its way around is worked out once and kept, because the mountains don't move. The calm behind them is worked out for each day's own wind.

## Who uses it

The Atlas does: clouds, rain and snow drift over its map and its towns. No game does yet. The odds of the other climates, the wind, and how warm the desert is still wait for Deovandski. The Lenders of Vraki will stay without weather, because a day there lasts one second.
