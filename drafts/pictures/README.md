# Pictures of the cities, kingdoms and villages

Every named place has a city view: a picture, and data that says where its spots, streets and ways out are on it. The games show them.

- **Drawn by code:** `npm run views` draws every place's pixel picture from its layout (`../layouts/`) into `views/`. How a town looks (its land, roofs and special buildings) is in [../pixel.json](../pixel.json).
- **Made by hand:** put a picture here and it takes the drawn one's place, in every game: `pixel/sanbi.png` replaces Sanbi's pixel picture. Delete it and the drawn one is back.
- **Another type of background:** add a line to [types.json](types.json) and its pictures in a folder with that id, `oil-painting/sanbi.webp`. Places without one keep showing the default type.

**The framing** is the same for every picture of a place, so the spots stay right: start from the drawn one in `views/pixel/<id>.png`. Pixel art is 640 x 400 exactly. Other types can be larger in the same shape, 2560 x 1600 for example.

Then run `npm run views` and open a pull request.
