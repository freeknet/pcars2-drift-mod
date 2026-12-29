// All drawing on the picture. Textures have their first row at the top, so v runs down like in a picture.
'use strict';
window.Shaders = (() => {
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 uv; out vec4 o; const vec3 L = vec3(.2126, .7152, .0722);
vec3 lin(vec3 c) { return pow(max(c, 0.), vec3(2.2)); } vec3 disp(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)); }
uint mixup(uint x) { x = x * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (x >> 22u) ^ x; }
float hash(ivec2 p, int k) { return float(mixup(uint(p.x) + mixup(uint(p.y) + mixup(uint(k))))) / 4294967295.; }
`;
  const S = {};
  S.vertex = `#version 300 es
uniform float turn; out vec2 uv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); uv = p * .5 + .5; if (turn > 0.) uv.y = 1. - uv.y; gl_Position = vec4(p, 0, 1); }`;
  S.copy = HEAD + `uniform sampler2D A; void main() { o = texture(A, uv); }`;

  // One clip as the camera of the film sees it, in linear light. The clip has more points than the film, so each point is a proper
  // average of what it covers (Lanczos): no flicker on fences and lettering when the picture moves slowly.
  S.scene = HEAD + `uniform sampler2D A, B; uniform float part, fringe, aspect, foot, many; uniform vec2 size, cover; uniform vec4 cam;
vec2 place(float k) { vec2 p = uv - .5; p *= 1. + k * dot(p, p) * 2.; p.x *= aspect; float s = sin(cam.w), c = cos(cam.w); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.x /= aspect; return p / cam.z * cover + .5 + cam.xy; }
vec3 w(vec3 x) { x = min(abs(x), 2.) * 3.14159265 + 1e-4; return 2. * sin(x) * sin(x * .5) / (x * x); }
// Red and blue look at places a little apart, but all three share one square of 8 x 8 points: 64 reads instead of 108
vec3 one(sampler2D T) { vec2 r = place(fringe), g = place(0.), b = place(-fringe); if (many > .5) return lin(vec3(texture(T, r).r, texture(T, g).g, texture(T, b).b));
  vec2 m = floor(g * size - .5) - 3.; vec3 X = vec3(r.x, g.x, b.x) * size.x - .5 - m.x, Y = vec3(r.y, g.y, b.y) * size.y - .5 - m.y, sx = vec3(0), sy = vec3(0), v = vec3(0); ivec2 e = ivec2(size) - 1;
  for (int y = 0; y < 8; y++) { vec3 wy = w((float(y) - Y) / foot), q = vec3(0); sx = vec3(0); for (int x = 0; x < 8; x++) { vec3 wx = w((float(x) - X) / foot); q += wx * texelFetch(T, clamp(ivec2(m) + ivec2(x, y), ivec2(0), e), 0).rgb; sx += wx; } v += wy * q; sy += wy; }
  return lin(clamp(v / (sx * sy), 0., 1.)); }
void main() { vec3 c = one(A); if (part > 0.) c = mix(c, one(B), part); o = vec4(c, 1); }`;

  // Small pictures of the glow. A game picture ends at 1, a real lamp does not: near 1 the light is raised again before it is spread.
  S.bright = HEAD + `uniform sampler2D A; uniform vec2 px; uniform float from, layer;
vec3 one(vec2 d) { vec4 t = texture(A, uv + d * px); if (layer > 0.) return lin(t.rgb); float m = max(t.r, max(t.g, t.b)), k = pow(from, 2.2); return min(t.rgb * smoothstep(k, k + .5, m) * (1. + 1.6 * smoothstep(.8, 1., m)), vec3(3)); }
void main() { o = vec4((one(vec2(-1)) + one(vec2(1, -1)) + one(vec2(-1, 1)) + one(vec2(1))) * .25, 1); }`;
  S.down = HEAD + `uniform sampler2D A; uniform vec2 px; vec3 a(float x, float y) { return texture(A, uv + vec2(x, y) * px).rgb; }
