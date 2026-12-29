// The DeLorean's jump at 88 mph, drawn by ReShade inside the game's picture. It reads the game's depth, so lightning, sparks and fire stand on the
// road and behind or in front of the car, and their light falls on road, car and walls. How it works and how to change it: README.md beside this file.
//
// kit/delorean/fx/jump.js reads speed and slide angle from the game and passes them on as key codes that no keyboard has (signal.js).
// Units: metres, seconds. View axes: x right, y up, z into the picture. Car axes: x right, y up, z forward, origin on the road below its middle.
#include "ReShade.fxh"

// The camera of the game. Measured with the depth picture, see README.md.
#ifndef JUMP_NEAR
 #define JUMP_NEAR 0.2
#endif
#ifndef JUMP_INSIDE    // the same for the cameras in and on the car
 #define JUMP_INSIDE 0.1
#endif
#ifndef JUMP_FAR
 #define JUMP_FAR 3000.0
#endif
#ifndef JUMP_TAN      // tangent of half the vertical opening angle
 #define JUMP_TAN 0.4142
#endif
#ifndef JUMP_HEIGHT   // chase camera above the road, and how far it looks down
 #define JUMP_HEIGHT 1.62
#endif
#ifndef JUMP_PITCH
 #define JUMP_PITCH 0.017
#endif
#ifndef JUMP_YAW      // share of the slide angle by which the chase camera sees the car turned
 #define JUMP_YAW 0.3
#endif

uniform float Strength < ui_type = "slider"; ui_min = 0.0; ui_max = 2.0; ui_label = "Brightness of the jump"; > = 1.0;
uniform float frametime < source = "frametime"; >;
#define KEY(name, code) uniform bool name < source = "key"; keycode = code; mode = ""; >;
KEY(kAlive, 0x88) KEY(kJump, 0x89)
KEY(kSlip0, 0x8A) KEY(kSlip1, 0x8B) KEY(kSlip2, 0x8C) KEY(kSlip3, 0x8D) KEY(kSlip4, 0x8E)
KEY(kCharge0, 0x97) KEY(kCharge1, 0x98) KEY(kCharge2, 0x99) KEY(kCharge3, 0x9A)
KEY(kSpeed0, 0x9B) KEY(kSpeed1, 0x9C) KEY(kSpeed2, 0x9D) KEY(kSpeed3, 0x9E) KEY(kSpeed4, 0x9F)

KEY(kDepth, 0x8F) // held by measure.js: shows the depth as numbers in place of the picture

static const float LASTS = 3.4;       // the whole jump
static const float TRACK = 0.785;     // half the distance between the rear wheels
static const float AXLE = -1.204;     // rear axle in car axes
#define SOURCE (o.chase > 0.5 ? float3(0.0, 0.62, 3.1) : float3(0.0, 1.15, 5.2)) // the light that opens in front of the nose. From inside the car it has to stand above the dashboard
static const float3 BLUE = float3(0.20, 0.46, 1.0), ICE = float3(0.62, 0.82, 1.0);

texture2D tState { Width = 8; Height = 1; Format = RGBA32F; };
texture2D tBefore { Width = 8; Height = 1; Format = RGBA32F; };
texture2D tShine { Width = 5; Height = 1; Format = RGBA32F; };
texture2D tNoise { Width = 256; Height = 256; Format = RG16F; };
texture2D tScene { Width = BUFFER_WIDTH / 4; Height = BUFFER_HEIGHT / 4; Format = RGBA16F; MipLevels = 6; };
texture2D tVolume { Width = BUFFER_WIDTH / 2; Height = BUFFER_HEIGHT / 2; Format = RGBA16F; };
texture2D tLight { Width = BUFFER_WIDTH; Height = BUFFER_HEIGHT; Format = RGBA16F; };
texture2D tB1 { Width = BUFFER_WIDTH / 2; Height = BUFFER_HEIGHT / 2; Format = RGBA16F; };
texture2D tB2 { Width = BUFFER_WIDTH / 4; Height = BUFFER_HEIGHT / 4; Format = RGBA16F; };
texture2D tB3 { Width = BUFFER_WIDTH / 8; Height = BUFFER_HEIGHT / 8; Format = RGBA16F; };
texture2D tB4 { Width = BUFFER_WIDTH / 16; Height = BUFFER_HEIGHT / 16; Format = RGBA16F; };
texture2D tB5 { Width = BUFFER_WIDTH / 32; Height = BUFFER_HEIGHT / 32; Format = RGBA16F; };
texture2D tB6 { Width = BUFFER_WIDTH / 64; Height = BUFFER_HEIGHT / 64; Format = RGBA16F; };
texture2D tU5 { Width = BUFFER_WIDTH / 32; Height = BUFFER_HEIGHT / 32; Format = RGBA16F; };
texture2D tU4 { Width = BUFFER_WIDTH / 16; Height = BUFFER_HEIGHT / 16; Format = RGBA16F; };
texture2D tU3 { Width = BUFFER_WIDTH / 8; Height = BUFFER_HEIGHT / 8; Format = RGBA16F; };
texture2D tU2 { Width = BUFFER_WIDTH / 4; Height = BUFFER_HEIGHT / 4; Format = RGBA16F; };
texture2D tU1 { Width = BUFFER_WIDTH / 2; Height = BUFFER_HEIGHT / 2; Format = RGBA16F; };
sampler2D sState { Texture = tState; MinFilter = POINT; MagFilter = POINT; MipFilter = POINT; };
sampler2D sBefore { Texture = tBefore; MinFilter = POINT; MagFilter = POINT; MipFilter = POINT; };
sampler2D sShine { Texture = tShine; MinFilter = POINT; MagFilter = POINT; MipFilter = POINT; };
sampler2D sNoise { Texture = tNoise; AddressU = WRAP; AddressV = WRAP; };
sampler2D sDepth { Texture = ReShade::DepthBufferTex; MinFilter = POINT; MagFilter = POINT; MipFilter = POINT; };
sampler2D sScene { Texture = tScene; }; sampler2D sVolume { Texture = tVolume; }; sampler2D sLight { Texture = tLight; };
sampler2D sB1 { Texture = tB1; }; sampler2D sB2 { Texture = tB2; }; sampler2D sB3 { Texture = tB3; }; sampler2D sB4 { Texture = tB4; }; sampler2D sB5 { Texture = tB5; }; sampler2D sB6 { Texture = tB6; };
sampler2D sU5 { Texture = tU5; }; sampler2D sU4 { Texture = tU4; }; sampler2D sU3 { Texture = tU3; }; sampler2D sU2 { Texture = tU2; }; sampler2D sU1 { Texture = tU1; };

