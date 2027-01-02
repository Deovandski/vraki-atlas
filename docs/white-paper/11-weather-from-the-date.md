# 11. Weather from the date

*Status: decided, 2026-12-27. The wind, the height of most mountains and how warm the desert is are proposed.*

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
3. **The climate decides what "wet" means.** There are eleven climates over the zones. The same wetness is a shower in a forest and a cloud in the desert.
4. **The World Lore sets the temperature,** by month and by height above the sea. Rain at 2 °C or less falls as snow.

A forecast needs nothing new. It's the same question about a later day.

## It has to agree with the books

Volumes 1 to 3 have 17 moments with a date and some weather in them. Volume 2 also says that the storms at sea are worse than last year. A made-up sky that contradicts the novels is no use.

There is one number that shifts the whole sky, the same for all of Vraki. So the program tried one number after another, and asked each time: is it raining on the days it rains in the books? The number that was kept is the first that gets all 17 moments right, and the storms too.

This has a price. Neither that number nor the odds may change anymore, because every day of the past would change with them.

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

Singapore stays between 25 and 32 °C all year, and it rains there on 171 days. So Endlessfog first got those temperatures in every month, and Endlessboil 1.3 times as many degrees, 32 to 41 °C. Days there hardly differ from one another, and a cold snap barely reaches them.

Always foggy needed something new. A day used to have one kind of weather, so a rainy day couldn't be a foggy one. Now the answer also says whether there is fog, and around Endlessfog there always is: a dry day is only fog, and the rain falls through it. At noon it rains on about 238 days a year, 1.4 times as many as in Singapore, and every afternoon as the lore says. How much "more rainy" is was left open. The 1.4 was a proposal, and Deovandski said yes to it.

The 17 moments of the books all happen elsewhere, so they still come out right.

## What fog does to a day

But can a place where the fog never lifts reach Singapore's 32 °C? Deovandski asked for research, and had a guess of his own:

> i do think there would be a "lag" in the temperature with the sun not hitting the surface basically ever, but it created a green house effect?
>
> Deovandski, 2026-12-26

The research agrees:

- **By day, fog is a parasol.** One study found that it can block about 64% of the sunlight. In general, low clouds are the best at keeping a day cool.
- **By night, it is a blanket.** Clouds send warmth back to the ground, "like space heaters", as Penn State's weather course puts it. So a foggy night isn't colder than a clear one.
- **Together, day and night come closer.** In a foggy mountain forest in Taiwan they are only about 2 °C apart. In a forest without the fog, also in Taiwan, the gap is three times as large.
- **On Earth, the sun clears warm fog.** In the lowland forests of French Guiana there is fog almost every day, but only until the morning sun. Fog that stays all day needs something that keeps making it. Steam fog rises from water that is warmer than the air, and next to Endlessfog is Endlessboil, with a lake that never stops boiling.

So Endlessfog keeps Singapore's warm nights, but its days only reach about 29 °C: 3 °C between night and day, in place of 7. The warmest and the coldest hour come a half timehunk later, for the lag. None of the pages that were read measured that lag, so its size began as a guess.

Endlessboil's heat comes from its lake, and a lake doesn't cool down at night. It keeps its average, 30% above Singapore's, but now stays between 33 and 40 °C.

Deovandski looked at both and made them final, the rain included.