void main() { o = vec4(a(0., 0.) * .125 + (a(-2., -2.) + a(2., -2.) + a(-2., 2.) + a(2., 2.)) * .03125 + (a(0., -2.) + a(0., 2.) + a(-2., 0.) + a(2., 0.)) * .0625 + (a(-1., -1.) + a(1., -1.) + a(-1., 1.) + a(1., 1.)) * .125, 1); }`;
  S.up = HEAD + `uniform sampler2D A, B; uniform vec2 px; uniform float keep; vec3 a(float x, float y) { return texture(A, uv + vec2(x, y) * px).rgb; }
void main() { vec3 t = (a(0., 0.) * 4. + (a(-1., 0.) + a(1., 0.) + a(0., -1.) + a(0., 1.)) * 2. + a(-1., -1.) + a(1., -1.) + a(-1., 1.) + a(1., 1.)) / 16.; o = vec4(mix(texture(B, uv).rgb, t, keep), 1); }`;

  S.grade = HEAD + `uniform sampler2D A, NEAR, WIDE; uniform vec3 warm, lift, cool, sun; uniform float exposure, fill, contrast, knee, white, sat, dense, green, sky, halo, bloom;
float curve(float x) { x = .4 * pow(max(x, 0.) / .4, contrast); return x < knee ? x : knee + (white - knee) * (1. - exp(-(x - knee) / (white - knee))); }
void main() {
  vec3 c = texture(A, uv).rgb;
  c += texture(NEAR, uv).rgb * vec3(1., .3, .09) * halo * .5 + texture(WIDE, uv).rgb * vec3(1., .86, .68) * bloom; // halation is red because the red layer lies deepest in the film
  c *= warm * exposure;
  vec3 d = disp(c); d *= 1. + fill * pow(max(1. - max(d.r, max(d.g, d.b)), 0.), 4.); float hi = max(d.r, max(d.g, d.b)), lo = min(d.r, min(d.g, d.b));
  // Game green and game sky are too pure. Only the part that is greener (or more cyan) than the rest is moved
  float g = max(d.g - max(d.r, d.b), 0.) * green; d += g * vec3(.42, -.3, -.08);
  float s = max(min(d.g, d.b) - d.r, 0.) * sky; d += s * vec3(.5, -.16, .06);
  float y = dot(d, L), k = hi - lo; d = mix(vec3(y), d, sat * (1. - .16 * smoothstep(.45, .95, k))) * (1. - dense * k * k);
  // Curve half for each colour (highlights lose colour, like film), half for the light alone (red stays red)
  float l = max(dot(d, L), 1e-4), t = curve(l); d = max(d, 0.); vec3 each = vec3(curve(d.r), curve(d.g), curve(d.b)), all = d * t / l; all = mix(all, vec3(t), smoothstep(white, white + .5, max(all.r, max(all.g, all.b)))); d = mix(all, each, .6);
  l = dot(d, L); d += cool * pow(1. - l, 3.) * smoothstep(0., .1, l) + sun * l * l; d = lift + d * (1. - lift);
  o = vec4(clamp(d, 0., 1.), 1); }`;

  // Whip and zoom: the shutter is open while the camera moves, so many places are averaged in linear light. Each point starts at another
  // moment, which turns the steps between the places into fine grain. Outside the picture it goes on as in a mirror.
  S.move = HEAD + `uniform sampler2D A, B; uniform vec4 at[49]; uniform int salt;
void main() { vec3 c = vec3(0); float j = hash(ivec2(gl_FragCoord.xy), salt); for (int i = 0; i < 48; i++) { vec4 p = at[i], q = at[i + 1]; if (p.z == q.z) p = mix(p, q, j); vec2 u = (uv - .5) / p.y + .5 + vec2(p.x, 0); c += lin((p.z > .5 ? textureLod(B, u, 0.) : textureLod(A, u, 0.)).rgb); } o = vec4(disp(c / 48.), 1); }`;

  // One layer over the picture. Its light (glow, add) is added as light, its paint covers.
  S.layer = HEAD + `uniform sampler2D A, B, NEAR, WIDE; uniform float glow, add;
