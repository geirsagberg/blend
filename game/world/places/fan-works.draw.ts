import * as THREE from "three";
import { AIR } from "../../look/air";
import { view } from "../../look/drift";
import { paint, shared, texture } from "../../look/paint";
import { load } from "../models";
import { WATER } from "../level";
import type { Drawing } from "./draw";
import { BASIN, sandAt } from "./harbor";
import { FACE, HEADLAND, LAMPS, SEA, bearing, headland, shaft } from "./fan-works";

/** Noise in a box that repeats, in two channels. Reading it is much faster than working it out for every step through the mist. */
function clouds() {
  const size = 64;
  const data = new Uint8Array(size ** 3 * 2);
  let seed = 7;
  const next = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296;
  const sum = new Float32Array(size ** 3 * 2);
  for (const [cells, share] of [[8, 0.56], [16, 0.29], [32, 0.15]]) {
    const wild = Float32Array.from({ length: cells ** 3 * 2 }, next);
    const ease = Array.from({ length: size }, (_, i) => {
      const t = (i * cells) / size;
      const f = t % 1;
      return [Math.floor(t), (Math.floor(t) + 1) % cells, f * f * f * (f * (f * 6 - 15) + 10)];
    });
    for (let z = 0, at = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 2; c++, at++) {
      const [[x0, x1, fx], [y0, y1, fy], [z0, z1, fz]] = [ease[x], ease[y], ease[z]];
      const row = (yy: number, zz: number) => {
        const line = (zz * cells + yy) * cells;
        return wild[(line + x0) * 2 + c] * (1 - fx) + wild[(line + x1) * 2 + c] * fx;
      };
      sum[at] += share * ((row(y0, z0) * (1 - fy) + row(y1, z0) * fy) * (1 - fz) + (row(y0, z1) * (1 - fy) + row(y1, z1) * fy) * fz);
    }
  }
  sum.forEach((v, i) => (data[i] = 255 * Math.min(1, Math.max(0, (v - 0.5) * 1.7 + 0.5))));
  const made = new THREE.Data3DTexture(data, size, size, size);
  made.format = THREE.RGFormat;
  made.minFilter = made.magFilter = THREE.LinearFilter;
  made.wrapS = made.wrapT = made.wrapR = THREE.RepeatWrapping;
  made.needsUpdate = true;
  return made;
}

/** What the mist, the sea and the steel share. All of it is measured from the shaft, and positive z points out of the duct. */
const CHAMBER = /* glsl */ `
precision highp sampler3D;
uniform vec3 shaft; uniform mat3 basis; uniform float angle; uniform sampler3D uClouds;
const vec3 gold = vec3(1., .43, -.15);
/** The yellow light sits in the mist behind the blades. */
const vec3 SOURCE = vec3(21.5, -7., -11.);
/** Noise with one bump in every meter. */
vec2 cloud(vec3 q) { return texture(uClouds, q / 8.).rg; }

/** How much light gets past the turning blades to a point in front of them. */
float beam(vec3 q) {
  vec2 at = mix(SOURCE.xy, q.xy, -SOURCE.z / (-SOURCE.z + max(0., q.z)));
  float r = length(at), blur = .3 + max(0., q.z) * .13;
  float t = clamp((r - 3.75) / 25.95, 0., 1.);
  float a = atan(at.y, at.x) - angle - .36 * (t - .5);
  float off = (fract(a * .95493 + .5) - .5) * 1.0472 * r;
  float edge = abs(off) - (1.4 + 3.2 * sin(2.51327 * pow(t, .9)));
  return smoothstep(-blur, blur, edge) * smoothstep(3., 5., r);
}
/** Yellow light that arrives at a point. */
float glowAt(vec3 q) {
  vec3 to = q - SOURCE;
  return (q.z > 0. ? beam(q) : 1.) / (1. + dot(to, to) / 150.);
}
`;