// ---- numbers by chance ----
uint Mix(uint v) { v = v * 747796405u + 2891336453u; uint w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return (w >> 22u) ^ w; }
float Rnd(uint v) { return float(Mix(v) >> 8u) / 16777216.0; }
float3 Rnd3(uint v) { uint a = Mix(v), b = Mix(a), c = Mix(b); return float3(a >> 8u, b >> 8u, c >> 8u) / 16777216.0; }
float Noise(float3 p) { float3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); float2 uv = i.xy + float2(37.0, 239.0) * i.z + f.xy; float2 n = tex2Dlod(sNoise, float4((uv + 0.5) / 256.0, 0, 0)).xy; return lerp(n.x, n.y, f.z); }

// ---- where things are ----
float3 Ray(float2 uv) { return float3((uv.x * 2.0 - 1.0) * JUMP_TAN * BUFFER_ASPECT_RATIO, (1.0 - uv.y * 2.0) * JUMP_TAN, 1.0); }
float Metres(float2 uv, float near) {
  float d = tex2Dlod(sDepth, float4(uv, 0, 0)).x; if (asuint(d) - 1u < 0x3F800000u) return near * JUMP_FAR / (JUMP_FAR - d * (JUMP_FAR - near));
  float y = Ray(uv).y; return y < -0.001 ? min(-0.61 / y, JUMP_FAR) : JUMP_FAR; // In the bumper camera ReShade finds no depth and gives numbers below 0 and no numbers at all, which "d > 0" lets through. Hence the bits: only 0 to 1 counts. That camera is 61 cm above the road and looks straight ahead
}
float Depth(float2 uv) { return Metres(uv, tex2Dfetch(sState, int2(2, 0)).w > 0.5 ? JUMP_NEAR : JUMP_INSIDE); }
float3 View(float2 uv) { return Ray(uv) * Depth(uv); }
float4 Plane(float3 a, float3 b, float3 c) { float3 n = normalize(cross(b - a, c - a)); n *= sign(n.y); return float4(n, -dot(n, a)); }
float4 Road(float near) { // the road from two times three places beside and below the car, w is the height of the camera and 0 if neither makes a sensible plane
  float2 at[6] = { float2(0.5, 0.985), float2(0.14, 0.86), float2(0.86, 0.86), float2(0.04, 0.60), float2(0.96, 0.60), float2(0.04, 0.86) }; float3 q[6]; for (int i = 0; i < 6; i++) q[i] = Ray(at[i]) * Metres(at[i], near);
  float3 usual = float3(0, cos(JUMP_PITCH), -sin(JUMP_PITCH)); float4 a = Plane(q[0], q[1], q[2]), b = Plane(q[3], q[4], q[5]);
  return dot(a.xyz, usual) > 0.985 && a.w > 0.12 && a.w < 3.2 ? a : dot(b.xyz, usual) > 0.985 && b.w > 0.12 && b.w < 3.2 ? b : 0.0;
}
float2 Pixel(float3 p) { return (float2(p.x / (JUMP_TAN * BUFFER_ASPECT_RATIO), -p.y / JUMP_TAN) / p.z * 0.5 + 0.5) * BUFFER_SCREEN_SIZE; }
struct Pose { float3 at, right, up, fwd, go, side; float t, charge, speed, dist, clock, chase, height; };
float4 Cell(int i) { return tex2Dfetch(sState, int2(i, 0)); }
Pose Load() {
  float4 a = Cell(0), b = Cell(1), c = Cell(2), d = Cell(3); Pose o;
  o.t = a.x > 0.0 ? LASTS - a.x : -1.0; o.dist = a.y; o.charge = b.y; o.speed = b.z; o.clock = b.w; o.at = c.xyz; o.chase = c.w; o.up = d.xyz; o.height = d.w;
  float3 ahead = normalize(float3(0, 0, 1) - o.up * o.up.z), across = cross(o.up, ahead); float yaw = o.chase * JUMP_YAW * b.x, way = yaw - b.x;
  o.fwd = ahead * cos(yaw) + across * sin(yaw); o.right = cross(o.up, o.fwd); o.go = ahead * cos(way) + across * sin(way); o.side = cross(o.up, o.go);
  return o;
}
float3 ToView(Pose o, float3 p) { return o.at + o.right * p.x + o.up * p.y + o.fwd * p.z; }
float3 ToCar(Pose o, float3 p) { p -= o.at; return float3(dot(p, o.right), dot(p, o.up), dot(p, o.fwd)); }

// ---- how strong, over time ----
float Flash(Pose o) { // one flash, a weaker second one, then a glow that dies away. Never more, because of people who react to flicker
  if (o.t < 0.0) return pow(o.charge, 3.0) * 0.030 * (0.75 + 0.5 * Noise(float3(o.clock * 14.0, 3.5, 0.5)));
  float t = o.t; return (o.chase > 0.5 ? 1.0 : 0.6) * (smoothstep(0.0, 0.035, t) * exp(-max(t - 0.035, 0.0) / 0.10) + 0.16 * smoothstep(0.20, 0.23, t) * exp(-max(t - 0.23, 0.0) / 0.11) + 0.012 * exp(-t / 0.4)); // from inside the car it fills the whole screen
}
float Sparking(Pose o) { return o.t < 0.0 ? o.charge * o.charge * 0.55 : lerp(1.0, 0.30, smoothstep(0.12, 0.7, o.t)) * (1.0 - smoothstep(0.8, 1.7, o.t)); }
float Burning(Pose o) { return o.t < 0.0 ? 0.0 : smoothstep(0.02, 0.16, o.t) * (1.0 - smoothstep(2.1, LASTS - 0.1, o.t)); }

