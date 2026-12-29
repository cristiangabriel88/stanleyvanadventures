# Pack the Van

A cosy pixel-art packing game set inside Stanley, the 1993 VW T4 campervan from
Stanley Van Adventures. Open the boxes, take things out one at a time and find
each of them a place in the van. Six adventures, Free Packing, keepsakes to
unlock and an album of finished interiors.

It lives in `site/pack-the-van/` and is served at `/pack-the-van/`. The home page links to
it in the travelling studio section, under Stan's Journal. The art is drawn in code. The only
media are four weather recordings and the link preview, and nothing comes from other sites.

To try a change, run `npm run dev` and open http://localhost:8787/pack-the-van/.
`npm run build` adds a version to its CSS and JS links, so browsers fetch changed files by themselves.
Progress is kept in the player's browser (the privacy page mentions it). `share-meadow.jpg` is the link
preview picture, drawn by `tools/pack-the-van/share.html`. Give a new one a new file name: WhatsApp and
others remember the old picture.

`tools/pack-the-van/` has preview pages for drawing: `sheet.html` (every object), `van.html`,
`scenes.html` and `share.html`. Open them straight from the folder. They are not published.

## What is where

    index.html            page shell
    css/game.css          menus, tray and HUD
    fonts/                DotGothic16 (latin subset), SIL Open Font License
    js/pix.js             palette and the small pixel-drawing toolkit
    js/sprites-items.js   every object, drawn in code
    js/van.js             Stanley: interior, cupboards, placement zones, keepsakes
    js/scenery.js         the seven places, skies, weather
    js/data.js            objects, adventures, challenges, achievements
    js/store.js           save data (localStorage key `pack-the-van.v1`)
    js/audio.js           sound effects (generated with WebAudio) and weather
    sounds/               real recordings of rain, wind and sea
    js/combo.js           scoring, streaks and the multiplier animations
    js/game.js            rules, placement, input, camera, drawing
    js/ui.js              title, menus, tray, results, collection
    js/main.js            start-up

All artwork in the game is drawn by the code at start-up, so it has no image files.

## Changing things

- A new object: draw it in `js/sprites-items.js` with `PTV.def(...)`, then
  describe it in `PTV.ITEMS` in `js/data.js` (name, where it is at home,
  whether it can hang, stack or lie flat).
- A new adventure: add an entry to `PTV.LEVELS` in `js/data.js` with its
  scene, boxes and optional challenges.
- Where things can go: the `zones` list in `js/van.js`.

`PTV.game.debug.solve()` in the browser console unpacks and places everything
in the current adventure. It is handy for checking that a new level can be
finished.

## Controls

Mouse: drag things, or click one and then click where it goes. Right-click
turns the thing in your hand. Wheel zooms.
Touch: drag, or tap then tap. Pinch to zoom, drag the background to look around.
Keys: R turn, Z undo, Y redo, H hint, N and Enter step through places,
B open the next box, O open every cupboard, arrows look around, + and − zoom,
1 to 4 jump to a part of the van, Esc cancel or pause.

## Scoring

A thing scores the first time it is put somewhere it is at home: 100 points, or
150 inside something that closes, and half the base if it was put in a wrong place
first. Right places in a row raise the multiplier (`STEPS` in `js/combo.js`:
3, 6 and 10 for x2, x3 and x4). Each challenge met adds 500 at the end. Free
Packing has no wrong places, so it is not scored.

## Credits

Typeface: DotGothic16 by Fontworks Inc., SIL Open Font License 1.1
(see `fonts/OFL.txt`).

Rain, wind and sea: recorded by Joseph Sardin, [BigSoundBank.com](https://bigsoundbank.com/licenses.html),
CC0 (public domain, no credit required). Trimmed, levelled and filtered:

| File | Recordings |
|---|---|
| `rain.mp3` | Rain on car roof (1293) and Summer Rain on Terrace (1019) |
| `wind-grass.mp3` | Wind in Tall Grass (0908) |
| `wind-open.mp3` | Wind in shrub (0907) |
| `sea.mp3` | Small Waves Facing the Ocean (1046) |