/** Height of the sea over its mean. Heavy swell rolls into the duct, and its crests sharpen as they go. */
const WAVES = /* glsl */ `
float ridge(float a) { return 1. - abs(sin(a)); }
float swell_(vec2 q, float t, bool fine) {
  vec2 warp = cloud(vec3(q * .07, t * .06)).rg - .5;
  vec2 w = q + warp * 9.;
  float inside = smoothstep(36., 20., q.y);
  float h = 1.05 * pow(ridge(w.y * .21 + w.x * .05 + t * .62), 1.7) + .75 * pow(ridge(w.y * .3 - w.x * .21 + t * .8 + 1.), 1.5) + .45 * pow(ridge(w.x * .42 + w.y * .33 + t * .9), 1.4);
  h += .5 * (cloud(vec3(q * .26 + vec2(0., t * .3), t * .2)).r - .5) * 2.;
  if (fine) h += .5 * (cloud(vec3(q * .8 + vec2(0., t * .8), t * .5)).g - .5) + .17 * (cloud(vec3(q * 2.6 + vec2(t * .7, t), t)).r - .5);
  return (h - .85) * mix(.95, 1.15, inside);
}
/** The mean level climbs a little where the swell is squeezed into the duct. */
float level_(float z) { return .6 + 2. * smoothstep(33., 12., z); }
`;