void main() { vec3 c = texture(A, uv).rgb; vec4 t = texture(B, uv); if (glow > 0.) c = disp(lin(c) + (texture(NEAR, uv).rgb * .55 + texture(WIDE, uv).rgb * .6) * glow);
  if (add > .5) { vec3 x = lin(c) + lin(t.rgb); c = disp(x); } else c = c * (1. - t.a) + t.rgb; o = vec4(c, 1); }`;

  // The flash lies under the layers: words that come with the hit can be read from their first picture on
  S.flash = HEAD + `uniform sampler2D A; uniform float flash, aspect; void main() { vec3 c = lin(texture(A, uv).rgb); float r = length((uv - vec2(.5, .46)) * vec2(aspect, 1.));
  c = c * (1. + 4. * flash) + vec3(1., .9, .74) * .8 * flash * flash * (1.15 - .45 * r); o = vec4(disp(mix(c, 1. - exp(-c * 1.25), min(1., flash * 3.))), 1); }`;

  S.finish = HEAD + `uniform sampler2D A; uniform float light, corner, grain, bars, aspect; uniform vec2 size; uniform int salt;
float fine(ivec2 p, int k) { float s = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) s += (hash(p + ivec2(x, y), k) + hash(p + ivec2(x, y), k + 7919) - 1.) * (x == 0 && y == 0 ? 1. : x == 0 || y == 0 ? .38 : .14); return s; }
void main() {
  vec3 c = lin(texture(A, uv).rgb) * light;
  vec2 q = (uv - .5) * vec2(aspect, 1.); c *= 1. - corner * smoothstep(.25, 1.1, length(q)) ;
  vec3 d = disp(c); float l = clamp(dot(d, L), 0., 1.); ivec2 p = ivec2(gl_FragCoord.xy);
  // Grain sits in the middle tones, thins out in white and is almost gone in black
  float a = grain * (.25 + 1.5 * sqrt(l) * (1. - .75 * l)); d += a * (fine(p, salt) + .18 * vec3(fine(p, salt + 1), 0, fine(p, salt + 2)));
  float edge = bars * size.y, row = min(uv.y, 1. - uv.y) * size.y; d *= bars > 0. ? clamp(row - edge + .5, 0., 1.) : 1.;
  o = vec4(clamp(d, 0., 1.), 1); }`;

  // The picture as the encoder wants it (NV12, bt709, 16..235): four bytes of a row in each point. Grey rows first, then the colour rows at half size.
  // Colour points sit on the left of each pair, as H.264 says. A little noise before rounding keeps dark skies free of steps.
  S.pack = HEAD + `uniform sampler2D A; uniform ivec2 size; uniform int salt;
vec3 at(ivec2 p) { return texelFetch(A, clamp(p, ivec2(0), size - 1), 0).rgb; }
vec2 col(ivec2 p) { vec3 c = vec3(0); for (int y = 0; y < 2; y++) c += at(p + ivec2(-1, y)) + 2. * at(p + ivec2(0, y)) + at(p + ivec2(1, y)); c /= 8.; float Y = dot(c, L); return vec2((c.b - Y) / 1.8556, (c.r - Y) / 1.5748); }
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 v; int x = p.x * 4;
  if (p.y < size.y) { for (int i = 0; i < 4; i++) v[i] = 16. + 219. * dot(at(ivec2(x + i, p.y)), L) + hash(ivec2(x + i, p.y), salt) - .5; }
  else { int y = (p.y - size.y) * 2; v = vec4(col(ivec2(x, y)), col(ivec2(x + 2, y))) * 224. + 128. + vec4(hash(p, salt + 1), hash(p, salt + 2), hash(p, salt + 3), hash(p, salt + 4)) - .5; }
  o = floor(clamp(v, 0., 255.) + .5) / 255.; }`;

  // ---- Slow motion. A picture between two others is not a mix of them: everything on it has moved a part of its way. So first the way of each
  // point is looked for, from a tiny picture up to half size, and always as seen from the new picture: then no holes can open in it.
  S.grey = HEAD + `uniform sampler2D A; void main() { vec2 d = .25 / vec2(textureSize(A, 0)); vec3 c = texture(A, uv).rgb * .5 + (texture(A, uv + d * vec2(4, 4)).rgb + texture(A, uv + d * vec2(-4, 4)).rgb + texture(A, uv + d * vec2(4, -4)).rgb + texture(A, uv - d * 4.).rgb) * .125; o = vec4(dot(c, L)); }`;
  const INSIDE = 'float ins(vec2 p) { vec2 e = step(0., p) * step(p, vec2(1)); return e.x * e.y; }';
  S.way = HEAD + INSIDE + `uniform sampler2D A, B, C; uniform float level, part, first; uniform vec2 px;