Read for this: Gu and others, [Early Peak of Latent Heat Fluxes Regulates Diurnal Temperature Range in Montane Cloud Forests](https://escholarship.org/uc/item/02d3g47w) (2021), which also cites the 64%; Dai, Trenberth and Karl, [Effects of clouds, soil moisture, precipitation, and water vapor on diurnal temperature range](https://researchconnect.suny.edu/en/publications/effects-of-clouds-soil-moisture-precipitation-and-water-vapor-on-/) (1999, the summary only); Penn State, [Clouds, Water Vapor, and Temperature](https://courses.ems.psu.edu/meteo3/node/1972); Obregon and others, [fog in French Guiana](https://meetingorganizer.copernicus.org/FOGDEW2010/FOGDEW2010-128-2.pdf) (2010); University of Wisconsin, [Why does fog form over the lake?](https://wxguys.ssec.wisc.edu/2019/11/18/steamfog/). Research by Deovandski and Claude.

## A climate that changes

Deovandski asked for graphs of the weather, and for the trend of each region over 50 years. The first try showed that there was nothing to see. No part of the sky took longer than a few months to change, so over 50 years the line was flat, apart from the luck of single years.

So Deovandski was asked whether Vraki's climate should change over the centuries, and picked **slow warm and cool spells**. A fourth net was added, with a point every 30 years. Over the decades a region runs up to about 1 °C warmer or cooler than the lore's average, and over the centuries it evens out. In 1038 and 1039, the years of the books, there is no spell, so all 17 moments still come out right. The spells only move the temperature. How often it rains stays the same.

The Climate/Weather page of the [Vraki Atlas](https://atlas.husbandoutworld.com/climate/) shows it: every kingdom and city through the year, and every region over 50 years. A trend is only called one when it is bigger than the ups and downs from year to year could make by themselves.

## The wind

> Can you also add wind direction average and speed for weather? On Climate you will show an overlay of the world map with the overall trends, usually jet stream graphs do that.
>
> Deovandski, 2026-12-26

The books feel the wind, humid and salty in Sanbi, but nothing says where it comes from or how hard it blows. So this part had to be proposed.

It starts from the map. The South Pole lies past the Whiteland Sea, at the bottom, so Vraki is on the southern half of its globe. On the Earth, the steady winds of that half, the trade winds, blow from the south-east. The clouds already came from there. Eighteen points of the map got a usual wind for each season, and everything between them is blended. The strongest one comes off the Whiteland Sea and crosses Midwater.

A usual wind alone would blow the same every day. So the air also goes round the rain, clockwise, as it does round a storm on the southern half of the Earth. When a front passes, the wind turns and gets stronger, and then settles again. Afternoons are windier than nights.

The page shows it in two ways. Each kingdom and city has *wind roses*: a bar for every direction the wind comes from, longer when it does so more often, with colours for the speed. The whole map has the usual winds, drawn like a map of the jet stream. Sanbi averages 20 km/h from the south-east, and Triangle, the windiest city, 28.

The wind only reads the weather and never changes it, so the 17 moments of the books didn't move.

### The mountains

> I think for the winds you're not taking into account the mountains and how that affects the terrain.
>
> Deovandski, 2026-12-26

That was right. The first version blew straight through the Fuhrair Mountains, and only a few numbers set by hand made it calmer inland. So the mountains went in: the two halves of the Fuhrair Mountains, the Nari Mountains, Gandew, Sundeath, Endlessboil, and the cliffs of the Buhraies Plains. Since 2027-01-01 they are no longer a list of their own: the wind reads [the map of the heights](22-how-high-the-ground-is.md), at Deovandski's word.

They do four things to the wind:

- **It goes around.** High ground lets less air through, so the wind that reaches the Fuhrair Mountains from the sea turns north and follows them.
- **It hurries through the gaps,** such as the Flatland pass and the one between the Fuhrair and the Nari Mountains.
- **It is calm behind a mountain,** on whichever side that is that day. The highest tops of the Fuhrair Mountains average 27 km/h, and the desert behind them 17.
- **It is hard on the heights.** The top of a mountain stands in the free air. Old Fuhrair, halfway up, averages 21 km/h.

How the air finds its way around is worked out once and kept, because the mountains don't move. The calm behind them is worked out for each day's own wind.

## The odds of a day

How often should it rain in a forest, and how often in the desert? Most of those odds started as Sinoi the Fisherman's and were moved up or down for each climate. Deovandski wanted to watch them on the Atlas first, and said on 2026-12-27:

> Odds are good. Also create a tab under weather/climate that lets me see the odds like status chips and % on the weather map for the given day.
>
> Deovandski, 2026-12-27

So the odds are final, and the Climate/Weather page has an *Odds* tab. It paints the weather of one day over the map and puts a chip with a percentage on every kingdom and city. A chip with a check mark means that this weather did come that day.

The two are different things. The colours are what happens: the date decides it, and nothing about it is left to chance. The percentage says how often such a day of the year has that weather, over all the years. A place with a 6% chance of rain does get wet, about one year in seventeen.

Snow was the hard one, because no climate has odds for it. It is rain on a day that is cold enough. So the page asks how cold that same day is in 2,000 different years, and splits the odds of rain and storms by it. To check the sums, the weather of 4,000 years was counted in five places and four times of the year, and the odds came out the same to within 3.5 points of 100.

## The light way

> Instead of actual rain etc animation across the world map view, you would get status chip on top of each city/kingdom, and then if you zoomed in, then a "light" non-intrusive version of the rain/snow would appear.
>
> Deovandski, 2026-12-27

That was about The Lenders of Vraki, where a day lasts one second. Clouds that cross the map in twenty seconds there would only flicker, so at first that game was to stay without weather. A sign over each city says the same thing calmly. Deovandski asked for it as a part of the Atlas that a game can turn on.

One second is too short even for a sign. So a sign stays for a few days, long enough to take four seconds, and shows noon of the middle one. It is always the real weather of a real day, never an average, so two games that show the same day still agree.

Close by, only the town on the screen gets rain or snow: a drop here and there, which fades out at the border of the town's picture. There is no lightning, and fog is a thin haze. How many drops there are, how the signs look and how close is close are proposals.

## Who uses it

The Atlas does: clouds, rain and snow drift over its map and its towns. The Lenders of Vraki is the first game, with the light way. The wind, and how warm the desert is, still wait for Deovandski.