const vertexShader = /* glsl */ `
${CHAMBER}
uniform float uTime;
${WAVES}
out vec3 p, n, local;
#ifdef WATER
in float deep;
#endif
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  local = position;
  #ifdef WATER
    vec2 q = (basis * (world.xyz - shaft)).xz;
    world.y = mix(${(WATER - 0.3).toFixed(2)}, world.y + level_(q.y) + swell_(q, uTime, false), deep);
  #endif
  p = basis * (world.xyz - shaft);
  n = basis * mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
${AIR}
${CHAMBER}
${WAVES}
in vec3 p, n, local;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 data;
uniform float polish;
uniform vec3 tone, uLampAt[${LAMPS.length}], uAirLight;
uniform sampler2D paintMap, rustMap;

void main() {
  vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.);
  vec3 eye = basis * (cameraPosition - shaft), V = normalize(eye - p);
  float away = distance(eye, p);
  vec3 c = vec3(0.);
  float wet = 0.;
  // Dusk from the mouth, and what little light the walls throw back.
  float front = smoothstep(4., 33., p.z);
  vec3 dusk = mix(vec3(1.2, 1., .8) * dot(uAirLight, vec3(.33)), uAirLight, .35) * mix(.02, .26, front);
  vec3 warm = vec3(.032, .029, .031) * exp(-max(0., -p.z) * .012);

#ifdef WHITE
  c = vec3(2.1, 1.75, 1.05) * mix(1., .55, smoothstep(60., 160., -p.z));
#elif defined(LAMP)
  // A bright thread inside, and glass that glows amber around it.
  float core = pow(max(0., dot(N, V)), 2.5);
  c = mix(vec3(.9, .26, -.07), vec3(2.6, 1.0, -.16), core * core * core);
#elif defined(WATER)
  float h = swell_(p.xz, uTime, true);
  const float E = .16;
  N = normalize(vec3(h - swell_(p.xz + vec2(E, 0.), uTime, true), E, h - swell_(p.xz + vec2(0., E), uTime, true)));
  N = normalize(mix(N, vec3(0., 1., 0.), smoothstep(18., 120., away) * .82));
  float inside = smoothstep(36., 24., p.z);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  // Far away, glints and foam smaller than a pixel melt together.
  float blur = smoothstep(60., 150., away);
  float fresnel = .03 + .97 * pow(1. - max(0., dot(N, V)), 5.);
  vec2 lace = cloud(vec3(p.xz * .55 + vec2(0., uTime * .25), uTime * .22)), fine = cloud(vec3(p.xz * 2.3 + vec2(0., uTime * .4), uTime * .4)), crumb = cloud(vec3(p.xz * 6.5 + vec2(0., uTime * .5), uTime * .7));
  // Water: nearly black, green where a crest is thin.
  c = vec3(.005, .008, .011) + vec3(.009, .015, .016) * smoothstep(.1, 1.3, h);
  c += fresnel * mix(uAirLight * mix(.36, .9, blur), vec3(.075, .066, .055), inside);
  float glint = .36 * cloud(vec3(p.x * .7, p.z * 3.2 + uTime * .8, uTime * .5)).r + .34 * cloud(vec3(p.x * 2.6, p.z * 12. + uTime, uTime * .8)).g + .30 * cloud(vec3(p.x * 6., p.z * 27. + uTime, uTime)).r;
  // What the surface mirrors of the mist: gold where the ray finds it between the blades.
  if (R.z < -.02) {
    vec3 hit = p + R * ((-7. - p.z) / R.z);
    if (p.z < -7.) hit = p + R * 6.;
    float d = length((hit.xy - SOURCE.xy) * vec2(.8, .7));
    float past = p.z > 0. ? beam(p + R * (-p.z / R.z)) : 1.;
    float shown = exp(-d * d / mix(620., 170., inside)) * mix(1.9, smoothstep(-9., 6., p.x), inside) * past * step(length(hit.xy), 34.);
    c += mix(vec3(1., .37, -.12), gold, inside) * shown * mix(.05 + fresnel, .008 + 1.3 * fresnel, inside) * mix(10., 6., inside) * smoothstep(mix(.42, .45, inside) - .3 * blur, mix(.60, .64, inside) + .3 * blur, glint) * mix(1., smoothstep(9., 26., away), inside);
  }
  float lit = glowAt(p + vec3(0., 1., 0.));
  c += gold * lit * .16 * pow(max(0., dot(N, normalize(SOURCE - p))), 6.);
  // Foam lies on the crests, trails down their backs, and piles up along the walls.
  float shore = inside * smoothstep(5.5, .6, sqrt(max(0., 31.7 * 31.7 - p.y * p.y)) - abs(p.x));
  float rim = (1. - inside) * smoothstep(11., 2., p.z - 28. - 27. * smoothstep(33., 47., -p.x) + .33 * max(0., p.x - 46.)) * smoothstep(20., 30., abs(p.x) + 6.);
  float crest = smoothstep(mix(.0, -.1, inside), mix(.9, .75, inside), h) * .9 + .8 * max(shore, rim);
    float long_ = cloud(vec3(p.x * .24, p.z * .9 + uTime * .3, uTime * .15)).g;
  float torn = long_ * .34 + lace.r * .22 + fine.r * .24 + crumb.r * .20;
  float foam = smoothstep(.0, .22, crest * .62 + torn - .80);
  // Thin threads trail behind the crests.
  foam = max(foam, .45 * smoothstep(.045, .0, abs(long_ * .5 + lace.g * .5 - .5)) * smoothstep(.15, .7, crest) * smoothstep(.35, .6, crumb.g));
  c = mix(c, vec3(.52, .52, .50) * (.45 + .75 * fine.g) * (mix(vec3(dot(uAirLight, vec3(.33))), uAirLight, .5) * mix(1.9, .5, inside) + vec3(.34, .31, .26) * inside) + gold * lit * .45 * (.4 + fine.g), foam * .9 * (1. - .75 * blur));
  wet = (1. - inside) * .35 * (1. - foam);
#else
  float r = length(p.xy);
  vec3 lead = normalize(SOURCE - p);
  #ifdef CASING
    vec2 uv = vec2(atan(p.y, p.x) * 31.7, p.z);
  #else
    vec2 uv = abs(N.x) > .7 ? local.zy : abs(N.y) > .7 ? local.xz : local.xy;
  #endif
  float fleck = texture(paintMap, uv / 3.1).r * 4., rust = texture(rustMap, uv / 4.7).r * 4.;
  float broad = cloud(vec3(uv * .12, 3.)).r, patchy = cloud(vec3(uv * .5, 9.)).g;
  float close_ = smoothstep(24., 6., away), scuff = texture(paintMap, uv / .9 + .3).r * 4.;
  float wear = (.55 + .3 * fleck + .5 * (broad - .5)) * mix(1., .35 + .65 * scuff, close_);
  rust *= mix(1., .6 + .4 * texture(rustMap, uv / 1.3).r * 4., close_);
  vec3 base = tone;
  float gloss = polish;
  #ifdef PLATES
    // Big plates, each rolled and painted on its own, with a seam and rivets around it.
    vec2 size = vec2(8.3, 8.), cell = floor(uv / size + vec2(0., .06)), in_ = (fract(uv / size + vec2(0., .06)) - .5) * size;
    float own = hash(vec3(cell, 2.)), other = hash(vec3(cell, 7.));
    base = own < .36 ? vec3(.026, .023, .025) : own < .56 ? vec3(.042, .030, .036) : own < .82 ? vec3(.078, .069, .060) : vec3(.056, .048, .043);
    base *= .8 + .5 * other;
    vec2 off = size * .5 - abs(in_);
    float seam = min(off.x, off.y), keep = smoothstep(130., 40., away);
    base *= mix(1., mix(.28, 1., smoothstep(.03, .10, seam)), keep);
    base *= 1. + .5 * smoothstep(.34, .22, seam) * smoothstep(.1, .16, seam) * keep; // the lap catches light
    vec2 one = vec2((fract(in_.y / .8) - .5) * .8, off.x - .42), two = vec2((fract(in_.x / .83) - .5) * .83, off.y - .42);
    if (length(two) < length(one)) one = two;
    float studs = smoothstep(.085, .07, length(one)) * smoothstep(70., 25., away), under = smoothstep(.17, .08, length(one - vec2(0., .02))) * smoothstep(40., 15., away);
    base = mix(base * (1. - .5 * under), base * 1.3 + .008, studs);
    N = normalize(N + studs * 7. * (one.x * vec3(0., 0., 1.) + one.y * vec3(0., 1., 0.)));
    // Rust weeps from a few seams, and the rest of a plate stays calm.
    float drip = smoothstep(.60, .86, cloud(vec3(uv.x * .8, uv.y * .10, 5.)).r) * step(.45, other);
    base = mix(base, vec3(.060, .030, .016) * (.5 + .6 * rust), drip * .55);
  #endif
  #ifdef WALL
    // Rolled plates over each other, with a long seam at the height of a person and streaks that run down from it.
    vec2 lap = vec2(abs(fract(local.z / 5.6 + .5) - .5) * 5.6, abs(fract(local.y / 2.7 + .32) - .5) * 2.7);
    float joint = min(lap.x, lap.y), run = texture(paintMap, vec2(local.z * .9, local.y * .13)).r * 4., grain_ = texture(paintMap, vec2(local.z * .35, local.y * .05) + .4).r * 4.;
    base *= (.45 + .55 * run) * (.55 + .45 * grain_) * (.7 + .6 * broad);
    base *= mix(.25, 1., smoothstep(.008, .03, joint)) * (1. + .7 * smoothstep(.07, .03, joint) * smoothstep(.01, .03, joint));
    base = mix(base, vec3(.070, .036, .018) * (.4 + .7 * rust), .4 * smoothstep(.56, .80, cloud(vec3(local.z * 2.4, local.y * .22, 2.)).r));
  #endif
  // Rust gathers where paint has let go, and more of it low down.
  float low = smoothstep(-6., -27., p.y);
  float gone = smoothstep(.64, .8, patchy * .7 + broad * .3 + .12 * low);
  base = mix(base, vec3(.056, .034, .021) * (.4 + .6 * rust), gone * .55);
  // The ring at the mouth has rusted brown all over.
  base = mix(base, vec3(.085, .052, .034) * (.4 + .6 * rust), .6 * smoothstep(31., 35., p.z));
  // The tide and the spray keep the foot of everything black and wet.
  float damp = max(smoothstep(-19.5, -25.5, p.y + 3. * (broad - .5)), .45 * smoothstep(.55, .75, broad));
  base *= mix(1., .42, damp); gloss = mix(gloss, 1.6, damp);
  base *= wear;
  #ifdef CASING
    // Relief from the paint, just enough to break up the shine.
    N = normalize(N + (vec3(fleck, rust, fleck) - 1.) * .05);
  #endif
  float near_ = glowAt(p);
  #ifdef CASING
    near_ *= mix(.16, .75, smoothstep(-34., -8., p.z) * smoothstep(-14., 4., p.y));
  #endif
  #ifdef WALL
    near_ *= .3;
  #endif
  float facing = max(0., dot(N, lead)), wrap = max(0., dot(N, lead) * .6 + .4);
  c = base * (dusk * (1.3 + .9 * N.z) + warm * (5.5 + 4. * N.y));
  c += base * gold * near_ * (8. * facing + 3. * wrap) * mix(1., .55, smoothstep(-6., -16., p.y) * smoothstep(20., 0., abs(p.z + 4.)));
  c += base * uAirLight * .5 * front * max(0., N.z);
  // Shine: mist mirrored in wet steel, and the long gleam of dusk from the mouth.
  vec3 R = reflect(-V, N);
  float toMist = max(0., dot(R, lead));
  c += gold * near_ * gloss * (.05 * pow(toMist, 6.) + .16 * pow(toMist, 40.)) * (.4 + .8 * fleck);
  c += uAirLight * front * gloss * .06 * pow(max(0., R.z), 5.) * (.4 + .8 * fleck);
  // An edge with the light behind it burns.
  float rim = pow(1. - abs(dot(N, V)), 4.) * pow(max(0., dot(-V, normalize(SOURCE - eye))), 3.);
  #ifdef ROTOR
    c *= .2;
    #ifdef EDGE
      c += gold * (.05 + 1.1 * smoothstep(-.35, .5, dot(N, normalize(vec3(SOURCE.xy, -9.) - p)))) * .55 * (.35 + .65 * rust);
    #endif
    c += gold * rim * .30 * wear;
  #else
    c += gold * rim * .10 * smoothstep(30., 0., p.z) * near_ * 6.;
  #endif
  #ifdef CASING
    // Long lamps at the shoulder of the tunnel light the ribs around them.
    float turn_ = atan(p.y, p.x + max(0., -p.z - 52.) * .3) - 2.62; turn_ -= 6.28318 * step(3.14159, abs(turn_)) * sign(turn_);
    c += base * vec3(1., .92, .82) * (.9 * exp(-turn_ * turn_ * 1.6) + .08) * smoothstep(-2., -14., p.z) * (.45 + 1.1 * abs(N.z)) * 1.5;
  #endif
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 to = uLampAt[i] - p; float d2 = dot(to, to);
    if (d2 > 90.) continue;
    float fall = pow(1. - d2 / 90., 2.), at_ = max(0., dot(N, normalize(to)));
    c += vec3(1., .60, .24) * fall * smoothstep(.02, .12, d2) * (base * (6. * at_ + 1.) + gloss * .10 * pow(max(0., dot(R, normalize(to))), 24.) * fleck) / (.35 + d2);
  }
  #ifdef GRATE
    // Wet bars around dark holes. Light runs down them towards the eye.
    vec2 grid = abs(fract(local.xz * vec2(15., 15.)) - .5);
    float bars = smoothstep(.35, .43, max(grid.x, grid.y)), fade = smoothstep(.25, .8, max(fwidth(local.x), fwidth(local.z)) * 15.);
    bars = mix(bars, .22, fade);
    c *= mix(.06, .55, bars);
    vec3 up_ = normalize(vec3((fleck - 1.) * .10, 1., (rust - 1.) * .10));
    vec3 L = reflect(-V, up_), aim = normalize(vec3(mix(p.x, SOURCE.x, -.1), 1., -9.) - p);
    vec2 miss = vec2(atan(L.x, -L.z) - atan(aim.x, -aim.z), 0.);
    float streak = exp(-miss.x * miss.x * 110.) * smoothstep(-.1, .5, L.y + .3);
    c += gold * streak * bars * (.5 + 1.8 * fleck * patchy) * smoothstep(31., 10., p.z) * smoothstep(26., 6., away) * step(.5, N.y);
    for (int i = 0; i < ${LAMPS.length}; i++) {
      vec3 to = uLampAt[i] - p; if (dot(to, to) > 200.) continue;
      vec3 h_ = normalize(to) + V; vec2 s = h_.xz / h_.y - up_.xz;
      c += vec3(1., .46, .05) * exp(-dot(s, s) * 60.) * bars * fleck * .55 * step(.5, N.y);
    }
  #endif
#endif
  // The tunnel fades into gray damp air.
  float deep = max(0., -p.z);
  #ifndef WHITE
    c = mix(c, vec3(.040, .038, .039), (1. - exp(-deep * .012)) * .45);
  #endif
  color = vec4(c, 1.);
  N = N * basis;
  vec3 oct = N / dot(abs(N), vec3(1.));
  data = vec4(oct.z >= 0. ? oct.xy : (1. - abs(oct.yx)) * sign(oct.xy + .00001), wet, 1.);
}`;

