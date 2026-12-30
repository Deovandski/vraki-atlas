# Pictures of the cities, kingdoms and villages

Every named place has a city view: a picture, and data that says where its spots, streets and ways out are on it. The games show them.

- **Pixel (AI):** `npm run views` draws every place's pixel picture from its layout (`../layouts/`) into `views/`. How a town looks (its land, roofs and special buildings) is in [../pixel.json](../pixel.json).
- **Pixel (Mitsukiven & Feiourm):** the illustrators' pixel pictures, made one at a time, over the drawn ones (see [below](#pixel-pictures-by-mitsukiven-and-feiourm)).
- **Another type of background:** add a line to [types.json](types.json) and its pictures in a folder with that id, `oil-painting/sanbi.webp`. Places without one keep showing the default type.

**The framing** is the same for every picture of a place, so the spots stay right: start from the drawn one in `views/pixel/<id>.png`. Pixel art is 640 x 400 exactly. Other types can be larger in the same shape, 2560 x 1600 for example.

A picture in `pixel/` itself takes the drawn one's place in every game, and is then called Pixel (AI) too. So the illustrators' pictures never go there.

Then run `npm run views` and open a pull request.

## Pixel pictures by Mitsukiven and Feiourm

Their type is `pixel-illustrators`, and both are always credited together. Deovandski, 2026-12-26: "the idea is to actually have the illustrators go over and patch all the things you generated."

1. Start from the drawn picture: `views/pixel/sanbi.png`, or `views/sides/pixel/sanbi-castle-1.png` for a second view (a castle floor, an embassy, a lighthouse, a mountain from its other side).
2. Paint over it. Keep its size exactly (640 x 400 for nearly all of them), and keep the named places, the streets and the doors where they are, because the games put their pins there.
3. Windows are the colour `#41587a`. A game lights every pixel of that colour at night, in the white of a Fost stone (`#f4fbff`), so use it for windows and for nothing else. Lamps are white too, and only the streets of Gandew and Sundeath have fire.
4. Save it as a PNG with the same name: `pixel-illustrators/sanbi.png`, or `pixel-illustrators/sides/sanbi-castle-1.png`.

- **Where they have none yet, Pixel (AI) is shown,** so they can be made in any order. Delete one and the drawn one is back.
- **The drawn picture stays** beside theirs, so the two can be compared in the editor.
- **When a layout changes later,** `npm run views` draws Pixel (AI) again and names each picture of theirs that may not fit any more. It never changes theirs.
- **What moves** (the Flinga, the Winga, the wagon, the boat and the people) can be painted over too. Those sprites go in `life/by-hand/pixel-illustrators/`: [life/README.md](../../life/README.md) has their sizes and frames.
- **Villages with no name yet** have no picture in `views/`, so they can't have one here either.
