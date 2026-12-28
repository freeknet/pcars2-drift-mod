# Paint of the RX-7

The lime green car from the owner's pictures: darker green flames, light lines, number 10, the brush writing, the stickers. All of it is drawn here by script, with fonts of this PC. No picture from the web is in it. In the game the livery looks right (27 December 2026).

```
node --no-warnings --experimental-ffi kit/rx7/paint/make.js   sheet.png and the two game textures, about a minute
node --no-warnings kit/rx7/paint/menu.js                          cars/Drift_RX7/menu.png and menu_1.png, about a minute
```

**Run `make.js` again whenever the shape of the body changes.** The sheet is five flat views of the car. Where the body bends from one view into the next, the script asks the real body where that is and lets stripes and letters run on over the edge. With an old sheet on a new body, a stripe can jump there.

| File | What it is |
|---|---|
| `pattern.js` | the flames and light lines, in metres. One half of the car; the other half is mirrored |
| `design.js` | colours, the stickers with their places and sizes, the windscreen strip. **Colours are at the top** |
| `shapes.js` | how a flame, a line, a brush stroke or a word becomes an outline |
| `letters.ps1`, `letters.json` | words as outlines. Run the first again only when a word or font changes |
| `sheet.js` | which place on the car is which pixel, and the free boxes at the right |
| `make.js` | puts it all together: views, edges, dust, files |
| `banner.js` | the thin white strip on the windscreen glass, a part like those in `../parts`. The builder takes it from here by itself. Its lower edge is placed as in the photos, almost straight across; the white above it goes up to wherever the roof begins |
| `rear-writing.js` | the white brush writing and the model name on the rear glass. Every stroke is a thin shape of its own, because our paint cannot be see-through. `banner.js` hands it on |
| `menu.js` | the pictures for the menu |
| `sheet.png` | the finished sheet, for looking and for `../preview.js` |
| `drift_rx7_paint.dds` | the sheet for the game: 4096 x 4096, DXT1, 13 mip levels |
| `drift_rx7_paint_spec.dds` | mirror strength and sharpness: 2048 x 2048, DXT5, 12 mip levels |

## Good to know

- **Words are never mirrored.** Flames are mirrored left to right, words sit in the same places on both sides and read forwards on both.
- Places were measured on the photos in `build/rx7-ref`: the camera of each photo was worked out, and the photo laid flat on the body. They agree within 1 to 2 cm.
- Marks on mirrors and wing ends are drawn on the side views at the places listed in `../sheet.json`. `parts/trim.js` reads them there. The mark for the mirrors sits at an empty place, z -1.52, y 1.045, so that no other part shows it. `trim.js` presses the picture a little flatter there, so the mark is drawn larger than it looks on the car.
- Two faces that lie behind each other in one flat view share the same pixels. The outermost face decides what is drawn. Inner walls and shelves should use `plainGreen` from `../sheet.json` or a view where nothing is drawn, or they show pieces of a sticker.
- Guesses, because the photos are too small to read them: the two short rows on the black sign behind the door, the tiny line under the brush writing, and the worn little tag in the word SPEEDHUNTERS.
- The two warning signs on the bonnet keep their distance from the black cowl: they follow its line in `../shape/lines.js`.
- The donor's paint material has a setting with a fixed full shine (`SPECULAR_CONSTANT`). So the game may ignore `drift_rx7_paint_spec.dds`; the car is then just as shiny everywhere. The F40's matt livery got round this by using another material, see `kit/f40/livery/README.md`.