/** Walks through the bore along every ray and gathers the light that hangs in it. */
const MIST_VERTEX = /* glsl */ `
out vec3 vAt; out float vDeep;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vec4 v = viewMatrix * w; vDeep = -v.z; gl_Position = projectionMatrix * v; }`;
const MIST = /* glsl */ `
precision highp float; in vec3 vAt; in float vDeep; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uEye, uAirLight;
${AIR}
${CHAMBER}
const float R = 31.4, FAR_ = -44., NEAR_ = 40.;
/** Whether the eye is out in the harbor, from 0 to 1. */
float outside;
float body(vec3 q, out float spray, out float smoke) {
  // The bank behind the blades has two hearts: a large one by the right wall and one around the shaft.
  vec3 e = (q - SOURCE) / vec3(10., 16., 10.), f = (q - vec3(-4., 6., -13.)) / vec3(17., 13., 9.);
  float bank_ = max(exp(-dot(e, e) * 1.2), mix(.25, 1.3, outside) * exp(-dot(f, f) * 1.2));
  float low = smoothstep(-13., -27., q.y);
  float d = .0009 * smoothstep(38., 10., q.z) * (1. + 2. * low);
  spray = smoke = 0.;
  if (bank_ < .02 && low <= 0.) return d;
  // It is torn by the draft, down to wisps a meter across.
  vec3 s = q * vec3(.10, .085, .10) + vec3(.05, -.07, .10) * uTime;
  vec2 big = cloud(s * .7), mid = cloud(s * 2.2 + vec3(big.r, big.g, 0.) * 1.6), small = cloud(s * 6.4 + vec3(mid.g, mid.r, big.g) * 1.2);
  float torn = big.r * .40 + mid.r * .38 + small.r * .22;
  d += bank_ * mix(smoothstep(.44, .78, torn + bank_ * .05) * .18, smoothstep(.47, .64, torn + bank_ * .10) * .32, outside) * smoothstep(-1., -7., q.z);
  // Smoke that the light does not get through, drifting around the bank and past the edges of the blades.
  smoke = smoothstep(.49, .62, big.g * .40 + mid.g * .38 + small.g * .22) * smoothstep(.02, .3, bank_) * smoothstep(9., -1., q.z) * mix(.09, .20, outside);
  // Spray where the swell breaks against the walls.
  float wall = smoothstep(9., 1., sqrt(max(0., 990. - q.y * q.y)) - abs(q.x));
  spray = low * low * (.10 + wall) * smoothstep(.50, .64, mid.r * .42 + big.g * .28 + small.g * .30) * smoothstep(NEAR_, 27., q.z) * smoothstep(-60., -20., q.z) * .30;
  return d;
}
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel; vec4 data = texture(uData, uv);
  if (data.w > 3.5) discard;
  float z = texture(uDepth, uv).r * 2. - 1.;
  float deep = data.w < .5 ? 3000. : 2. * .12 * 3000. / (3000.12 - z * 2999.88);
  vec3 ray = vAt - uEye; float long_ = length(ray); ray /= long_;
  float end = long_ * deep / vDeep;
  vec3 eye = basis * (uEye - shaft), dir = basis * ray;
  // Where the ray enters and leaves the bore.
  float a = dot(dir.xy, dir.xy), b = dot(eye.xy, dir.xy), k = dot(eye.xy, eye.xy) - R * R, h = b * b - a * k;
  if (h < 0.) discard;
  h = sqrt(h);
  float t0 = max(0., (-b - h) / a), t1 = min(end, (-b + h) / a);
  float z0 = (NEAR_ - eye.z) / dir.z, z1 = (FAR_ - eye.z) / dir.z;
  t0 = max(t0, min(z0, z1)); t1 = min(t1, max(z0, z1));
  if (t1 <= t0) discard;
  // Seen from the harbor, the damp air on the way turns the glow amber and fills the whole ring with it.
  outside = smoothstep(34., 62., eye.z);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  // Steps of about two meters, and never more than thirty.
  int steps = clamp(int((t1 - t0) / 1.9), 6, 30);
  float step_ = (t1 - t0) / float(steps), clear_ = 1.; vec3 light = vec3(0.);
  for (int i = 0; i < steps; i++) {
    vec3 q = eye + dir * (t0 + (float(i) + jitter) * step_);
    float spray, smoke, d = body(q, spray, smoke);
    if (d + spray + smoke < .0004) continue;
    d += .020 * outside * smoothstep(3., -6., q.z); spray *= 1. + 1.6 * outside;
    float glow = glowAt(q);
    vec3 e = q - SOURCE; float heart = exp(-dot(e, e) / 140.);
    // Billows shade themselves: it is darker where there is more mist on the way to the light.
    vec3 on = q + normalize(SOURCE - q) * 2.6, s_ = on * vec3(.10, .085, .10) + vec3(.05, -.07, .10) * uTime;
    float ahead = d > .004 ? cloud(s_ * 2.2).r : 0.;
    if (d > .004 && outside < 1.) ahead = mix(ahead * .55 + cloud(s_ * 6.4 + .3).r * .45, ahead, outside);
    float veil = d > .004 ? exp(-mix(5.2, 4.5, outside) * smoothstep(.36, .68, ahead)) : .6;
    vec3 f_ = q - vec3(-4., 6., -13.); heart = max(heart, mix(.3, 1.2, outside) * exp(-dot(f_, f_) / 190.));
    float hot = mix(.56, 1., outside) * (glow * 1.2 + heart * mix(1.9, 4.4, outside)) * (.06 + 1.2 * mix(veil * veil * 2.2, veil, outside));
    hot *= 1.25;
    vec3 lit = mix(mix(vec3(.90, .36, .04), vec3(1., .36, -.04), outside), mix(vec3(1., .35, -.10), gold, outside), smoothstep(.1, 1.9, hot)) * hot + vec3(.02, .017, .013) + uAirLight * .12 * smoothstep(0., 34., q.z);
    vec3 white = gold * glow * .5 + vec3(.055, .050, .042) + uAirLight * .55 * smoothstep(0., 30., q.z);
    float total = d + spray + smoke, through = exp(-total * step_);
    light += clear_ * (1. - through) * (lit * d + white * spray + (mix(vec3(.32, .13, .02), gold * .06, outside) * glow + mix(vec3(.050, .034, .020), vec3(.036, .032, .029), outside)) * smoke) / total;
    clear_ *= through;
    if (clear_ < .02) break;
  }
  light *= mix(vec3(1.), vec3(1.1, .86, light.b < 0. ? 1.5 : .85), outside);
  // Bright yellow stays yellow instead of bleaching.
  light /= 1. + .6 * max(0., light.r - .9);
  c = vec4(light, 1. - clear_);
}`;

