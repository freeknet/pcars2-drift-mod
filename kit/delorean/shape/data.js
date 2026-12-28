// The numbers of the DMC-12's outline, in car metres: x half width, y height over the road, z along the car (nose negative, 0 halfway between the axles).
// Where they come from: 48 points of the road car seen on six photos were solved together with the cameras (the wheelbase of 2.408 m gives the
// scale), and the gaps between them were filled from a four-view line drawing. List and errors: REFERENCE.md. Change a number here, not in surface.js.
'use strict';
// Half width of the body at three heights, by z. Between them the side is three flat faces: tucked in below the rub strip, leaning in above it,
// leaning in more from the belt line up.
const SILL_Y = 0.315, STRIP_Y = z => 0.564 + 0.0145 * z, BELT_Y = 0.820, ROOF_Y = 1.070; // the crease under the rub strip falls towards the nose with the strip
const SILL = [[-2.30, 0.690], [-2.05, 0.755], [-1.84, 0.796], [-1.547, 0.843], [-1.2, 0.860], [-0.87, 0.868], [-0.47, 0.875], [0, 0.880], [0.365, 0.883], [0.827, 0.884], [1.2, 0.880], [1.58, 0.862], [1.90, 0.783], [2.07, 0.742], [2.30, 0.690]];
const STRIP = [[-2.30, 0.752], [-2.05, 0.802], [-1.84, 0.844], [-1.58, 0.877], [-1.2, 0.904], [-0.95, 0.912], [-0.58, 0.9155], [0, 0.917], [0.607, 0.9165], [0.9, 0.9145], [1.2, 0.909], [1.40, 0.900], [1.53, 0.890], [1.66, 0.876], [1.88, 0.853], [2.066, 0.831], [2.30, 0.802]];
const BELT = [[-2.30, 0.690], [-1.85, 0.718], [-1.4, 0.744], [-1.0, 0.782], [-0.651, 0.800], [-0.3, 0.803], [0.1, 0.808], [0.616, 0.8155], [0.82, 0.8165], [0.98, 0.809], [1.35, 0.784], [1.774, 0.742], [1.94, 0.694], [2.05, 0.664], [2.30, 0.600]];
const ROOF = [[-1.0, 0.590], [-0.65, 0.590], [-0.02, 0.592], [0.3, 0.597], [0.63, 0.595], [0.85, 0.586], [0.96, 0.582], [1.35, 0.565], [1.78, 0.551], [2.30, 0.530]];
// How far windows and pillars bow out between belt and roof edge, by z.
const UPPER = [[-0.65, 0.014], [-0.3, 0.016], [-0.1, 0.013], [0.1, 0.014], [0.4, 0.020], [0.65, 0.022], [0.95, 0.019], [1.4, 0.012], [1.8, 0.006], [2.3, 0.004]];
// The same between rub strip and belt line: the shoulder is fullest where the door begins.
const MIDDLE = [[-2.30, 0.005], [-1.85, 0.006], [-1.40, 0.014], [-1.0, 0.020], [-0.65, 0.024], [0, 0.018], [0.67, 0.016], [1.0, 0.014], [1.6, 0.008], [2.30, 0.005]];
// Height of the upper outline in the middle of the car, by z.
const BONNET = [[-2.30, 0.5600], [-2.10, 0.6300], [-1.98, 0.6715], [-1.90, 0.6965], [-1.80, 0.7190], [-1.70, 0.7350], [-1.60, 0.7482], [-1.45, 0.7657], [-1.30, 0.7817], [-1.15, 0.7966], [-1.00, 0.8107], [-0.76, 0.8313], [-0.5, 0.8510], [-0.3, 0.8500], [0, 0.7500], [2.3, 0.4000]]; // under the glass it falls away, or it would come out again at the tail
const SCREEN = [[-1.0, 0.7180], [-0.76, 0.8290], [-0.60, 0.9030], [-0.40, 0.9860], [-0.20, 1.0600], [-0.06, 1.1080], [0.03, 1.1280]];
const TOP = [[-0.10, 1.1180], [0.03, 1.1285], [0.20, 1.1385], [0.40, 1.1405], [0.60, 1.1370], [0.76, 1.1290], [0.90, 1.1180], [0.98, 1.1100], [1.165, 1.0790], [1.317, 1.0490], [1.464, 1.0200], [1.609, 0.9905], [1.749, 0.9620], [1.888, 0.9335], [2.003, 0.9040], [2.05, 0.8910], [2.30, 0.8300]];
// How much lower the top is towards the sides: [x, metres]. Roof and tail; the bonnet's is a formula in surface.js.
const CROWN = { roof: [[0, 0], [0.2, 0.002], [0.4, 0.008], [0.47, 0.012], [0.52, 0.0165], [0.6, 0.030], [0.7, 0.056], [1.0, 0.150]], tail: [[0, 0], [0.2, 0.0005], [0.4, 0.003], [0.6, 0.0085], [0.7, 0.014], [1.0, 0.040]] };
// The windscreen bends back towards its sides: how far, by x.
const BOW_SCREEN = [[0, 0], [0.2, 0.006], [0.4, 0.028], [0.6, 0.066], [0.68, 0.087], [0.72, 0.100], [0.75, 0.122], [0.78, 0.150], [0.82, 0.200], [0.90, 0.330], [1.0, 0.500]]; // beyond 0.78 it is the foot of the pillar
// Nose and tail in the middle of the car: [height, z]. Then how far they bend back towards the sides, by x.
const NOSE = [[0.05, -1.880], [0.205, -1.905], [0.215, -1.925], [0.235, -1.918], [0.262, -1.895], [0.360, -1.905], [0.392, -1.960], [0.405, -2.088], [0.420, -2.100], [0.528, -2.119], [0.540, -2.112], [0.553, -2.052], [0.560, -2.045], [0.662, -2.034], [0.675, -2.024], [0.700, -2.005], [0.760, -1.960]];
const TAIL = [[0.05, 1.780], [0.255, 1.900], [0.345, 1.995], [0.425, 2.072], [0.435, 2.088], [0.600, 2.094], [0.612, 2.088], [0.632, 2.078], [0.860, 2.050], [0.885, 2.042], [0.905, 2.032], [1.0, 1.985]];
const BOW_NOSE = [[0, 0], [0.2, 0.003], [0.4, 0.015], [0.6, 0.038], [0.77, 0.066], [0.9, 0.100]], BOW_TAIL = [[0, 0], [0.3, 0.003], [0.6, 0.012], [0.83, 0.026], [0.95, 0.038]];
// Lower edge of what one sees from the side (black sill, spoiler lip, rear skirt), by z. The floor of the car lies there.
const FLOOR = [[-2.30, 0.213], [-1.80, 0.213], [-1.50, 0.205], [-0.86, 0.200], [-0.03, 0.198], [0.55, 0.209], [0.85, 0.225], [1.20, 0.240], [1.66, 0.255], [1.90, 0.290], [2.00, 0.345], [2.30, 0.380]];
module.exports = { UPPER, MIDDLE, FLOOR, SILL_Y, STRIP_Y, BELT_Y, ROOF_Y, SILL, STRIP, BELT, ROOF, BONNET, SCREEN, TOP, CROWN, BOW_SCREEN, NOSE, TAIL, BOW_NOSE, BOW_TAIL };
