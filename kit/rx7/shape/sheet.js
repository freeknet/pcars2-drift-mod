// The paint sheet: 4096 x 4096 pixels, flat views at 700 pixels per metre (shared contract of the RX-7).
'use strict';
const SIZE = 4096, PX = 700;
const VIEWS = { // from car metres to sheet pixels
  left: (x, y, z) => [(z + 2.2) * PX, (1.25 - y) * PX], right: (x, y, z) => [(2.2 - z) * PX, 875 + (1.25 - y) * PX],
  top: (x, y, z) => [(z + 2.2) * PX, 1750 + (0.975 + x) * PX], front: (x, y) => [(x + 0.975) * PX, 3115 + (1.25 - y) * PX], rear: (x, y) => [1365 + (0.975 - x) * PX, 3115 + (1.25 - y) * PX],
};
// The view a surface with this normal faces most. The top wins a little early, so that fender crests take their paint from above.
// Low ledges (lip, skirt, apron) never do: seen from above their place on the sheet belongs to the bonnet and the bumpers over them.
const facing = (n, low = false) => { const s = Math.abs(n[0]), t = low ? -1 : n[1] * 1.05, e = Math.abs(n[2]); return t >= s && t >= e ? 'top' : s >= e ? (n[0] >= 0 ? 'left' : 'right') : n[2] < 0 ? 'front' : 'rear'; };
const uv = (view, x, y, z) => VIEWS[view](x, y, z).map(v => Math.min(SIZE - 1, Math.max(1, v)) / SIZE); // the tail ends 1 mm beside the sheet
module.exports = { SIZE, PX, VIEWS, facing, uv };