export async function drawFanWorks(): Promise<Drawing> {
  const world = new THREE.Group();
  world.position.copy(shaft);
  world.rotation.y = bearing;
  const angle = { value: 0 };
  const chamber = {
    basis: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(-bearing)) },
    shaft: { value: shaft }, angle, uClouds: { value: clouds() },
  };
  const material = (tone: string, polish: number, ...kinds: string[]) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader, side: THREE.DoubleSide, defines: Object.fromEntries(kinds.map((kind) => [kind, 1])),
    uniforms: {
      ...chamber, uTime: shared.uTime, uAirLight: view.uAirLight, polish: { value: polish }, tone: { value: new THREE.Color(tone) },
      uLampAt: { value: LAMPS.map((spot) => new THREE.Vector3(...spot)) },
      paintMap: { value: texture("paint", true) }, rustMap: { value: texture("rust", true) },
    },
  });
  const materials: Record<string, THREE.Material> = {
    fan_plate: material("#3a3536", 0.35, "CASING", "PLATES"), fan_rib: material("#4d4541", 0.4, "CASING"), fan_wall: material("#484543", 0.8, "WALL"), fan_stone: material("#4a4640", 0.5),
    steel: material("#352d27", 0.8), frame: material("#2a2627", 0.6), brass: material("#2c2119", 1.7), zinc: material("#6b645a", 1),
    grating: material("#3b3430", 1, "GRATE"), glaze: material("#8b8272", 1.6), ceramic: material("#fff", 1, "WHITE"), lamp: material("#fff", 1, "LAMP"),
  };
  const [blade, edge] = [material("#2b2125", 0.5, "ROTOR"), material("#54402a", 0.8, "ROTOR", "EDGE")];
  const [rotor, ...parts] = await Promise.all(["rotor", "duct", "walks"].map((part) => load(`fan-works-${part}`)));
  for (const part of [rotor, ...parts]) {
    part.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const { name } = node.material as THREE.Material;
      node.material = part === rotor && name !== "zinc" ? (name === "brass" ? edge : blade) : materials[name];
    });
    world.add(part);
  }
  const sea = new THREE.PlaneGeometry(230, 180, 500, 400).rotateX(-Math.PI / 2);
  const waves = new THREE.Mesh(sea, material("#000", 1, "WATER"));
  waves.position.set(60, SEA + 1, 15);
  waves.frustumCulled = false;
  // Over the sand of the harbor the sea lies still, just under the water that is drawn there.
  const spot = sea.getAttribute("position");
  sea.setAttribute("deep", new THREE.Float32BufferAttribute(Array.from({ length: spot.count }, (_, i) => {
    const { x, z } = new THREE.Vector3().fromBufferAttribute(spot, i).add(waves.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), bearing).add(shaft);
    const [x0, x1, z0, z1] = BASIN;
    return x < x0 || x > x1 || z < z0 || z > z1 ? 1 : THREE.MathUtils.smoothstep(WATER - sandAt(x, z), 1.3, 4);
  }), 1));
  world.add(waves);
  const gull = await load("bird");
  const birds = [[-7, -17, -2], [-9, -15, -5], [-12, -19, 2], [15, -9, 3], [17, -10, 4], [13, -6, 4]].map(([x, y, z]) => {
    const body = gull.clone();
    body.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material = x < 0 ? materials.glaze : materials.frame;
    });
    body.scale.setScalar(x < 0 ? 0.8 : 0.6);
    world.add(body);
    return { body, x, y, z };
  });

  const outside = new THREE.Group();
  outside.add(world, drawHeadland());
  const mist = new THREE.Mesh(
    new THREE.CylinderGeometry(31.6, 31.6, 118, 48).rotateX(Math.PI / 2).translate(0, 0, -19),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: MIST_VERTEX, fragmentShader: MIST, uniforms: { ...shared, ...view, ...chamber },
      side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }),
  );
  mist.position.copy(shaft);
  mist.rotation.y = bearing;
  return {
    world: outside,
    air: mist,
    update(time) {
      for (const { body, x, y, z } of birds) {
        const a = (time - 1) * 0.57 + x;
        body.position.set(x + 1.2 * Math.sin(a), y + 0.53 * Math.sin(a * 1.9), z + 1.8 * Math.cos(a));
        body.rotation.set(0.25, a, 0.36 * Math.sin(a));
      }
      rotor.rotation.z = angle.value = TURN - (time - 2) * 0.057;
    },
  };
}
/** How far the fan has turned at the moment of the paintings. */
const TURN = -0.035;