float a(vec2 p) { return textureLod(A, p, level).r; } float b(vec2 p) { return textureLod(B, p, level).r; }
// How badly the surroundings fit when they move by v. Outside the picture nobody knows: a middling cost, so that the neighbours decide
float cost(vec2 v) { vec2 p = uv - part * v, q = uv + (1. - part) * v; float s = 0., n = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 d = vec2(x, y) * px; float w = exp(-.12 * float(x * x + y * y)); s += w * mix(.05, min(abs(a(p + d) - b(q + d)), .12), ins(p + d) * ins(q + d)); n += w; } return s / n; }
void main() {
  vec2 v = vec2(0); float best = 1e9; if (first < .5) { v = textureLod(C, uv, 0.).rg; best = cost(v); vec2 v0 = v, step = 2.5 * px; // also try what the neighbours found: an edge between car and road is sharp
    for (int i = 0; i < 9; i++) { vec2 c = i == 8 ? vec2(0) : textureLod(C, uv + vec2(i % 3 - 1, i / 3 - 1) * step * (i == 4 ? 0. : 1.) + (i == 4 ? step * 1.4 : vec2(0)), 0.).rg; float e = cost(c) + .0025 + .0004 * length((c - v0) / px); if (e < best) { best = e; v = c; } } }
  vec2 w0 = v; for (int k = 0; k < 4; k++) { vec2 p = uv - part * v, q = uv + (1. - part) * v; float xx = 0., yy = 0., xy = 0., xt = 0., yt = 0.;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 d = vec2(x, y) * px, i = vec2(px.x, 0), j = vec2(0, px.y); float w = exp(-.15 * float(x * x + y * y)) * ins(p + d) * ins(q + d), t = b(q + d) - a(p + d);
      vec2 g = .25 * vec2(a(p + d + i) - a(p + d - i) + b(q + d + i) - b(q + d - i), a(p + d + j) - a(p + d - j) + b(q + d + j) - b(q + d - j)); w *= .06 / (.06 + abs(t)); xx += w * g.x * g.x; yy += w * g.y * g.y; xy += w * g.x * g.y; xt += w * g.x * t; yt += w * g.y * t; }
    float e = 2e-4; xx += e; yy += e; vec2 m = -vec2(yy * xt - xy * yt, xx * yt - xy * xt) / (xx * yy - xy * xy); v += clamp(m, -1.2, 1.2) * px; }
  // Where nothing fits (a thing that is hidden in one of the pictures) small steps only lead astray: then the way from the smaller picture stays
  float e = cost(v); if (first < .5 && e > best * .97 - .0005) { v = w0; e = best; } o = vec4(v, e, 1); }`;
  // The way that lies most in the middle of its neighbours, those with a good match first: takes out single wrong ones and keeps edges
  S.calm = HEAD + `uniform sampler2D C; uniform vec2 px; void main() { vec3 n[9]; for (int i = 0; i < 9; i++) n[i] = textureLod(C, uv + vec2(i % 3 - 1, i / 3 - 1) * px, 0.).rgb; float best = 1e9; vec2 v = n[4].xy;
  for (int i = 0; i < 9; i++) { float s = n[i].z * 4.; for (int j = 0; j < 9; j++) s += length((n[i].xy - n[j].xy) / px) / (.012 + n[j].z); if (s < best) { best = s; v = n[i].xy; } } o = vec4(v, n[4].z, 1); }`;
  // V: the way seen from the new picture. VA, VB: the way seen from the picture before and after
  S.between = HEAD + INSIDE + `uniform sampler2D A, B, V, VA, VB; uniform float part; uniform vec2 px, cell;