// ---- step 1: what the rest needs to know, eight cells that live from picture to picture ----
int Gray(int g) { g ^= g >> 4; g ^= g >> 2; g ^= g >> 1; return g; } // neighbouring numbers differ in one key only, so a half sent change is harmless
float4 PS_State(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target {
  int i = int(p.x); float4 o = tex2Dfetch(sBefore, int2(i, 0)), a = tex2Dfetch(sBefore, int2(0, 0)), b = tex2Dfetch(sBefore, int2(1, 0));
  float dt = min(frametime * 0.001, 0.1), charge = Gray((kCharge0 ? 1 : 0) + (kCharge1 ? 2 : 0) + (kCharge2 ? 4 : 0) + (kCharge3 ? 8 : 0)) / 15.0;
  if (i == 0) { // time left, metres since the jump, last jump signal, driving
    bool fire = kAlive && a.w > 0.5 && kJump != (a.z > 0.5) && charge > 0.9;
    if (fire) { o.x = LASTS; o.y = 0.0; } else if (kAlive) { o.x = max(o.x - dt, 0.0); o.y += b.z * dt; }
    o.z = kJump ? 1.0 : 0.0; o.w = kAlive ? 1.0 : 0.0; return o;
  }
  if (i == 1) { // slide angle, charge, speed, clock
    float slip = (Gray((kSlip0 ? 1 : 0) + (kSlip1 ? 2 : 0) + (kSlip2 ? 4 : 0) + (kSlip3 ? 8 : 0) + (kSlip4 ? 16 : 0)) - 15.5) / 15.5 * 0.7854, speed = Gray((kSpeed0 ? 1 : 0) + (kSpeed1 ? 2 : 0) + (kSpeed2 ? 4 : 0) + (kSpeed3 ? 8 : 0) + (kSpeed4 ? 16 : 0)) * 1.78816;
    float k = a.w > 0.5 ? 1.0 - exp(-dt * 14.0) : 1.0; o.xyz = lerp(o.xyz, float3(abs(slip) < 0.03 ? 0.0 : slip, charge, speed), k); o.w = frac((o.w + (kAlive ? dt : 0.0)) / 512.0) * 512.0; return o;
  }
  if (i == 4) { // how bright the picture is on the whole, and what the flash leaves in the camera's exposure
    float g = 0.0; for (int k = 0; k < 9; k++) g += dot(tex2Dlod(sScene, float4(0.2 + 0.3 * (k % 3), 0.2 + 0.3 * (k / 3), 0, 5.0)).rgb, 0.333) / 9.0;
    return float4(a.x > 0.0 || b.y > 0.03 ? (o.x > 0.0 ? lerp(o.x, g, 1.0 - exp(-dt * 2.0)) : g) : 0.0, 0, 0, 0);
  }
  if (!kAlive || (a.x <= 0.0 && b.y < 0.01)) return o;
  float4 mine = tex2Dfetch(sBefore, int2(2, 0));
  if (i == 3) { // the road. On a crest the one from before still counts, and on a dashboard the usual one
    float4 road = Road(mine.w > 0.5 ? JUMP_NEAR : JUMP_INSIDE); if (road.w == 0.0) road = mine.w > 0.5 ? (o.w > 0.1 ? o : float4(0, cos(JUMP_PITCH), -sin(JUMP_PITCH), JUMP_HEIGHT)) : float4(0, 1, 0, 1.0);
    road = lerp(o, road, o.w > 0.1 && abs(o.w - road.w) < 0.4 ? 1.0 - exp(-dt * 12.0) : 1.0); return float4(normalize(road.xyz), road.w);
  }
  if (i == 2) { // Which camera, and where is the car? Behind the car if something stands on the road a few metres ahead, with nothing nearer than that, and the camera as high as the game puts it there
    float4 r = Road(JUMP_NEAR); if (r.w == 0.0) r = mine.w > 0.5 ? tex2Dfetch(sBefore, int2(3, 0)) : float4(0, cos(JUMP_PITCH), -sin(JUMP_PITCH), JUMP_HEIGHT);
    float close = 0.0; for (int k = 0; k < 24; k++) close += Metres(float2(0.2 + 0.6 * ((k % 8) + 0.5) / 8.0, 0.66 + 0.1 * (k / 8)), JUMP_NEAR) < 2.8 ? 1.0 : 0.0;
    float4 sum = 0.0; for (int y = 0; y < 14; y++) for (int x = 0; x < 28; x++) { float2 at = float2(0.22 + 0.56 * (x + 0.5) / 28.0, 0.42 + 0.5 * (y + 0.5) / 14.0); float3 q = Ray(at) * Metres(at, JUMP_NEAR); float up = dot(q, r.xyz) + r.w; if (up > 0.35 && up < 1.75 && q.z > 2.4 && q.z < 9.0 && abs(q.x) < 3.2) sum += float4(q, 1.0); }
    float chase = close < 6.0 && r.w > 1.0 && r.w < 2.25 && sum.w > 39.0 ? 1.0 : 0.0; float3 ahead = normalize(float3(0, 0, 1) - r.xyz * r.z);
    if (chase < 0.5) { r = tex2Dfetch(sBefore, int2(3, 0)); if (r.w < 0.1) r = float4(0, 1, 0, 1.0); ahead = normalize(float3(0, 0, 1) - r.xyz * r.z); }
    float3 where = chase > 0.5 ? sum.xyz / max(sum.w, 1.0) + ahead * 1.75 : ahead * -0.2; where -= r.xyz * (dot(where, r.xyz) + r.w);
    return float4(lerp(o.xyz, where, chase == o.w && a.w > 0.5 ? 1.0 - exp(-dt * 30.0) : 1.0), chase);
  }
  return o;
}
float4 PS_Keep(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return tex2Dfetch(sState, int2(p.xy)); }

// A picture-sized triangle, or none while nothing happens: then the effect costs nothing.
void VS_Busy(in uint id : SV_VertexID, out float4 pos : SV_Position, out float2 uv : TEXCOORD) {
  PostProcessVS(id, pos, uv); float4 a = Cell(0); if (a.w < 0.5 || (a.x <= 0.0 && Cell(1).y < 0.02)) pos = float4(0, 0, 0, 1);
}
float4 PS_Noise(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { int2 q = int2(p.xy), r = int2((q.x + 37) & 255, (q.y + 239) & 255); return float4(Rnd(uint(q.x + q.y * 256)), Rnd(uint(r.x + r.y * 256)), 0, 1); }
float3 Open(float3 c) { c = min(c, 0.9999); c = pow(max(c, 0.0), 2.2); return c / (1.02 - c); } // from the finished picture back to light, so that added light rolls off like in a camera
float3 Close(float3 c) { return pow(saturate(1.02 * c / (1.0 + c)), 1.0 / 2.2); }
float4 PS_Scene(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(min(Open(tex2D(ReShade::BackBuffer, uv).rgb), 4.0), 1); }

// ---- the car as a few rounded boxes: enough for its shadow in the flash ----
float Box(float3 p, float3 h, float r) { float3 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float CarShape(float3 p) {
  float d = Box(p - float3(0, 0.50, 0), float3(0.94, 0.27, 2.10), 0.10); d = min(d, Box(p - float3(0, 0.92, -0.35), float3(0.66, 0.24, 1.30), 0.12)); d = min(d, Box(p - float3(0, 1.28, -1.45), float3(0.12, 0.30, 0.12), 0.05));
  float3 w = float3(abs(p.x) - 0.79, p.y - 0.30, abs(p.z) - 1.204); return min(d, Box(w, float3(0.12, 0.30, 0.30), 0.10));
}
float Shadow(float3 from, float3 to, int steps) { // soft: how close does the ray pass the car?
  float3 d = to - from; float len = length(d), t = 0.06, open = 1.0; d /= len;
  [loop] for (int i = 0; i < steps; i++) { float c = CarShape(from + d * t); open = min(open, 0.5 + 0.5 * c / (0.055 * t + 0.02)); if (open <= 0.0 || t > len) break; t += clamp(abs(c), 0.09, 0.9); }
  open = saturate(open); return open * open * (3.0 - 2.0 * open);
}

// ---- fire on the two wheel tracks ----
// l across, h above the road, s metres behind the wheel. The pattern lies still on the road, so it rushes past at the car's speed. A camera smears
// it over the time its shutter is open, and so does this: the faster the car, the longer the tongues.
float Flame(float l, float h, float s, Pose o, out float heat) {
  heat = 0.0; if (s < -0.05 || s > o.dist) return 0.0; float place = o.dist - s, start = smoothstep(-0.05, 1.1, s);
  float smear = 0.22 + o.speed * 0.0105, tall = Noise(float3(place * 0.55, o.clock * 1.9, 7.0)), top = (0.16 + 0.62 * tall * tall + 0.16 * Noise(float3(place * 1.9, o.clock * 4.0, 3.0))) * lerp(0.45, 1.0, start) * (0.55 + 0.45 * Burning(o));
  float up = h / top, rise = o.clock * 5.5; float3 q = float3(l * 8.0, h * 5.0 - rise, place / smear); q.x += (Noise(q * float3(0.5, 0.6, 0.7) + 3.0) - 0.5) * 3.0 * saturate(up); // curls that grow towards the tips
  float n = Noise(q) * 0.44 + Noise(q * float3(2.2, 1.9, 1.7) + 5.2) * 0.30 + Noise(q * float3(4.6, 3.7, 2.6) + 9.7) * 0.17 + Noise(q * float3(9.0, 7.0, 3.4) + 1.3) * 0.09;
  float lean = (Noise(float3(place * 0.8, o.clock * 2.7, 1.0)) - 0.5) * 0.26 * min(up, 1.2), w = (0.085 + 0.05 * start) * (1.15 - 0.70 * saturate(up)), x = abs(l - lean) / w;
  float d = 0.92 - x * x * 0.55 - up * 0.90 + (n - 0.5) * (3.0 + 1.4 * saturate(up)); heat = saturate(d * 0.80); return saturate(d * 1.9) * smoothstep(0.0, 0.04, h + 0.015);
}
float3 Glow(float heat) { float h2 = heat * heat; return float3(1.0, 0.085 + 0.27 * h2, 0.004 + 0.055 * h2 * h2) * (0.10 + 5.2 * h2 * heat); } // sooty red at the edge, yellow inside

float4 PS_Volume(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target {
  Pose o = Load(); float3 ray = Ray(uv), light = 0.0; float far = Depth(uv), jitter = frac(52.9829189 * frac(dot(p.xy, float2(0.06711056, 0.00583715))) + frac(o.clock * 60.0) * 0.618), dim = 1.0;
  float flash = Flash(o), len = length(ray);
  // Dust and mist in the air catch the flash. The car cuts dark shafts into it.
  if (flash > 0.0004) { float3 src = ToView(o, SOURCE); float z0 = 1.2, z1 = min(far, 17.0), dz = (z1 - z0) / 18.0; float3 sum = 0.0;
    if (dz > 0.0) [loop] for (int i = 0; i < 18; i++) { float3 q = ray * (z0 + (i + jitter) * dz), l = src - q; float r2 = dot(l, l), up = dot(q, o.up) + o.height; float open = o.chase > 0.5 ? Shadow(ToCar(o, q), SOURCE, 7) : 1.0; float a = exp(-r2 * 0.16); sum += lerp(BLUE, ICE, a) * open * exp(-max(up, 0.0) * 0.5 - sqrt(r2) * 0.42) * (0.6 + 0.8 * Noise(q * 1.7 + o.go * o.clock * 9.0)) / (r2 + 0.10); }
    light += sum * dz * len * flash * 3.4; }
  float burn = Burning(o);
  if (burn > 0.0 && o.chase > 0.5) { float3 wheel = ToView(o, float3(0, 0, AXLE)); float rl = dot(ray, o.side), rh = dot(ray, o.up), rs = -dot(ray, o.go), wl = dot(wheel, o.side), ws = -dot(wheel, o.go);
    // The wheels sit across the car, not across the way it goes, so in a slide one track starts later than the other.
    [loop] for (int k = -1; k <= 1; k += 2) { float3 hub = o.right * (k * TRACK); float cl = wl + dot(hub, o.side), cs = ws - dot(hub, o.go);
      float3 inv = 1.0 / (abs(float3(rl, rh, rs)) < 1e-5 ? 1e-5 : float3(rl, rh, rs)), t0 = (float3(cl - 0.42, -o.height, cs - 0.05) - 0.0) * inv, t1 = float3(cl + 0.42, 0.95 - o.height, cs + min(o.dist, 16.0)) * inv, lo = min(t0, t1), hi = max(t0, t1);
      float z0 = max(max(lo.x, lo.y), max(lo.z, 0.25)), z1 = min(min(hi.x, hi.y), min(hi.z, far + 0.03)); if (z1 <= z0) continue;
      float dz = (z1 - z0) / 44.0; [loop] for (int i = 0; i < 44; i++) { float z = z0 + (i + jitter) * dz, heat; float d = Flame(rl * z - cl, rh * z + o.height, rs * z - cs, o, heat) * burn; float a = (1.0 - exp(-d * dz * len * 9.0)) * smoothstep(0.35, 1.3, z); light += Glow(heat) * a * dim * 4.2; dim *= 1.0 - a * 0.72; } } }
  return float4(light, dim);
}

// ---- lightning ----
#define ARCS 40
#define BITS 40
float2 Bow(float a) { float s, c; sincos(a, s, c); return float2(sign(c) * pow(abs(c), 0.55), pow(abs(s), 0.55)); }
float Roof(float z) { return z < -1.0 ? lerp(0.95, 1.30, saturate((z + 2.2) / 0.7)) : z < 0.4 ? lerp(1.30, 1.16, saturate((z + 1.0) / 0.5)) : lerp(1.16, 0.62, saturate((z - 0.4) / 1.5)); }
float3 Skin(float a, float z) { float2 b = Bow(a); float w = 0.99 - 0.10 * smoothstep(1.2, 2.3, abs(z)); return float3(b.x * w, 0.28 + (Roof(z) - 0.24) * b.y, z); } // a point on the outside of the car
float3 Jag(uint seed, float u, float size) { // broken lines on four scales: big bends with small ones on them
  float3 v = 0.0; float n = 4.0; [loop] for (int k = 0; k < 5; k++) { float x = u * n; uint i = uint(x); v += (lerp(Rnd3(seed + i * 7u + uint(k) * 977u), Rnd3(seed + i * 7u + 7u + uint(k) * 977u), frac(x)) - 0.5) * size; n *= 2.2; size *= 0.48; }
  return v * sqrt(saturate(4.0 * u * (1.0 - u)));
}
float3 Path(int kind, uint seed, float u, float late, Pose o) {
  float3 a = Rnd3(seed), b = Rnd3(seed + 11u); float s = a.x < 0.5 ? -1.0 : 1.0;
  if (kind == 0) { float z = lerp(-2.1, 1.0, a.y), w = a.z * 3.14; return Skin(clamp(w + (b.x - 0.5) * 2.4 * u, 0.05, 3.09), z + (b.y - 0.55) * 1.8 * u) + Jag(seed, u, 0.19); } // crawls over the body
  if (kind == 1) { float3 top = float3(s * (0.45 + 0.35 * a.y), 1.25 - 0.3 * a.z, -1.75 - 0.25 * b.x), low = float3(s * (0.72 + 0.34 * b.y), 0.05 + 0.5 * step(0.55, b.z), -2.30); return lerp(top, low, u) + float3(0, 0, -0.16 * sin(u * 3.14)) + Jag(seed, u, 0.24); } // down the tail
  if (kind == 2) { float z = lerp(-2.0, 1.6, a.y); float3 from = float3(s * 0.97, 0.35 + 0.35 * a.z, z), to = float3(s * (1.35 + 1.5 * b.x), 0.0, z - 0.4 - 1.6 * b.y); return lerp(from, to, u) + float3(0, 0.22 * sin(u * 3.14), 0) + Jag(seed, u, 0.34); } // jumps to the road
  if (o.chase < 0.5) { float w = b.x * 3.9 - 0.4, r = 0.2 + (1.6 + 1.6 * b.y) * u; return SOURCE + float3(cos(w + (b.z - 0.5) * u) * r * 1.5, sin(w) * r * 0.8, -3.4 * u * u * a.y) + Jag(seed, u, 0.70); }
  float w = b.x * 3.6 - 0.22, r = 0.35 + 1.55 * sqrt(u) + 0.7 * b.y * u; float3 q = SOURCE + float3(cos(w + (b.z - 0.5) * u) * r, sin(w) * r * 0.85, -4.6 * u * u * (0.5 + 0.7 * a.y)); q.y = max(q.y, 0.02); return q + Jag(seed, u, 0.62); // streams back from the light in front, round the car
}
float3 ArcAt(int id, float u, Pose o, out float power, out uint seed) {
  int root = id - id % 4, twig = id % 4; float life = 0.055 + 0.075 * Rnd(uint(root) + 40u), c = o.clock / life + Rnd(uint(root) + 90u); seed = Mix(uint(root) * 131u + uint(c) * 7919u); float age = frac(c);
  float want = Sparking(o); power = Rnd(seed + 3u) < want * 0.80 ? (1.0 - age * 0.75) * (Rnd(seed + uint(age * 5.0) * 17u) < 0.22 ? 0.35 : 1.0) : 0.0;
  float pick = Rnd(seed + 5u); int kind = o.t >= 0.0 && o.t < 0.8 ? (pick < 0.30 ? 3 : pick < 0.52 ? 0 : pick < 0.72 ? 1 : 2) : (pick < 0.45 ? 0 : pick < 0.72 ? 1 : 2); if (o.chase < 0.5) kind = 3;
  power *= 0.22 + 1.5 * pow(Rnd(seed + 6u), 2.5); if (twig == 0) return ToView(o, Path(kind, seed, u, age, o) - float3(0, 0, age * life * o.speed * 0.12));
  float v = 0.12 + 0.68 * Rnd(seed + uint(twig) * 23u), w = 0.34 + 0.4 * Rnd(seed + uint(twig) * 29u); float3 from = Path(kind, seed, v, age, o), on = Path(kind, seed, min(v + 0.10, 1.0), age, o), way = normalize(on - from + 1e-4) + (Rnd3(seed + uint(twig) * 31u) - 0.5) * 1.9;
  power *= Rnd(seed + uint(twig) * 41u) < 0.35 ? 0.0 : 0.50 * (1.0 - u * 0.9); return ToView(o, from + way * w * u + Jag(seed + uint(twig) * 37u, u * 0.5, 0.26) - float3(0, 0, age * life * o.speed * 0.12));
}
struct Line { float4 pos : SV_Position; nointerpolation float4 ends : TEXCOORD0; nointerpolation float4 how : TEXCOORD1; nointerpolation float3 tint : TEXCOORD2; };
Line Span(uint corner, float3 a, float3 b, float width, float reach, float power, float3 tint) { // a flat strip on the screen round the line from a to b
  Line o; o.pos = float4(0, 0, 0, 1); o.ends = 0; o.how = 0; o.tint = tint; if (power <= 0.0 || min(a.z, b.z) < 0.25) return o;
  float2 p = Pixel(a), q = Pixel(b), d = q - p; float len = length(d); if (len > 3000.0) return o; d = len > 0.01 ? d / len : float2(1, 0); float2 n = float2(-d.y, d.x);
  float per = BUFFER_HEIGHT * 0.5 / (JUMP_TAN * 0.5 * (a.z + b.z)), w = width * per, thick = max(w, 0.62), r = thick * reach + 1.0; power *= w / thick;
  float2 at = (corner == 0u || corner == 3u || corner == 5u ? p - d * r : q + d * r) + n * (corner == 0u || corner == 1u || corner == 3u ? -r : r); o.pos = float4(at * BUFFER_PIXEL_SIZE * float2(2, -2) + float2(-1, 1), 0.5, 1.0);
  o.ends = float4(p, q); o.how = float4(thick, power, a.z, b.z); return o;
}
Line VS_Arc(uint id : SV_VertexID) {
  [branch] if (Cell(0).w < 0.5 || (Cell(0).x <= 0.0 && Cell(1).y < 0.05)) return Span(0u, 0, 0, 0, 0, 0, 0);
  Pose o = Load(); int arc = int(id / 6u) / BITS, bit = int(id / 6u) % BITS; float pa, pb; uint s;
  float3 a = ArcAt(arc, float(bit) / BITS, o, pa, s), b = ArcAt(arc, float(bit + 1) / BITS, o, pb, s); if (Sparking(o) < 0.004) pa = 0.0;
  return Span(id % 6u, a, b, arc % 4 == 0 ? 0.0022 + 0.0014 * pa : 0.0013, 12.0, pa * (0.55 + 0.9 * Rnd(s + uint(bit / 3) * 61u)), lerp(BLUE, float3(0.42, 0.40, 1.0), Rnd(s + 8u)));
}
float4 PS_Shine(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { Pose o = Load(); float power; uint seed; float3 at = ArcAt(int(p.x) * 4, 0.35 + 0.1 * int(p.x), o, power, seed); return float4(at, power); } // five of the arcs also light up what is near them
float Across(Line i, out float along) { float2 e = i.ends.zw - i.ends.xy, d = i.pos.xy - i.ends.xy; along = saturate(dot(d, e) / max(dot(e, e), 1e-4)); return length(d - e * along); }
float4 PS_Arc(Line i) : SV_Target {
  float u, x = Across(i, u) / i.how.x, z = lerp(i.how.z, i.how.w, u), open = smoothstep(-0.10, 0.02, Depth(i.pos.xy * BUFFER_PIXEL_SIZE) - z);
  float core = exp(-x * x * 1.7), halo = 0.030 / (1.0 + x * x * 0.22) * saturate(1.0 - x / 12.0); return float4((lerp(i.tint, 1.0, 0.45) * core * 30.0 + i.tint * halo * 30.0) * i.how.y * open, 1);
}

// ---- sparks: thrown out hot, blown back by the air, falling, bouncing once, cooling from white over orange to red ----
Line VS_Spark(uint id : SV_VertexID) {
  [branch] if (Cell(0).w < 0.5 || (Cell(0).x <= 0.0 && Cell(1).y < 0.05)) return Span(0u, 0, 0, 0, 0, 0, 0);
  Pose o = Load(); int n = int(id / 6u); float life = 0.28 + 0.62 * Rnd(uint(n) + 500u), c = o.clock / life + Rnd(uint(n) + 900u), age = frac(c) * life; uint seed = Mix(uint(n) * 53u + uint(c) * 6151u); float3 r = Rnd3(seed), v = Rnd3(seed + 1u) - 0.5, e = Rnd3(seed + 2u);
  float born = o.t - age, want = o.t < 0.0 ? o.charge * o.charge * 0.05 : born < 0.0 ? 0.05 : born < 0.22 ? 1.0 : 0.16 * Burning(o); Line none = Span(0u, 0, 0, 0, 0, 0, 0); if (e.x > want) return none;
  float s = r.x < 0.5 ? -1.0 : 1.0; bool wheel = e.y < 0.62; float3 from = wheel ? float3(s * (TRACK + (r.y - 0.5) * 0.24), 0.03, AXLE - 0.15) : float3((r.x * 2.0 - 1.0) * 0.95, 0.15 + 0.7 * r.y, -2.1 + 4.2 * r.z);
  if (o.chase < 0.5) from = SOURCE + float3(v.x * 2.6, v.y, 0); float3 kick = wheel ? float3(s * 0.4 + v.x * 4.0, 0.8 + 4.6 * e.z * e.z, -3.0 - 13.0 * r.z) : float3(sign(from.x) * (0.5 + 3.5 * e.z) + v.x * 3.0, 0.6 + 4.2 * r.z * e.z, v.z * 4.0);
  float shut = 0.017; float3 at[2]; for (int k = 0; k < 2; k++) { float t = max(age - (k == 0 ? shut : 0.0), 0.0), drag = 5.5, slow = (1.0 - exp(-drag * t)) / drag; float3 q = kick * slow; float y = from.y + q.y - 4.9 * t * t; if (y < 0.0) y = abs(y) * 0.28 * exp(-t * 2.0); at[k] = ToView(o, float3(from.x + q.x, y, from.z + q.z)) - o.go * o.speed * (t - slow) * 0.9; }
  float cool = saturate(age / life), hot = (1.0 - cool) * (1.0 - cool); return Span(id % 6u, at[0], at[1], 0.0013 * (0.5 + 1.2 * e.z * e.z), 3.0, smoothstep(0.0, 0.05, age) * (0.08 + 2.2 * hot) * (0.12 + 2.4 * pow(Rnd(seed + 9u), 4.0)), float3(1.0, 0.13 + 0.55 * hot, 0.015 + 0.34 * hot * hot));
}
float4 PS_Spark(Line i) : SV_Target { float u, x = Across(i, u) / i.how.x, z = lerp(i.how.z, i.how.w, u); return float4(i.tint * exp(-x * x * 1.5) * 16.0 * i.how.y * smoothstep(-0.06, 0.01, Depth(i.pos.xy * BUFFER_PIXEL_SIZE) - z) * (0.35 + 0.65 * u), 1); }

// ---- glare in the lens: the bright parts, spread wide and thin, as every camera does ----
float3 Down(sampler2D s, float2 uv, float2 px) { float3 c = tex2Dlod(s, float4(uv, 0, 0)).rgb * 0.25; c += (tex2Dlod(s, float4(uv + px * float2(1, 1), 0, 0)).rgb + tex2Dlod(s, float4(uv + px * float2(-1, 1), 0, 0)).rgb + tex2Dlod(s, float4(uv + px * float2(1, -1), 0, 0)).rgb + tex2Dlod(s, float4(uv - px, 0, 0)).rgb) * 0.125; c += (tex2Dlod(s, float4(uv + px * float2(2, 0), 0, 0)).rgb + tex2Dlod(s, float4(uv - px * float2(2, 0), 0, 0)).rgb + tex2Dlod(s, float4(uv + px * float2(0, 2), 0, 0)).rgb + tex2Dlod(s, float4(uv - px * float2(0, 2), 0, 0)).rgb) * 0.0625; return c; }
float3 Tent(sampler2D s, float2 uv, float2 px) { float3 c = tex2Dlod(s, float4(uv, 0, 0)).rgb * 4.0; c += (tex2Dlod(s, float4(uv + px * float2(1, 0), 0, 0)).rgb + tex2Dlod(s, float4(uv - px * float2(1, 0), 0, 0)).rgb + tex2Dlod(s, float4(uv + px * float2(0, 1), 0, 0)).rgb + tex2Dlod(s, float4(uv - px * float2(0, 1), 0, 0)).rgb) * 2.0; c += tex2Dlod(s, float4(uv + px, 0, 0)).rgb + tex2Dlod(s, float4(uv - px, 0, 0)).rgb + tex2Dlod(s, float4(uv + px * float2(1, -1), 0, 0)).rgb + tex2Dlod(s, float4(uv + px * float2(-1, 1), 0, 0)).rgb; return c / 16.0; }
float4 PS_B1(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(min(Down(sLight, uv, BUFFER_PIXEL_SIZE), 60.0) + tex2D(sVolume, uv).rgb, 1); }
float4 PS_B2(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(Down(sB1, uv, BUFFER_PIXEL_SIZE * 2), 1); }
float4 PS_B3(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(Down(sB2, uv, BUFFER_PIXEL_SIZE * 4), 1); }
float4 PS_B4(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(Down(sB3, uv, BUFFER_PIXEL_SIZE * 8), 1); }
float4 PS_B5(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(Down(sB4, uv, BUFFER_PIXEL_SIZE * 16), 1); }
float4 PS_B6(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(Down(sB5, uv, BUFFER_PIXEL_SIZE * 32), 1); }
float4 PS_U5(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(tex2D(sB5, uv).rgb + Tent(sB6, uv, BUFFER_PIXEL_SIZE * 64) * 0.9, 1); }
float4 PS_U4(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(tex2D(sB4, uv).rgb + Tent(sU5, uv, BUFFER_PIXEL_SIZE * 32) * 0.8, 1); }
float4 PS_U3(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(tex2D(sB3, uv).rgb + Tent(sU4, uv, BUFFER_PIXEL_SIZE * 16) * 0.8, 1); }
float4 PS_U2(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(tex2D(sB2, uv).rgb + Tent(sU3, uv, BUFFER_PIXEL_SIZE * 8) * 0.8, 1); }
float4 PS_U1(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { return float4(tex2D(sB1, uv).rgb + Tent(sU2, uv, BUFFER_PIXEL_SIZE * 4) * 0.8, 1); }

// ---- last step: light the scene and put everything together ----
float3 Facing(float2 uv, float3 p) { // which way does the surface look? Of two neighbours the closer one, so that edges stay clean
  float2 e = BUFFER_PIXEL_SIZE; float3 a = View(uv + float2(e.x, 0)) - p, b = p - View(uv - float2(e.x, 0)), c = View(uv + float2(0, e.y)) - p, d = p - View(uv - float2(0, e.y)); float3 n = cross(abs(c.z) < abs(d.z) ? c : d, abs(a.z) < abs(b.z) ? a : b); n = normalize(n + 1e-9); return dot(n, p) > 0.0 ? -n : n;
}
float4 PS_Final(float4 pos : SV_Position, float2 uv : TEXCOORD) : SV_Target {
  Pose o = Load(); float flash = Flash(o), burn = Burning(o), blind = o.t < 0.0 ? 1.0 : 1.0 - 0.38 * smoothstep(0.0, 0.05, o.t) * exp(-o.t / 0.45); float2 bend = 0.0;
  // Hot air over the flames, and the pressure wave of the jump: both only shift the picture behind them a little.
  float hot = saturate(tex2Dlod(sB4, float4(uv + float2(0, 0.03), 0, 0)).r * 0.8) * burn; bend += (float2(Noise(float3(uv * float2(90, 60) + float2(0, o.clock * 9.0), o.clock * 3.0)), Noise(float3(uv * float2(80, 70) + float2(7, o.clock * 11.0), o.clock * 3.0 + 9.0))) - 0.5) * 0.0035 * hot;
  if (o.t >= 0.0 && o.t < 0.42) { float3 src = ToView(o, SOURCE); src.z = max(src.z, 1.5); float2 d = uv * BUFFER_SCREEN_SIZE - Pixel(src); float r = length(d), ring = (0.4 + 46.0 * o.t) / src.z / JUMP_TAN * BUFFER_HEIGHT * 0.5, wide = ring * 0.10 + 6.0, w = (r - ring) / wide, beyond = smoothstep(src.z - 2.5, src.z + 1.0, Depth(uv)); bend += beyond * d / max(r, 1.0) * BUFFER_PIXEL_SIZE * -w * exp(-w * w) * BUFFER_HEIGHT * 0.010 * (1.0 - o.t / 0.42); }
  uv += bend; float3 base = Open(tex2Dlod(ReShade::BackBuffer, float4(uv, 0, 0)).rgb), p = View(uv), add = 0.0;
  if (p.z < 160.0) { float3 n = Facing(uv, p), eye = -normalize(p), c = ToCar(o, p); float around = 0.0, all = Cell(4).x + 0.003; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) around += dot(tex2Dlod(sScene, float4(uv + float2(x, y) * BUFFER_PIXEL_SIZE * 34.0, 0, 3.5)).rgb, 0.333) * (2 - abs(x)) * (2 - abs(y)) / 16.0;
    float level = clamp(around, 0.35 * all, 2.2 * all); float3 paint = clamp(base / level, 0.0, 2.4) * 0.17; // the colour of the surface: brighter or darker than its surroundings
    // Beside the headlights a night road is black in the picture, and black stays black in any light. There we take the usual grey of tarmac, with a grain that rushes by. Not by day (the whole picture is 0.02 bright at night and 0.28 by day): there black is only the shadow under the car.
    float dark = (1.0 - smoothstep(0.0015, 0.02, dot(base, 0.333))) * (1.0 - smoothstep(0.05, 0.16, all)), road = (1.0 - smoothstep(0.06, 0.22, abs(c.y))) * saturate(dot(n, o.up) * 5.0 - 4.0); float3 on = p - o.at; float x = dot(on, o.side) * 38.0, s = dot(on, o.go) + o.dist, grain = 0.55 + 0.6 * Noise(float3(x, s * 2.2, 1.5)) + 0.3 * Noise(float3(x * 2.7, s * 5.0, 7.5)); paint = max(paint, dark * lerp(0.020, 0.095 * grain, road));
    float graze = pow(1.0 - saturate(dot(n, eye)), 4.0);
    if (flash > 0.0004) { float3 l = ToView(o, SOURCE) - p; float r2 = dot(l, l); l /= sqrt(r2); float open = o.chase > 0.5 ? Shadow(c + float3(dot(n, o.right), dot(n, o.up), dot(n, o.fwd)) * 0.05, SOURCE, 16) : 1.0; float face = saturate(dot(n, l)), shine = pow(saturate(dot(n, normalize(l + eye))), 50.0) * (0.25 + 2.5 * graze); add += lerp(BLUE, ICE, saturate(flash * 1.5)) * flash * open * 300.0 / (r2 + 1.5) * (paint * face + shine * 0.10); }
    [loop] for (int i = 0; i < 5; i++) { float4 arc = tex2Dfetch(sShine, int2(i, 0)); float power = arc.w; float3 l = arc.xyz - p; if (power <= 0.0) continue; float r2 = dot(l, l); l /= sqrt(r2); add += BLUE * power * 1.7 / (r2 + 0.04) * (paint * saturate(dot(n, l) * 0.8 + 0.2) + pow(saturate(dot(n, normalize(l + eye))), 60.0) * 0.12); }
    if (burn > 0.0 && o.chase > 0.5) { float3 q = p - ToView(o, float3(0, 0, AXLE)); float2 at = float2(dot(q, o.side), -dot(q, o.go)); float h = dot(q, o.up); for (int k = -1; k <= 1; k += 2) { float3 hub = o.right * (k * TRACK); float x = at.x - dot(hub, o.side), s = at.y + dot(hub, o.go), near = clamp(s, 0.15, max(min(o.dist, 14.0), 0.15)); float flick = 0.55 + 0.9 * Noise(float3((o.dist - near) * 0.5, o.clock * 7.0, 4.0 + k)); float3 l = o.side * -x + o.up * (0.20 - h) + o.go * (s - near); float r2 = dot(l, l); l /= sqrt(r2 + 1e-4); add += float3(1.0, 0.36, 0.08) * burn * flick * 1.9 / (sqrt(r2) * 0.8 + r2 * 0.9 + 0.05) * (paint * saturate(dot(n, l) * 0.85 + 0.15) + pow(saturate(dot(n, normalize(l + eye))), 24.0) * 0.05 * (0.3 + 3.0 * graze)); } } }
  float4 v = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) v += tex2Dlod(sVolume, float4(uv + float2(x, y) * BUFFER_PIXEL_SIZE * 2.0, 0, 0)) * (2 - abs(x)) * (2 - abs(y)) / 16.0; float give = Strength * (1.0 + 1.1 * smoothstep(0.08, 0.6, Cell(4).x)); float3 glare = tex2Dlod(sU1, float4(uv, 0, 0)).rgb, c = (base * blind + add * give) * v.a + (v.rgb + tex2Dlod(sLight, float4(uv, 0, 0)).rgb + glare * 0.045) * give;
  return float4(Close(c) + (Rnd(uint(pos.x) * 1973u + uint(pos.y) * 9277u + uint(o.clock * 997.0) * 26699u) - 0.5) / 512.0, 1);
}

void VS_Depth(in uint id : SV_VertexID, out float4 pos : SV_Position, out float2 uv : TEXCOORD) { PostProcessVS(id, pos, uv); if (!kDepth) pos = float4(0, 0, 0, 1); }
float4 PS_Depth(float4 p : SV_Position, float2 uv : TEXCOORD) : SV_Target { uint d = uint(saturate(tex2Dfetch(sDepth, int2(p.xy)).x) * 16777215.0); return float4(float(d >> 16) / 255.0, float((d >> 8) & 255) / 255.0, float(d & 255) / 255.0, 1); }

technique TimeJump < ui_label = "DeLorean: jump at 88 mph"; ui_tooltip = "Needs kit/delorean/fx/jump.js, which starts with the game's icon. Costs nothing until the DeLorean nears 88 mph."; > {
  pass State { VertexShader = PostProcessVS; PixelShader = PS_State; RenderTarget = tState; }
  pass Keep { VertexShader = PostProcessVS; PixelShader = PS_Keep; RenderTarget = tBefore; }
  pass Noise { VertexShader = VS_Busy; PixelShader = PS_Noise; RenderTarget = tNoise; }
  pass Scene { VertexShader = VS_Busy; PixelShader = PS_Scene; RenderTarget = tScene; }
  pass Shine { VertexShader = VS_Busy; PixelShader = PS_Shine; RenderTarget = tShine; }
  pass Volume { VertexShader = VS_Busy; PixelShader = PS_Volume; RenderTarget = tVolume; }
  pass Arcs { VertexShader = VS_Arc; PixelShader = PS_Arc; RenderTarget = tLight; ClearRenderTargets = true; PrimitiveTopology = TRIANGLELIST; VertexCount = 9600; BlendEnable = true; BlendOp = MAX; SrcBlend = ONE; DestBlend = ONE; }
  pass Sparks { VertexShader = VS_Spark; PixelShader = PS_Spark; RenderTarget = tLight; PrimitiveTopology = TRIANGLELIST; VertexCount = 19200; BlendEnable = true; SrcBlend = ONE; DestBlend = ONE; }
  pass B1 { VertexShader = VS_Busy; PixelShader = PS_B1; RenderTarget = tB1; }
  pass B2 { VertexShader = VS_Busy; PixelShader = PS_B2; RenderTarget = tB2; }
  pass B3 { VertexShader = VS_Busy; PixelShader = PS_B3; RenderTarget = tB3; }
  pass B4 { VertexShader = VS_Busy; PixelShader = PS_B4; RenderTarget = tB4; }
  pass B5 { VertexShader = VS_Busy; PixelShader = PS_B5; RenderTarget = tB5; }
  pass B6 { VertexShader = VS_Busy; PixelShader = PS_B6; RenderTarget = tB6; }
  pass U5 { VertexShader = VS_Busy; PixelShader = PS_U5; RenderTarget = tU5; }
  pass U4 { VertexShader = VS_Busy; PixelShader = PS_U4; RenderTarget = tU4; }
  pass U3 { VertexShader = VS_Busy; PixelShader = PS_U3; RenderTarget = tU3; }
  pass U2 { VertexShader = VS_Busy; PixelShader = PS_U2; RenderTarget = tU2; }
  pass U1 { VertexShader = VS_Busy; PixelShader = PS_U1; RenderTarget = tU1; }
  pass Final { VertexShader = VS_Busy; PixelShader = PS_Final; }
  pass Depth { VertexShader = VS_Depth; PixelShader = PS_Depth; }
}