/** The cliff around the mouth and the land over it, in the material of the hills. */
function drawHeadland() {
  const { from, to, step, rows } = HEADLAND;
  const columns = Math.round((to - from) / step) + 1;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const radius: number[] = [];
  let dry = 0;
  for (let i = 0; i < columns; i++) for (let row = 0; row < rows; row++) {
    const spot = headland(from + i * step, row);
    const here = spot.clone().sub(shaft).applyAxisAngle(new THREE.Vector3(0, 1, 0), -bearing);
    const r = Math.hypot(here.x, here.y);
    radius.push(row <= FACE ? r : 99);
    // Points around the hole are drawn in to its edge, under the ring.
    if (row <= FACE && r < 32.4 && r > 29.5) spot.add(new THREE.Vector3((here.x / r) * (32.4 - r), (here.y / r) * (32.4 - r), 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), bearing));
    position.push(spot.x, spot.y, spot.z);
    uv.push(row > FACE || from + i * step < -38 ? 0.7 : 0.32, 0.1);
  }
  for (let i = 0; i + 1 < columns; i++) for (let row = 0; row + 1 < rows; row++) {
    const at = i * rows + row;
    const corners = [at, at + 1, at + rows, at + rows + 1];
    if (corners.some((corner) => radius[corner] <= 29.5)) continue;
    index.push(at, at + rows, at + 1, at + 1, at + rows, at + rows + 1);
    // Where the cliff turns away from the mouth it stays dry, like the hill it meets.
    if (from + i * step < -38) dry = index.length;
  }
  const land = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  land.computeVertexNormals();
  land.addGroup(0, dry, 0);
  land.addGroup(dry, index.length - dry, 1);
  const mesh = new THREE.Mesh(land, [paint("slope"), paint("fan_rock")]);
  mesh.receiveShadow = true;
  return mesh;
}