vec3 sharp(sampler2D T, vec2 u) { vec2 p = u / px - .5, i = floor(p), f = p - i; vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), m = b + c, q = (i + .5 + c / m) * px, l = (i - .5) * px, r = (i + 2.5) * px;
  vec4 s = vec4(textureLod(T, vec2(q.x, l.y), 0.).rgb, 1) * m.x * a.y + vec4(textureLod(T, vec2(l.x, q.y), 0.).rgb, 1) * a.x * m.y + vec4(textureLod(T, q, 0.).rgb, 1) * m.x * m.y + vec4(textureLod(T, vec2(r.x, q.y), 0.).rgb, 1) * d.x * m.y + vec4(textureLod(T, vec2(q.x, r.y), 0.).rgb, 1) * m.x * d.y; return clamp(s.rgb / s.a, 0., 1.); }
float off(vec2 v) { vec2 p = uv - part * v, q = uv + (1. - part) * v; float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 d = vec2(x, y) * px * 1.5; vec3 e = abs(textureLod(A, p + d, 0.).rgb - textureLod(B, q + d, 0.).rgb); s += min(e.r + e.g + e.b, .6); } return s / 9.; }
void main() { vec2 v = textureLod(V, uv, 0.).rg; float best = off(v) - .002; for (int i = 0; i < 8; i++) { vec2 d = i < 4 ? vec2(i % 2 * 2 - 1, i / 2 * 2 - 1) : vec2(i == 4 ? 2 : i == 5 ? -2 : 0, i == 6 ? 2 : i == 7 ? -2 : 0); vec2 c = textureLod(V, uv + d * cell * .75, 0.).rg; float e = off(c); if (e < best) { best = e; v = c; } }
  vec2 p = uv - part * v, q = uv + (1. - part) * v; float ia = ins(p), ib = ins(q); vec3 a = sharp(A, p), b = sharp(B, q), c = mix(a, b, ia * ib > .5 ? part : ib > ia ? 1. : 0.);
  float bad = max(smoothstep(.07, .16, best), 1. - max(ia, ib)); if (bad > 0.) { // Seen in one of the two pictures only, because something passes in front. Look around for a way that ends here, and take that one picture
    float score = 1e9; vec2 w = v; float side = part < .5 ? 0. : 1.; for (int i = 0; i < 20; i++) { float r = .0025 * pow(1.22, float(i)), t = 2.39996 * float(i); vec2 s = uv + r * vec2(cos(t), sin(t) * 1.7778) * (i > 0 ? 1. : 0.);
      vec2 f = textureLod(VA, s, 0.).rg; f = textureLod(VA, uv - part * f, 0.).rg; vec3 z = textureLod(VA, uv - part * f, 0.).rgb; float e = length((z.xy - f) / cell) + r * 60. + part + (1. - ins(uv - part * f)) * 50.; if (e < score) { score = e; w = f; side = 0.; }
      f = textureLod(VB, s, 0.).rg; f = textureLod(VB, uv + (1. - part) * f, 0.).rg; z = textureLod(VB, uv + (1. - part) * f, 0.).rgb; e = length((z.xy - f) / cell) + r * 60. + 1. - part + (1. - ins(uv + (1. - part) * f)) * 50.; if (e < score) { score = e; w = f; side = 1.; } }
    c = mix(c, side < .5 ? sharp(A, uv - part * w) : sharp(B, uv + (1. - part) * w), bad); }
  o = vec4(c, 1); }`;
  return S;
})();
