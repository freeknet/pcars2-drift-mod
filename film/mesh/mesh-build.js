// Our own car bodies as thin lines that fly together, snap into place and turn into a lit car. Layer name: mesh-build.
//   data: { part: 'f40' | 'rx7' | 'supra' | 'eclipse' | 'delorean' | 'all', text: true, samples: 28 }        needs build/film/mesh/ from film/mesh/export.js
// Each picture is the sum of 16 to `samples` pictures at slightly other moments, lens places and pixel places: that gives motion blur, depth of field and smooth edges in one go.
(() => {
  const W = 1920, H = 1080, BEAT = 60 / 144, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, span = (t, a, b) => clamp((t - a) / (b - a)), soft = x => x * x * (3 - 2 * x), out3 = x => 1 - (1 - x) ** 3, out5 = x => 1 - (1 - x) ** 5, io = x => x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

  // ---- the cars. 'all' shows FIRST one after the other and then fast cuts of all of them. cam: [angle round the car, height, distance, picture angle across, looked-at point], at the start and at the end. 0 degrees is straight in front, 90 is its left side
  const CARS = {
    f40: { n: '01', name: 'F40 WIDE BODY KIT', sub: 'ONLY THE PARTS WE MADE', beside: 1.42, accent: '#E5262B', glow: [1, 0.13, 0.03], from: [30, 1.55, 13.5, 27, [0.1, 0.72, 0.1]], to: [47, 0.86, 12.5, 23, [0, 0.62, -0.02]] },
    rx7: { n: '02', name: 'MAZDA RX-7 FD3S', sub: 'EVERY PANEL IS OUR OWN', beside: 1.22, accent: '#C6FF1A', glow: [0.55, 1, 0.02], from: [60, 0.95, 13.5, 27, [0, 0.75, 0]], to: [41, 0.72, 12.5, 21.5, [0, 0.52, -0.02]] },
    supra: { n: '02', name: 'TIDEBREAKER', sub: 'OUR OWN BODY KIT, WHEELS AND CABIN', beside: 1.25, accent: '#C9713A', glow: [1, 0.40, 0.10], from: [32, 1.45, 13.5, 28, [0, 0.8, 0]], to: [46, 0.92, 12.5, 23.5, [0, 0.62, -0.02]] },
    eclipse: { n: '03', name: 'STATIC', sub: 'OUR OWN BODY KIT, WHEELS AND CABIN', beside: 1.25, accent: '#7AE8BA', glow: [0.25, 1, 0.62], from: [58, 1.0, 13.5, 28, [0, 0.8, 0]], to: [40, 0.80, 12.5, 23, [0, 0.58, -0.02]] },
    delorean: { n: '04', name: 'DELOREAN DMC-12 TIME MACHINE', sub: 'BODY, COCKPIT AND TIME MACHINE ARE OUR OWN', beside: 1.25, accent: '#F4F1EA', glow: [1, 0.80, 0.52], from: [28, 1.35, 13.5, 28, [0, 0.8, 0]], to: [46, 1.0, 12.5, 22.5, [0, 0.66, 0.02]] },
  };
  // Fast cuts at the end, in beats after beat 12: [start, car, camera from, camera to]. Each one closer than the one before
  const FIRST = ['f40', 'supra', 'eclipse'], ALL = [...FIRST, 'rx7'];
  const CUTS = [
    [0, 'rx7', [24, 0.62, 10.5, 12.5, [0.3, 0.5, -1.45]], [17, 0.55, 9.6, 11.5, [0.28, 0.5, -1.5]]],
    [1, 'supra', [146, 1.35, 10.5, 12, [0.1, 0.92, 1.8]], [156, 1.25, 9.8, 11, [0.1, 0.92, 1.85]]],
    [2, 'eclipse', [196, 0.95, 10, 9.5, [-0.2, 0.62, 2.1]], [203, 0.9, 9.6, 8.8, [-0.2, 0.62, 2.1]]],
    [2.5, 'f40', [68, 0.42, 9, 6.6, [0.95, 0.38, -1.2]], [74, 0.40, 8.8, 6.2, [0.95, 0.38, -1.2]]],
    [3, 'supra', [28, 0.80, 8, 5.2, [0.5, 0.52, -2.0]], [32, 0.78, 7.9, 4.9, [0.5, 0.52, -2.0]]],
    [3.25, 'eclipse', [24, 0.75, 8, 4.8, [0.5, 0.56, -2.05]], [27, 0.74, 7.9, 4.5, [0.5, 0.56, -2.05]]],
    [3.5, 'f40', [58, 0.40, 8, 2.9, [0.98, 0.36, -1.24]], [60, 0.40, 7.9, 2.7, [0.98, 0.36, -1.24]]],
  ];
  const BLACK = 6.55 / BEAT; // beat of the last cut to black: the drop needs a moment of nothing before it

  // ---- shaders
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const MOVE = `uniform vec4 uM[192]; uniform vec4 uF[64]; uniform mat4 uVP; uniform float uStep, uFlip; uniform vec2 uTilt;
vec3 put(vec3 p, uint i){ int k = int(i) * 3; vec4 q = vec4(p / uStep, 1.); return vec3(dot(uM[k], q), dot(uM[k + 1], q), dot(uM[k + 2], q)); }
vec3 spin(vec3 n, uint i){ int k = int(i) * 3; return vec3(dot(uM[k].xyz, n), dot(uM[k + 1].xyz, n), dot(uM[k + 2].xyz, n)); }
vec4 seen(vec3 p){ if (uFlip < 0.) p = vec3(p.x + uTilt.x * p.y, -p.y, p.z + uTilt.y * p.y); return uVP * vec4(p, 1.); }`;
  // Lamps are flat rectangles in the room. A mirror sees them where the ray hits their plane, so the light runs over the body as it does in a studio.
  const LIGHT = `const int NL = 9; uniform vec3 uLc[NL], uLu[NL], uLv[NL], uLi[NL]; uniform vec3 uEye; uniform float uRoom;
float side(float a, float s){ float x = (1. - a) / s, y = (1. + a) / s; return .5 * (x / sqrt(1. + x * x) + y / sqrt(1. + y * y)); }
vec3 mirror(vec3 P, vec3 R, float rough){ vec3 c = vec3(0.);
  for (int i = 0; i < NL; i++) { vec3 n = cross(uLu[i], uLv[i]); float d = dot(R, n); if (abs(d) < 1e-6) continue; float t = dot(uLc[i] - P, n) / d; if (t <= 0.) continue; vec3 h = P + R * t - uLc[i]; float uu = dot(uLu[i], uLu[i]), vv = dot(uLv[i], uLv[i]), w = .025 + rough * rough * 1.5 * t;
    c += uLi[i] * side(dot(h, uLu[i]) / uu, w / sqrt(uu)) * side(dot(h, uLv[i]) / vv, w / sqrt(vv)); }
  float up = R.y; c += uRoom * vec3(.030, .032, .036) * smoothstep(-.05, .6, up) + uRoom * vec3(.022, .022, .024) * exp(-pow((up - .03) / (.06 + rough * .3), 2.)); return c; }
vec3 light(vec3 P, vec3 N){ vec3 c = uRoom * vec3(.030, .031, .034) * (.6 + .4 * N.y);
  for (int i = 0; i < NL; i++) { vec3 q = P - uLc[i]; float uu = dot(uLu[i], uLu[i]), vv = dot(uLv[i], uLv[i]); vec3 l = uLu[i] * clamp(dot(q, uLu[i]) / uu, -1., 1.) + uLv[i] * clamp(dot(q, uLv[i]) / vv, -1., 1.) - q; float d2 = dot(l, l); l /= sqrt(d2); float area = 4. * sqrt(uu * vv);
    c += uLi[i] * area * max(0., dot(N, l) * .85 + .15) * max(.12, abs(dot(l, normalize(cross(uLu[i], uLv[i]))))) / (3.1416 * d2 + area); }
  return c; }`;
  const SURF_V = HEAD + MOVE + `
layout(location=0) in vec3 aPos; layout(location=1) in uvec2 aId; layout(location=2) in vec2 aOct; layout(location=3) in vec4 aCol; layout(location=4) in vec2 aMat; layout(location=5) in vec2 aUV; out vec3 vS;
out vec3 vP, vN, vO; out vec4 vC; out vec3 vM; flat out uint vK;
void main(){ vec3 n = vec3(aOct, 1. - abs(aOct.x) - abs(aOct.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); vO = aPos / uStep; vP = put(aPos, aId.x); vN = spin(normalize(n), aId.x); vC = aCol; bool skin = aId.y == 8u; vS = skin ? vec3(aUV, 1.) : vec3(0.); vM = vec3(skin ? vec2(0., 1.) : aMat, uF[aId.x].x); vK = skin ? 1u : aId.y; gl_Position = seen(vP); }`;
  const SURF_F = HEAD + LIGHT + `
in vec3 vP, vN, vO, vS; in vec4 vC; in vec3 vM; flat in uint vK; out vec4 oC; uniform sampler2D uSkin;
uniform vec3 uGlow, uInk; uniform float uFront, uLamp, uPulse, uFlipF, uGrip, uGlass;
float hash(vec2 p){ p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 V = normalize(uEye - vP), N = normalize(vN); float back = 1.; if (dot(N, V) < 0.) { N = -N; back = .35; }
  vec3 print = texture(uSkin, vS.xy).rgb, base = pow(vS.z > .5 ? print : vC.rgb, vec3(2.2)); float metal = vM.x, gloss = vM.y, ao = mix(1., vC.a, uGrip) * back, nv = max(dot(N, V), 0.), rough = 1. - gloss;
  if (vK == 2u) { vec3 g = abs(N); vec2 q = g.y > .75 ? vec2(vO.x, vO.z) : vec2(vO.y, vO.z); float a = noise(vec2(q.x * 900., q.y * 9.)) + noise(vec2(q.x * 2300., q.y * 21.)) - 1.; N = normalize(N + (g.y > .75 ? vec3(a, 0, 0) : vec3(0, a, 0)) * .035); base *= 1. + a * .10; } // brushed along the car
  if (vK == 3u) { vec3 g = abs(N); vec2 q = (g.y > .6 ? vO.xz : g.x > .6 ? vO.zy : vO.xy) * 190.; vec2 c = floor(q); float over = mod(c.x + c.y, 4.) < 2. ? 1. : 0.; float r = over > .5 ? sin(fract(q.x) * 3.1416) : sin(fract(q.y) * 3.1416); base *= .55 + .9 * r * (over > .5 ? 1. : .62); }
  float edge = uFront - (vP.z + .28 * vP.y), rim = pow(1. - nv, 3.); vec3 ghost = uInk * (.0010 + .022 * rim) + uGlow * vM.z * (.035 + .42 * pow(1. - nv, 2.));
  if (edge < -.35) { if (uFlipF < 0.) ghost *= exp(-vP.y * 1.8); oC = vec4(ghost, vK == 4u && uGlass > .5 ? .10 : 1.); return; } // still lines only: no need to ask the lamps
  vec3 R = reflect(-V, N); float fr = pow(1. - nv, 5.), occ = mix(.10, 1., smoothstep(.05, .75, ao)); vec3 E = light(vP, N) * ao, c;
  if (vK == 1u) { float F = .045 + .955 * fr; c = base * E * .52 * (1. - F) + base * mirror(vP, R, .55) * .40 * occ + mirror(vP, R, .05) * F * occ * 1.5; }
  else if (vK == 2u) c = base * (E * .15 + mirror(vP, R, .46) * .70 * occ + mirror(vP, R, .22) * .42 * occ) * (1. + fr);
  else if (vK == 3u) { float F = .045 + .955 * fr; c = base * E * .7 + base * mirror(vP, R, .5) * 1.6 * occ + mirror(vP, R, .10) * F * occ * 1.2; }
  else if (vK == 5u) { vec3 s = mirror(vP, R, .06) * (.05 + .95 * fr) * occ; c = base * E * .5 + s + base * uLamp * (.35 + .65 * nv); }
  else if (vK == 7u) { float flute = .72 + .28 * sin(vO.x * 640.); c = base * .02 + mirror(vP, R, .08) * (.10 + .9 * fr) + base * uLamp * (.05 + 2.6 * pow(nv, 5.)) * flute; } // glass of a headlamp: brightest where it looks at us
  else if (vK == 6u) c = base * E * .8 + mirror(vP, R, .72) * (.03 + .35 * fr) * occ;
  else { vec3 F0 = mix(vec3(.04), base, metal); c = base * (1. - metal) * E * .8 + mirror(vP, R, .06 + rough * .72) * (F0 + (1. - F0) * fr * gloss) * occ + metal * base * E * .16; }
  float fill = smoothstep(-.16, .10, edge), band = exp(-edge * edge / .0036) + .30 * exp(-max(edge, 0.) / .22) * step(0., edge);
  float a = 1.; if (vK == 4u) { vec3 s = mirror(vP, R, .05) * (.05 + .95 * fr) * .5; c = s; a = mix(.10, clamp(.42 + fr, 0., 1.), fill); }
  c = mix(ghost, c, fill) + uGlow * band * (.10 + .55 * rim + .25 * nv) * uPulse;
  if (uFlipF < 0.) c *= exp(-vP.y * 1.8);
  c /= max(1., max(c.r, max(c.g, c.b)) / (uFlipF < 0. ? 2.5 : 7.)); // one blinding point in one of the samples would show as a grain of salt
  oC = vec4(c, vK == 4u && uGlass > .5 ? a : 1. - fill); }`;
  // A strong edge is a thin rectangle that always faces the camera: brighter than a plain line can be, and as thin as we want
  const EDGE_V = HEAD + MOVE + `
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in uvec4 aId; uniform vec2 uSize; uniform float uWide; out float vX, vS, vZ, vF;
void main(){ vec3 a = put(aA, aId.x), b = put(aB, aId.x); vec4 A = seen(a), B = seen(b); vec2 d = (B.xy / B.w - A.xy / A.w) * uSize * .5; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); vec2 n = vec2(-d.y, d.x); float e = float(aId.z & 1u), s = float(aId.z >> 1) * 2. - 1.; vec4 p = mix(A, B, e); float w = uWide + uF[aId.x].x * .5;
  p.xy += (n * s * (w + 1.) + d * (e * 2. - 1.) * .5) / uSize * 2. * p.w; p.z -= .00035 * p.w; vX = s * (w + 1.); vS = max(float(aId.y) / 255., .8 * smoothstep(16., 70., l)) * smoothstep(0., 9., l + 1.); vF = uF[aId.x].x; vec3 q = mix(a, b, e); vZ = q.z + .28 * q.y; if (uFlip < 0.) vS *= exp(-q.y * 1.8); gl_Position = p; }`;
  const EDGE_F = HEAD + `in float vX, vS, vZ, vF; out vec4 oC; uniform vec3 uInk, uGlow; uniform float uWide, uLine, uKeep, uFront;
void main(){ float w = uWide + vF * .5, a = exp(-vX * vX / (w * w) * 1.6); float edge = uFront - vZ, fill = smoothstep(-.16, .10, edge); oC = vec4((mix(uInk, uGlow, .9 * smoothstep(0., .30, vF) * (1. - .6 * vF)) * (1. + vF * 4.) * uLine * mix(1., uKeep, fill) + uGlow * exp(-edge * edge / .010) * 1.6) * a * vS, 0.); }`;
  const FINE_V = HEAD + MOVE + `layout(location=0) in vec3 aPos; layout(location=1) in uvec2 aId; out float vZ, vF; void main(){ vec3 p = put(aPos, aId.x); vZ = p.z + .28 * p.y; vF = uF[aId.x].x; gl_Position = seen(p); gl_Position.z -= .0002 * gl_Position.w; }`;
  const FINE_F = HEAD + `in float vZ, vF; out vec4 oC; uniform vec3 uInk, uGlow; uniform float uFine, uFront; void main(){ float edge = uFront - vZ; oC = vec4(mix(uInk, uGlow, .3 * vF) * uFine * (1. + 2. * vF + 6. * exp(-edge * edge / .05)) * (1. - smoothstep(-.05, .25, edge)), 0.); }`;
  const WALL = 'vec3(.0115, .0120, .0134) * exp(-dot(p, p) * 1.7) * uRoom + vec3(.0016, .0017, .0020)';
  const FLOOR_V = HEAD + `uniform mat4 uVP; out vec3 vP; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = vec3(q.x * 30., 0., q.y * 30.); gl_Position = uVP * vec4(vP, 1.); }`;
  const FLOOR_F = HEAD + LIGHT + `in vec3 vP; out vec4 oC; uniform sampler2D uShade, uMir; uniform vec2 uShadeSize, uSize; uniform float uGrip, uMarks; uniform vec3 uInk;
void main(){ vec3 V = normalize(uEye - vP), N = vec3(0., 1., 0.); float nv = V.y, fr = pow(1. - nv, 5.), r = length(vP.xz * vec2(1., .8)), far = exp(-r * r / 34.); vec2 s = vP.xz / uShadeSize * .5 + .5; float inside = step(0., s.x) * step(s.x, 1.) * step(0., s.y) * step(s.y, 1.), dark = mix(1., texture(uShade, s).r, uGrip * inside);
  vec3 c = vec3(.011, .0113, .012) * light(vP, N) * dark * 1.5 + mirror(vP, reflect(-V, N), .30) * (.02 + .30 * fr) * mix(.35, 1., dark) * .25; vec2 g = abs(fract(vP.xz + .5) - .5); float m = max(step(g.x, .0035), step(g.y, .0035)); vec2 p = (gl_FragCoord.xy / uSize - vec2(.52, .52)) * vec2(1.5, 2.6); c = mix(WALL, c, far) + uInk * m * uMarks * exp(-r * r / 9.) * .05; // far away the floor becomes the wall, without a line between them
   vec3 w = texture(uMir, gl_FragCoord.xy / uSize).rgb; oC = vec4(c + w * mix(.08, .34, smoothstep(0., .5, fr)) * mix(.6, 1., dark), 0.); }`.replace('WALL', WALL);
  const WALL_F = HEAD + `in vec2 vU; out vec4 oC; uniform float uRoom; void main(){ vec2 p = (vU - vec2(.52, .52)) * vec2(1.5, 2.6); oC = vec4(WALL, 0.); }`.replace('WALL', WALL); // the wall behind: a little light, so that the outline of the car stands out
  const FULL_V = HEAD + `out vec2 vU; void main(){ vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vU = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
  // Adds one sample to the sum. Outlines: where the depth has a step. On a flat face 1/z has no bend, however steep we look at it, so only real steps light up
  const SUM_F = HEAD + `in vec2 vU; out vec4 oC; uniform sampler2D uC, uD; uniform vec2 uNF; uniform float uLine, uWeight; uniform vec3 uInk; float inv(vec2 u){ float d = texture(uD, u).r; return mix(1. / uNF.x, 1. / uNF.y, d); }
void main(){ vec2 e = 1. / vec2(textureSize(uC, 0)); vec4 m = texture(uC, vU); float c = inv(vU), l = inv(vU - vec2(e.x, 0.)), r = inv(vU + vec2(e.x, 0.)), u = inv(vU + vec2(0., e.y)), d = inv(vU - vec2(0., e.y)), k = max(abs(l + r - 2. * c), abs(u + d - 2. * c)) / max(c, 1e-4);
  float a = max(max(m.a, max(texture(uC, vU - vec2(e.x, 0.)).a, texture(uC, vU + vec2(e.x, 0.)).a)), max(texture(uC, vU + vec2(0., e.y)).a, texture(uC, vU - vec2(0., e.y)).a)); oC = vec4((m.rgb + uInk * smoothstep(.002, .012, k) * a * uLine) * uWeight, 1.); }`;
  const DOWN_F = HEAD + `in vec2 vU; out vec4 oC; uniform sampler2D uC; uniform float uKnee; void main(){ vec2 e = 1. / vec2(textureSize(uC, 0)); vec3 c = texture(uC, vU).rgb * .125; for (int i = 0; i < 4; i++) { vec2 s = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(uC, vU + s * e).rgb * .125 + texture(uC, vU + s * e * 2.).rgb * .03125; } vec2 s = e * 2.; c += (texture(uC, vU + vec2(s.x, 0.)).rgb + texture(uC, vU - vec2(s.x, 0.)).rgb + texture(uC, vU + vec2(0., s.y)).rgb + texture(uC, vU - vec2(0., s.y)).rgb) * .0625; float w = max(c.r, max(c.g, c.b)); c *= max(0., w - uKnee) / max(w, 1e-4); oC = vec4(c, 1.); }`;
  const UP_F = HEAD + `in vec2 vU; out vec4 oC; uniform sampler2D uC; uniform float uK; void main(){ vec2 e = 1. / vec2(textureSize(uC, 0)); vec3 c = texture(uC, vU).rgb * 4.; c += (texture(uC, vU + vec2(e.x, 0.)).rgb + texture(uC, vU - vec2(e.x, 0.)).rgb + texture(uC, vU + vec2(0., e.y)).rgb + texture(uC, vU - vec2(0., e.y)).rgb) * 2.; for (int i = 0; i < 4; i++) c += texture(uC, vU + (vec2(i & 1, i >> 1) * 2. - 1.) * e).rgb; oC = vec4(c / 16. * uK, 1.); }`;
  const LAST_F = HEAD + `in vec2 vU; out vec4 oC; uniform sampler2D uC, uB; uniform float uSeed, uExpo; float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 film(vec3 x){ x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){ vec2 q = vU - .5; float v = 1. - dot(q, q) * .95; vec3 c = texture(uC, vU).rgb + texture(uB, vU).rgb * .060; c = film(c * uExpo * v); float w = max(c.r, max(c.g, c.b)); c = pow(c, vec3(1. / 2.2)); // the grain also hides steps in the dark, which a video would show as rings
  vec2 px = gl_FragCoord.xy; c += (hash(vec3(px, uSeed)) + hash(vec3(px, uSeed + 7.)) - 1.) * (1.6 + 2.2 * (1. - w)) / 255.; oC = vec4(c, 1.); }`;

  // ---- WebGL
  let gl, cv, P = {}, T = {}, ready; const cars = {};
  function program(vs, fs) { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('mesh-build shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('mesh-build program: ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  function target(w, h, depth) { const t = { w, h, f: gl.createFramebuffer(), c: gl.createTexture() }, set = m => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, m], [gl.TEXTURE_MAG_FILTER, m], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    gl.bindTexture(gl.TEXTURE_2D, t.c); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); set(gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.c, 0);
    if (depth) { t.d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h); set(gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.d, 0); } return t; }
  function start() {
    if (gl) return; cv = new OffscreenCanvas(W, H); gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('mesh-build needs WebGL 2'); if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('mesh-build: no float pictures'); gl.getExtension('EXT_float_blend');
    P = { surf: program(SURF_V, SURF_F), edge: program(EDGE_V, EDGE_F), fine: program(FINE_V, FINE_F), floor: program(FLOOR_V, FLOOR_F), sum: program(FULL_V, SUM_F), wall: program(FULL_V, WALL_F), down: program(FULL_V, DOWN_F), up: program(FULL_V, UP_F), last: program(FULL_V, LAST_F) };
    T = { one: target(W, H, true), mir: target(W >> 1, H >> 1, true), sum: target(W, H), b: [1, 2, 3, 4, 5, 6].map(i => target(W >> i, H >> i)) }; T.none = gl.createVertexArray();
  }
  async function fetchCar(name) {
    if (cars[name]) return cars[name]; const get = async (f, k) => { const r = await fetch('/build/film/mesh/' + f); if (!r.ok) throw new Error(`${f} is missing: run node film/mesh/export.js`); return r[k](); }, [J, B] = await Promise.all([get(name + '.json', 'json'), get(name + '.bin', 'arrayBuffer')]), c = { ...J, ...CARS[name], pieces: J.pieces.map((g, id) => ({ ...g, id })) };
    const buf = (kind, at, bytes) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, new Uint8Array(B, at, bytes), gl.STATIC_DRAW); return b; }, vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
    const V = buf(gl.ARRAY_BUFFER, J.vertices.at, J.vertices.count * 20), at = (i, n, type, norm, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, 20, off); }, ids = (i, stride, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, 2, gl.UNSIGNED_BYTE, stride, off); };
    c.surf = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, V); at(0, 3, gl.SHORT, false, 0); ids(1, 20, 6); at(2, 2, gl.SHORT, true, 8); at(3, 4, gl.UNSIGNED_BYTE, true, 12); at(4, 2, gl.UNSIGNED_BYTE, true, 16); at(5, 2, gl.UNSIGNED_SHORT, true, 16); buf(gl.ELEMENT_ARRAY_BUFFER, J.triangles.at, (J.triangles.solid + J.triangles.clear) * 4); });
    c.lines = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, V); at(0, 3, gl.SHORT, false, 0); ids(1, 20, 6); buf(gl.ELEMENT_ARRAY_BUFFER, J.fine.at, J.fine.count * 4); });
    c.edges = vao(() => { // each edge four times, once for each corner of its rectangle: one big list is much faster to draw than 190,000 tiny copies
      const n = J.strong.count, from = new Uint32Array(B.slice(J.strong.at, J.strong.at + n * 16)), all = new Uint32Array(n * 16), I = new Uint32Array(n * 6); for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { const o = i * 16 + k * 4; for (let j = 0; j < 4; j++) all[o + j] = from[i * 4 + j]; all[o + 3] = (from[i * 4 + 3] & 0xffff) | (k << 16); } const v = i * 4; I.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6); }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); for (const [i, o] of [[0, 0], [1, 6]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.SHORT, false, 16, o); } gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 16, 12); });
    c.shade = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.shade); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, J.floor.w, J.floor.h, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(B, J.floor.at, J.floor.w * J.floor.h)); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const skin = J.skin && new Uint8Array(await get(name + '.skin', 'arrayBuffer')); // fetched before the texture is bound: other cars load at the same time
    c.skinned = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.skinned); if (J.skin) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, J.skin.w, J.skin.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, skin); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const more = gl.getExtension('EXT_texture_filter_anisotropic'); if (more) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 8); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return cars[name] = c;
  }

  // ---- movement. A car takes four beats, however long a beat is: parts snap in on sixteenths up to beat 2, light runs over it until beat 3, then it stands there
  const snapAt = (g, b) => (g.step + 1) * b / 4 + (/RIGHT/.test(g.label) ? 0.035 * b : 0);
  function pose(g, t, b) { // where a piece is: rows of its matrix, and how much it glows
    const T = snapAt(g, b), F = Math.min(0.62, b * (0.95 + 0.10 * (g.id % 3))), x = (t - T + F) / F, len = Math.hypot(...g.from), dt = t - T; let k; // k: 1 far away, 0 in place
    if (x < 0) k = 1 - x * 0.05; else if (x < 1) k = 1 - (0.12 * x * x + 0.88 * x ** 3.4); else k = -0.022 / Math.max(0.5, len) * Math.exp(-dt * 26) * Math.sin(dt * 62);
    const bow = Math.max(0, k) * (1 - Math.min(1, k)) * 1.1, far = g.from, curl = [far[2] * bow * 0.8, 0.45 * len * bow, -far[0] * bow * 0.8], turn = g.turn.map(d => d * Math.PI / 180 * k); if (g.wheel) turn[0] = k * 5.2; // wheels roll in
    const [sx, sy, sz] = turn.map(Math.sin), [cx, cy, cz] = turn.map(Math.cos), R = [[cy * cz, cz * sx * sy - cx * sz, sx * sz + cx * cz * sy], [cy * sz, cx * cz + sx * sy * sz, cx * sy * sz - cz * sx], [-sy, cy * sx, cx * cy]], c = g.centre, m = [];
    for (let i = 0; i < 3; i++) m.push(...R[i], c[i] - dot(R[i], c) + far[i] * k + curl[i]); return { m, glow: dt < 0 ? 0 : Math.exp(-dt / (0.055 + 0.05 * b)), in: dt >= 0 };
  }
  // A car's state at time t of its own four beats of length b
  function build(car, t, b) {
    const push = soft(span(t, 0, 4 * b)), near = io(span(t, 0, 2.35 * b)), cam = blend(car.from, car.to, near * 0.72 + push * 0.28), hit = t - 2 * b, front = mix(-2.95, 3.2, soft(span(t, 2.02 * b, 3.05 * b)) * 0.75 + span(t, 2.02 * b, 3.05 * b) * 0.25); if (hit > 0) cam[4] = [cam[4][0], cam[4][1] + 0.010 * Math.exp(-hit * 16) * Math.sin(hit * 75), cam[4][2]];
    return { car, cam, poses: car.pieces.map(g => pose(g, t, b)), front: t < 2.02 * b ? -9 : front, grip: span(t, 1.2 * b, 2 * b), lamp: t < 3 * b ? 0 : 1 + 1.5 * Math.exp(-(t - 3 * b) * 14), room: 0.16 + 0.84 * soft(span(t, 2.05 * b, 2.9 * b)), bar: front, pulse: 1 - soft(span(t, 3 * b, 3.3 * b)), line: 0.62, keep: 0.03, fine: 0.030, expo: 1, marks: 1 - soft(span(t, 2.05 * b, 2.9 * b)), lens: 0.020, whole: t > 2.35 * b };
  }
  const STILL = { m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], glow: 0, in: true };
  function detail(car, from, to, t, len) { // one of the fast cuts: the finished car, light running over it, its edges lit up on the first pictures
    const k = t / len, kick = Math.exp(-t / 0.055); return { car, cam: blend(from, to, out3(k)), poses: car.pieces.map(() => ({ ...STILL, glow: kick * 0.55 })), front: 9, grip: 1, lamp: 1.1 + kick, room: 1, bar: mix(-3.4, 3.4, k * 0.75 + 0.1), pulse: 0, line: 0.62, keep: 0.02 + 0.8 * kick, fine: 0, expo: 1 + 0.35 * kick, marks: 0, lens: 0.022 * clamp((from[3] + 2) / 9, 0.45, 1), whole: true };
  }
  const blend = (a, b, k) => [0, 1, 2, 3].map(i => mix(a[i], b[i], k)).concat([a[4].map((v, i) => mix(v, b[4][i], k))]);
  // What happens at time t: which car, since when, and the beat length
  function plan(t, dur, part) {
    if (part !== 'all') return { part, t0: 0, len: dur, at: q => build(cars[part], q, dur / 4) };
    const b = dur / 16, beat = t / b + 0.012; if (beat >= BLACK) return null; const n = Math.floor(beat / 4); // the small extra: a cut must not come one picture late because a length was rounded
    if (n < 3) { const name = FIRST[n]; return { part: name, t0: n * 4 * b, len: 4 * b, at: q => build(cars[name], q, b) }; }
    const i = CUTS.findLastIndex(c => beat - 12 >= c[0]), [s, name, from, to] = CUTS[i], len = ((CUTS[i + 1]?.[0] ?? BLACK - 12) - s) * b; return { part: name, t0: (12 + s) * b, len, cut: true, at: q => detail(cars[name], from, to, q, len) };
  }

  // ---- one picture
  const LAMPS = s => { const r = s.room, on = Math.max(0, r - 0.16) / 0.84; return [ // centre, half length, half width, brightness
    [[1.05, 3.1, 0.1], [0, 0, 3.0], [0.13, 0, 0], 15 * on], [[-1.05, 3.1, 0.1], [0, 0, 3.0], [0.13, 0, 0], 15 * on], [[5.0, 1.95, 0], [0, 0, 3.6], [0, 0.10, 0], 7 * on], [[-5.0, 1.8, 0], [0, 0, 3.6], [0, 0.14, 0], 8 * on],
    [[0.6, 2.3, -6.5], [2.2, 0, 0], [0, 0.13, 0], 8 * on], [[0, 1.9, 7], [2.8, 0, 0], [0, 0.2, 0], 9 * on], [[0, 5.2, 0], [0, 0, 3.2], [1.6, 0, 0], 0.55 * on], [[0, 2.6, s.bar], [2.4, 0, 0], [0, 0, 0.10], 26 * Math.exp(-((s.bar / 3.1) ** 6))], [[6.5, 2.7, 0], [0, 0, 4.2], [0, 0.95, 0], 0.85 * on]]; };
  const TINT = [[1, 0.97, 0.93], [1, 0.97, 0.93], [1, 0.98, 0.95], [0.90, 0.95, 1], [1, 0.96, 0.9], [0.88, 0.94, 1], [1, 1, 1], [1, 0.98, 0.95], [0.9, 0.95, 1]], NEAR = 3, FAR = 60;
  function camera([deg, high, away, wide, look], lens = [0, 0], px = [0, 0]) { // lens: metres off the middle of the lens. What lies as far away as the looked-at point stays sharp
    const a = deg * Math.PI / 180, eye = [look[0] + Math.sin(a) * away, high, look[2] - Math.cos(a) * away], f = unit(sub(look, eye)), r = unit(cross([0, 1, 0], f)), u = cross(f, r), focus = Math.hypot(...sub(look, eye)) - 0.6, F = 1 / Math.tan(wide * Math.PI / 360), A = W / H, row = (v, l, k, j) => { const w = v.map((q, i) => (q + f[i] * l / focus) * k + f[i] * j); return [...w, -dot(w, eye) - l * k]; };
    const X = row(r, lens[0], F, 2 * px[0] / W), Y = row(u, lens[1], F * A, 2 * px[1] / H), zf = (FAR + NEAR) / (FAR - NEAR), zn = -2 * FAR * NEAR / (FAR - NEAR), Z = [...f.map(v => v * zf), -dot(f, eye) * zf + zn], Q = [...f, -dot(f, eye)]; return { eye, m: [0, 1, 2, 3].flatMap(i => [X[i], Y[i], Z[i], Q[i]]) };
  }
  const project = (cam, p) => { const m = cam.m, q = [0, 1, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]); return [(q[0] / q[2] * 0.5 + 0.5) * W, (0.5 - q[1] / q[2] * 0.5) * H]; };
  const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), INK = hex('#F4F1EA');
  function lights(u, s) { const L = LAMPS(s); gl.uniform3fv(u.uLc, L.flatMap(l => l[0])); gl.uniform3fv(u.uLu, L.flatMap(l => l[1])); gl.uniform3fv(u.uLv, L.flatMap(l => l[2])); gl.uniform3fv(u.uLi, L.flatMap((l, i) => TINT[i].map(c => c * l[3]))); gl.uniform1f(u.uRoom, s.room); }
  function sample(s, cam, tilt, weight, line) {
    const car = s.car, mats = new Float32Array(192 * 4), glow = new Float32Array(256); s.poses.forEach((p, i) => { mats.set(p.m, i * 12); glow[4 * i] = p.glow; });
    const use = (p, flip) => { gl.useProgram(p.p); const u = p.u; gl.uniform4fv(u.uM, mats); gl.uniform4fv(u.uF, glow); gl.uniformMatrix4fv(u.uVP, false, cam.m); gl.uniform1f(u.uStep, car.step); gl.uniform1f(u.uFlip, flip); gl.uniform2fv(u.uTilt, tilt); gl.uniform3fv(u.uInk, INK); gl.uniform3fv(u.uGlow, car.glow); gl.uniform1f(u.uFront, s.front); return u; };
    const surf = (flip, clear) => { const u = use(P.surf, flip); lights(u, s); gl.uniform3f(u.uEye, cam.eye[0], cam.eye[1] * flip, cam.eye[2]); gl.uniform1f(u.uLamp, s.lamp * 2.2); gl.uniform1f(u.uPulse, s.pulse); gl.uniform1f(u.uFlipF, flip); gl.uniform1f(u.uGrip, s.grip); gl.uniform1f(u.uGlass, clear ? 1 : 0); gl.uniform1i(u.uSkin, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, car.skinned); gl.bindVertexArray(car.surf);
      if (!clear) return gl.drawElements(gl.TRIANGLES, s.whole || flip < 0 ? car.triangles.seen : car.triangles.solid, gl.UNSIGNED_INT, 0); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, car.triangles.clear, gl.UNSIGNED_INT, car.triangles.solid * 4); gl.depthMask(true); gl.disable(gl.BLEND); };
    const edges = (flip, k, hidden) => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); let u = use(P.edge, flip); gl.uniform2f(u.uSize, flip < 0 ? W >> 1 : W, flip < 0 ? H >> 1 : H); gl.uniform1f(u.uWide, 0.42); gl.uniform1f(u.uLine, k); gl.uniform1f(u.uKeep, hidden ? 0 : s.keep); gl.bindVertexArray(car.edges); if (hidden) gl.depthFunc(gl.GREATER); gl.drawElements(gl.TRIANGLES, (s.whole || flip < 0 ? car.strong.seen : car.strong.count) * 6, gl.UNSIGNED_INT, 0); gl.depthFunc(gl.LEQUAL);
      if (!hidden && s.fine && flip > 0 && s.front < 3.4) { u = use(P.fine, flip); gl.uniform1f(u.uFine, s.fine); gl.bindVertexArray(car.lines); gl.drawElements(gl.LINES, car.fine.count, gl.UNSIGNED_INT, 0); } gl.depthMask(true); gl.disable(gl.BLEND); };
    const clean = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
    clean(T.mir); surf(-1); if (s.front < 3.4) edges(-1, line * 0.8); clean(T.one); gl.depthMask(false); gl.useProgram(P.wall.p); gl.uniform1f(P.wall.u.uRoom, s.room); gl.bindVertexArray(T.none); gl.drawArrays(gl.TRIANGLES, 0, 3); // first the car upside down, for the polished floor. Half size is enough for a blurred mirror
    { const p = P.floor; gl.useProgram(p.p); const u = p.u; gl.uniformMatrix4fv(u.uVP, false, cam.m); lights(u, s); gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uGrip, s.grip); gl.uniform1f(u.uMarks, s.marks); gl.uniform3fv(u.uInk, INK); gl.uniform2f(u.uShadeSize, car.floor.x, car.floor.z); gl.uniform1i(u.uShade, 0); gl.uniform1i(u.uMir, 1); gl.uniform2f(u.uSize, W, H); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.mir.c); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, car.shade); gl.bindVertexArray(T.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); }
    surf(1); if (s.front < 4) edges(1, line * 0.05, true); surf(1, true); edges(1, line); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.sum.f); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const u = P.sum.u; gl.useProgram(P.sum.p); gl.uniform1i(u.uC, 0); gl.uniform1i(u.uD, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.one.d); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.one.c); gl.uniform2f(u.uNF, NEAR, FAR); gl.uniform1f(u.uWeight, weight); gl.uniform1f(u.uLine, line * 0.5); gl.uniform3fv(u.uInk, INK); gl.bindVertexArray(T.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
  }
  function picture(p, t, most) {
    const local = t - p.t0, SHUT = 0.62 / 60, ends = [local - SHUT / 2, local + SHUT / 2].map(q => p.at(clamp(q, 0, p.len))), eyes = ends.map(s => camera(s.cam)), way = Math.max(...ends[0].car.pieces.map((g, i) => { const [a, b] = ends.map((s, e) => { const m = s.poses[i].m, c = g.centre; return project(eyes[e], [0, 1, 2].map(r => m[4 * r] * c[0] + m[4 * r + 1] * c[1] + m[4 * r + 2] * c[2] + m[4 * r + 3])); }); return Math.hypot(a[0] - b[0], a[1] - b[1]); })), count = p.cut ? Math.round(most * 1.6) : Math.round(clamp(way / 1.6, Math.min(16, most), most)), // more samples when something moves fast, so that a line smears and does not repeat. The close cuts are cheap to draw and have a soft background, they get the most
       clear = f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }; clear(T.sum.f); let mid;
    for (let i = 0; i < count; i++) { const q = clamp(local + ((i + 0.5) / count - 0.5) * SHUT, 0, p.len), s = p.at(q), r = Math.sqrt((i + 0.5) / count), a = i * 2.39996, lens = [r * Math.cos(a) * s.lens, r * Math.sin(a) * s.lens], px = [(0.5 + i * 0.754878) % 1 - 0.5, (0.5 + i * 0.569840) % 1 - 0.5], b = ((i * 0.618034) % 1), w = i * 1.7, tilt = [Math.sqrt(b) * Math.cos(w) * 0.05, Math.sqrt(b) * Math.sin(w) * 0.05]; sample(s, camera(s.cam, lens, px), tilt, 1 / count, s.line); if (i === count >> 1) mid = s; }
    const pass = (pr, to, tex, set) => { gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pr.u.uC, 0); if (set) set(pr.u); gl.bindVertexArray(T.none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    let from = T.sum.c; T.b.forEach((b, i) => { pass(P.down, b, from, u => gl.uniform1f(u.uKnee, i ? 0 : mix(0.02, 0.9, clamp((mid.room - 0.16) / 0.6)))); from = b.c; }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.b.length - 1; i > 0; i--) pass(P.up, T.b[i - 1], T.b[i].c, u => gl.uniform1f(u.uK, 0.85)); gl.disable(gl.BLEND);
    pass(P.last, null, T.sum.c, u => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.b[0].c); gl.uniform1i(u.uB, 1); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(u.uSeed, Math.round(t * 60) % 997); gl.uniform1f(u.uExpo, mid.expo); }); return mid;
  }

  // ---- small type at the edge
  const FONT = 'Bahnschrift, "Arial Narrow", sans-serif', WHITE = '#F4F1EA', number = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');
  function type(ctx, s, x, y, size, { weight = 400, alpha = 1, color = WHITE, track = 0, align = 'left', wide = false } = {}) { if (alpha <= 0.004) return; ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${FONT}`; ctx.fontStretch = wide ? 'normal' : 'semi-condensed'; ctx.letterSpacing = track * size + 'px'; ctx.textAlign = align; ctx.fillText(s, align === 'right' ? x + track * size : x, y); }
  const line = (ctx, x0, y0, x1, y1, alpha, color = WHITE, w = 1.5) => { ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  function words(ctx, p, t, s) {
    const X = 112, Y = 968, R = W - 112, car = s.car, q = t - p.t0, b = p.len / 4; ctx.save(); ctx.textBaseline = 'alphabetic';
    if (p.cut) { const g = ctx.createLinearGradient(0, H, 0, 700); for (const [k, v] of [[0, 0.88], [0.35, 0.62], [0.7, 0.18], [1, 0]]) g.addColorStop(k, `rgba(4,4,5,${v})`); ctx.fillStyle = g; ctx.fillRect(0, 700, W, H - 700); }
    else for (const [x, y, r, a] of [[X + 150, 130, 460, 0.9], [X + 130, Y - 40, 400, 0.5], [R - 130, Y - 50, 400, 0.5]]) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); for (const [k, v] of [[0, 1], [0.4, 0.72], [0.7, 0.24], [1, 0]]) g.addColorStop(k, `rgba(4,4,5,${v * a})`); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore(); } // calm ground behind the small type, because parts fly past there
    const counts = (a, k) => { [['PARTS', a.parts], ['TRIANGLES', a.triangles], ['CORNERS', a.corners]].forEach(([n, v], i) => { const y = Y - (2 - i) * 46; type(ctx, number(v), R - 118, y, 34, { weight: 500, alpha: 0.95 * k, align: 'right' }); type(ctx, n, R - 102, y - 1, 19, { weight: 400, alpha: 0.85 * k, track: 0.12 }); }); };
    if (!p.cut) { // a true measure on the floor: from axle to axle, in millimetres
      const w = car.wheelbase / 2, k = out5(span(q, 1.0 * b, 1.9 * b)), a = 0.5 * k, eye = camera(s.cam), at = z => project(eye, [car.beside, 0, z * w]), tick = (z, h) => { const u = at(z), v = project(eye, [car.beside - h, 0, z * w]), n = project(eye, [car.beside + h * 0.6, 0, z * w]); line(ctx, n[0], n[1], v[0], v[1], a, WHITE, 1.25); };
      if (k > 0) { const l = at(-k), r = at(k), m = at(0); line(ctx, l[0], l[1], r[0], r[1], a * 0.8, WHITE, 1.25); tick(-k, 0.13); tick(k, 0.13); ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(Math.atan2(r[1] - l[1], r[0] - l[0])); type(ctx, number(car.wheelbase * 1000 * k) + ' mm', 0, 25, 17, { weight: 500, alpha: 0.8 * k, track: 0.08, align: 'center' }); ctx.restore(); }
    }
    if (p.cut) { const all = Object.values(cars).reduce((a, c) => ({ parts: a.parts + c.count.parts, triangles: a.triangles + c.count.triangles, corners: a.corners + c.count.corners }), { parts: 0, triangles: 0, corners: 0 }); counts(all, 1); type(ctx, 'FOUR CARS', X, Y, 24, { weight: 600, track: 0.06 }); }
    else {
      const T = car.pieces.map(g => ({ g, at: snapAt(g, b) })).sort((a, c) => a.at - c.at || a.g.id - c.g.id), sum = { parts: 0, triangles: 0, corners: 0 }; for (const { g, at } of T) { const k = out3(span(q, at, at + 0.10)); for (const n in sum) sum[n] += g[n] * k; } counts(sum, soft(span(q, 0.02, 0.14)));
      const log = T.filter(e => e.at <= q); let y = Y, i = 0; for (const e of log.reverse().slice(0, 5)) { const age = q - e.at, fresh = Math.exp(-age / 0.10); type(ctx, e.g.label, X + 26, y, i ? 17 : 24, { weight: i ? 400 : 600, alpha: i ? 0.62 - 0.12 * i : 1, track: 0.05 }); y -= i ? 25 : 34; i++; }
      if (log.length) line(ctx, X, Y - 9, X + 16, Y - 9, 1, car.accent, 3);
    }
    if (!p.cut) { type(ctx, car.n, X, 128, 20, { weight: 600, color: car.accent }); line(ctx, X + 34, 121, X + 34 + 40 * out5(span(q, 0, 0.3)), 121, 0.5); type(ctx, car.name, X + 90, 128, 20, { weight: 600, track: 0.10, alpha: soft(span(q, 0, 0.12)) }); type(ctx, car.sub, X + 90, 160, 20, { alpha: 0.82 * soft(span(q, 0.06, 0.2)), track: 0.10 }); }
    ctx.restore();
  }

  Film.gfx('mesh-build', {
    async load(data = {}) { start(); const part = data.part || 'all'; for (const c of part === 'all' ? ALL : [part]) await fetchCar(c); try { await document.fonts.load(`600 24px Bahnschrift`); } catch {} },
    draw(ctx, t, dur, data = {}) {
      const p = plan(clamp(t, 0, dur - 1e-6), dur, data.part || 'all'); ctx.save(); ctx.globalAlpha = 1; if (!p) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.restore(); return; }
      const s = picture(p, t, data.samples || 28); ctx.drawImage(cv, 0, 0, W, H); ctx.restore(); if (data.text !== false) words(ctx, p, t, s);
    },
  });
})();
