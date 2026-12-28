// Where things are on the 4096 x 4096 paint sheet of the RX-7: five plain straight views at 700 pixels per metre, plus free boxes at the right.
// The same map is used by the body and by everybody else who paints a part (the contract of kit/rx7).
'use strict';
const SIZE = 4096, SCALE = 700;
const VIEW = { // box on the sheet, metres of a point -> pixels, direction one looks from
  left: { box: [0, 0, 3080, 875], at: p => [(p[2] + 2.2) * SCALE, (1.25 - p[1]) * SCALE], from: [1, 0, 0] },
  right: { box: [0, 875, 3080, 1750], at: p => [(2.2 - p[2]) * SCALE, 875 + (1.25 - p[1]) * SCALE], from: [-1, 0, 0] },
  top: { box: [0, 1750, 3080, 3115], at: p => [(p[2] + 2.2) * SCALE, 1750 + (.975 + p[0]) * SCALE], from: [0, 1, 0] },
  front: { box: [0, 3115, 1365, 3990], at: p => [(p[0] + .975) * SCALE, 3115 + (1.25 - p[1]) * SCALE], from: [0, 0, -1] },
  rear: { box: [1365, 3115, 2730, 3990], at: p => [1365 + (.975 - p[0]) * SCALE, 3115 + (1.25 - p[1]) * SCALE], from: [0, 0, 1] },
};
// Free boxes [x, y, width, height]. The wing (with END FIELD on its ends) and plainGreen belong to the loose parts, see kit/rx7/textures/sheet.js.
const FREE = { wing: [3096, 16, 984, 400], plainGreen: [3096, 432, 240, 240], banner: [3096, 688, 984, 124], bannerInside: [3096, 828, 984, 124], plainWhite: [3352, 432, 96, 96] };
const BANNER_SCALE = 820; // the strip on the windscreen, pixels per metre
const viewAt = (x, y) => Object.keys(VIEW).find(v => { const [a, b, c, d] = VIEW[v].box; return x >= a && x < c && y >= b && y < d; });
module.exports = { SIZE, SCALE, VIEW, FREE, BANNER_SCALE, viewAt };
