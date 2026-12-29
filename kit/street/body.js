// The two shells use the same panels but have different stations. Metres from
// the midpoint of the axles. The arch, shoulder, glass and sill meet on shared edges.
// The outline and the helpers are here. Panels and glass of both cars are in shell.js and
// cabin.js, the front and rear of each car in its own folder.
'use strict';
const { curve, mirror, sheet, part, move, mix, lerp, clamp, range, tube, box } = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');
const { woven } = require('./paint');

// z, half width, top of the flank, crown, half width at the glass, sill, rise.
// Half width is the widest line of the side, a little above the hub. The edge of the bonnet,
// of the boot and of the glass lies 22 mm under the crown. Rise lifts the middle over that.
const supraBody = [
  [-2.06, .79, .52, .582, .6, .77, .073],
  [-1.97, .835, .565, .632, .65, .79, .073],
  [-1.78, .878, .665, .748, .695, .81, .029],
  [-1.56, .898, .735, .822, .722, .81, .01],
  [-1.28, .905, .772, .865, .738, .81, .004],
  [-1.06, .897, .788, .88, .742, .806, .003],
  [-.88, .875, .795, .888, .735, .797, .004],
  [-.69, .861, .8, .897, .718, .795, .008],
  [-.47, .854, .8, .9, .732, .792, 0],
  [.10, .852, .805, .912, .745, .783, 0],
  [.57, .862, .815, .926, .747, .787, 0],
  [.85, .886, .825, .938, .748, .797, 0],
  [1.24, .915, .835, .949, .752, .816, .01],
  [1.54, .913, .835, .948, .752, .821, .025],
  [1.77, .892, .825, .925, .742, .821, .045],
  [1.90, .868, .813, .912, .733, .812, .057],
  [1.985, .832, .795, .888, .71, .793, .077]
];
const eclipseBody = [
  [-2.10, .76, .47, .525, .56, .74, .058],
  [-1.99, .815, .53, .582, .625, .77, .061],
  [-1.80, .857, .605, .68, .675, .79, .05],
  [-1.55, .875, .69, .752, .695, .792, .057],
  [-1.27, .88, .735, .802, .71, .795, .04],
  [-1.04, .872, .755, .829, .717, .78, .019],
  [-.88, .856, .76, .846, .721, .762, .002],
  [-.69, .845, .755, .849, .722, .757, 0],
  [-.46, .842, .755, .859, .725, .754, 0],
  [.10, .843, .768, .888, .73, .756, 0],
  [.59, .85, .788, .921, .73, .766, 0],
  [.87, .862, .8, .95, .722, .773, 0],
  [1.24, .878, .812, .973, .7, .79, .005],
  [1.55, .877, .815, .984, .68, .792, .012],
  [1.78, .862, .805, .982, .655, .789, .015],
  [1.95, .835, .79, .957, .62, .777, .029],
  [2.045, .8, .77, .941, .585, .765, .047]
];

function body(supra) {
  const data = supra ? supraBody : eclipseBody;
  const nose = data[0][0], tail = data.at(-1)[0];
  const front = supra ? -2.24 : -2.285, rear = supra ? 2.215 : 2.13;
  const out = [];
  const add = (name, geometry, finish, uv, options = {}) => {
    if (finish === 'carbon') { geometry = woven(geometry,supra); finish = 'paint'; } // the weave lies on the paint sheet
    const paint = finish === 'paint', glass = finish === 'glass' || finish === 'glass_black';
    const material = paint || glass ? finish : 'sheet';
    const map = uv || (paint ? () => [.5,.5] : glass ? p => [p[0],p[2]] : spot(finish));
    out.push(part(name, material, geometry, { uv: map, crease: 48, ...options }));
  };
  const pair = shape => [shape, shape.map(mirror)];
  const round = (w, h, d, x, y, z, r = .008) =>
    box(w, h, d, { bevel: r, steps: 2, place: move(x,y,z) });
  const line = (points, r, seg = 7) => tube(points, r, { seg });
  const ring = (path, r) => tube(path, r, { seg: 7, closed: true });
  const face = (points, direction) => sheet([points.slice(0,2),points.slice(2).reverse()],{out:direction});

  const stations = curve(data, 8);
  function at(z) {
    const i = stations.findIndex(p => p[0] >= z);
    if (i <= 0) return i === 0 ? stations[0] : stations.at(-1);
    const a = stations[i-1], b = stations[i];
    return mix(a,b,(z-a[0])/(b[0]-a[0]));
  }
  // The side is a barrel: it leans in to the sill below the widest line and rolls over
  // to the shoulder above it. The Eclipse leans in more and starts lower.
  // Low sections at the nose lean in less, or the bumper corner would pinch.
  const [lean, roll] = supra ? [.05,3] : [.08,2.2], belly = .5;
  const tuck = top => lean*Math.min(1,(top-.16)/.6);
  function flank(z, y) {
    const [,w,top,,,sill] = at(z);
    const t = (y-.16)/(top-.16);
    return t < belly ? w - (w-sill)*(1-t/belly)**2 : w - tuck(top)*((Math.min(t,1)-belly)/(1-belly))**roll;
  }
  // One soft curve from the top of the flank to the edge of the bonnet, glass or boot.
  function shoulder(z) {
    const [,w,h,c,x] = at(z);
    const from = [w-tuck(h),h,z], to = [x,c-.022,z];
    const bend = [lerp(from[0],x,.38),lerp(h,to[1],.72),z];
    return range(7,(i,n) => mix(mix(from,bend,i/(n-1)),mix(bend,to,i/(n-1)),i/(n-1)));
  }
  function hood(z,x) {
    const [,,,c,half,,rise] = at(z);
    const t = Math.min(1,Math.abs(x)/half);
    return c-.022*t*t + rise*(1-t**2.6);
  }
  // Height of the upper skin at any x, from the middle over the shoulder to the flank.
  // Bumpers and lamps can start on this line without a step.
  function top(z, x) {
    const u = Math.abs(x);
    if (u <= at(z)[4]) return hood(z,x);
    const arc = shoulder(z), i = Math.max(1,arc.findIndex(p => p[0] <= u));
    const [a,b] = [arc[i-1],arc[i]];
    return lerp(a[1],b[1],clamp((u-a[0])/(b[0]-a[0]),0,1));
  }
  const shape = { supra, data, nose, tail, front, rear, add, pair, round, line, ring, face, at, flank, shoulder, hood, top };
  const shell = require('./shell')(shape), cabin = require('./cabin')(shape), own = supra ? './supra/' : './eclipse/';
  const frontEnd = require(own + 'front')(shape), { wing, tailEnd } = require(own + 'rear')(shape);
  return {
    EXHAUSTS: supra ? [[.1175,.262,2.29],[.1175,.362,2.31]] : [[-.0755,.3135,2.09],[.0755,.3135,2.09]],
    build({stance,detail}) {
      out.length=0;
      shell(stance,detail);
      cabin(detail);
      wing(detail);
      frontEnd(detail);
      tailEnd(detail);
      return out.slice();
    }
  };
}
module.exports = body;
