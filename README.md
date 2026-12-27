# Little London

![Little London](preview.jpg)

The real London, Ontario, in bricks. It builds itself where you walk.

All 116,042 mapped buildings can be built: about 4.7 million pieces. Press a building to get its exact parts, the steps, and a shopping list for BrickLink.

- **To play:** serve the `site` folder with any static host and open it. Arrow keys or WASD to walk, Shift to run, B for the bus, M for the map, E to open the building ahead.
- **To build:** `npm install`, `npm run data`, `npm run build`. The data step reads the `late-again` folder beside this one.
- **To test:** `npm test`. It plans every building on campus, downtown and at Victoria Hospital, and checks that no pieces overlap, none float, and each was really made in its colour.

## How it works

- `src/plan.js` turns a map outline into bricks. One stud is two metres.
- `src/pieces.js` lists the pieces and the colours each was never made in, checked against catalogue records from September 2026. "Was made" does not mean "in stock today".
- `src/world.js` loads the city a square kilometre at a time around the walker.
- `src/bricks.js` draws them. Each brick stores the moment it lands, and the graphics card does the dropping.

## What is not exact

- Most building heights are guesses, because the map has few. One London Place and Western's two towers are set by hand.
- Small homes become plain rectangles of the same area. Colours and roofs are invented.

## Later

- Walk in real life and the city builds where you are, using the phone's location.
- Go inside buildings.

Map data © OpenStreetMap contributors. Typeface: Onest, SIL Open Font License. Not connected with the LEGO Group.
