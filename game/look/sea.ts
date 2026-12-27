// The sea: a swell that turns towards every shore, and foam that follows the current. Every weather says how high it runs and which way the tide goes.
import * as THREE from "three";
import { WATER, bearing, shaft } from "../world/level";

/** Noise in a box that repeats, in two channels. Reading it is much faster than working it out for every step through the mist. */
export function clouds() {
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

/** The map of the estuary that `world/sea.ts` draws: from x and z, and then how wide and deep. */
export const CHART = [-300, -940, 600, 516] as const;
const f = (v: number) => v.toFixed(5);

/** Works out the sea at a spot in the world. `q` is that spot measured from the shaft of the fan works, with y running out of the duct. */
export const SEA = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uClouds; uniform sampler2D uChart, uWaves, uDrift; uniform float uSea, uTide;
/** Noise with one bump in every meter. */
vec2 cloud(vec3 q) { return texture(uClouds, q / 8.).rg; }
const mat2 TO_SHAFT = mat2(${f(Math.cos(bearing))}, ${f(Math.sin(bearing))}, ${f(-Math.sin(bearing))}, ${f(Math.cos(bearing))});
vec2 fromShaft(vec2 xz) { return TO_SHAFT * (xz - vec2(${f(shaft.x)}, ${f(shaft.z)})); }
vec2 onChart(vec2 xz) { return (xz - vec2(${CHART[0]}., ${CHART[1]}.)) / vec2(${CHART[2]}., ${CHART[3]}.); }
/** How much of the swell gets to a spot, how close it lies to a shore, whether there is sea, and bed depth in 64ths of a meter with 32 at the waterline. */
vec4 chart(vec2 xz) { return texture(uChart, onChart(xz)); }
/** Where a spot lies in the swell, in meters: x runs along the crests, and y the way they travel. Then how much of a beach it is, and how close to steep rock. */
vec4 waves(vec2 xz) { return vec4(xz, 0., 0.) + texture(uWaves, onChart(xz)); }
/** Where the fan works draw the water themselves, from 0 to 1. */
float inDuct(vec2 q) { return smoothstep(42., 30., q.y) * smoothstep(37., 33., abs(q.x)); }
/** How high the waves run, from 0 to 1. The draft pulls a swell into the duct in any weather. */
float runs(vec2 q, float open) { return open * mix(uSea, max(uSea, .8), smoothstep(48., 20., q.y) * smoothstep(48., 34., abs(q.x))); }
const vec2 WIND = vec2(.84, .54);
/** A wave with a sharp crest and a wide trough, from 0 to 1. */
float ridge(float a) { float r = 1. - abs(sin(a)); return r * sqrt(r); }
/** The shape of the swell without its size, and how many crests have come by. Three trains of waves cross each other, and each runs in groups, so that no crest is long. */
vec2 swell_(vec2 xz, float t) {
  vec4 to = waves(xz); vec2 w = to.xy;
  // The groups travel with the waves and bend their crests. Over sand they fall into line.
  vec2 wild = mix(cloud(vec3(xz * .11, w.y * .04 - t * .16)).rg, vec2(.62), .75 * to.z), group = smoothstep(.25, .75, wild);
  w += (wild - .5) * 13.;
  // High waves come in sets, with calmer water between them. In the duct of the fan works they are always high.
  float set = .5 + .5 * sin(w.y * .031 + w.x * .009 - t * .093 + 2. * sin(w.x * .017 - w.y * .006 + t * .01));
  set = mix(mix(.68, 1.14, set), 1., smoothstep(48., 20., fromShaft(xz).y));
  // Over sand the front of a wave grows steep, and its back long.
  float crests = (t * .46 - w.y * .115 - w.x * .03) / 3.14159, since = fract(crests), low = mix(.5, .87, to.z);
  float h = 1.55 * mix(.25, 1., group.r) * ridge(3.14159 * (since < low ? .5 * since / low : 1. - .5 * (1. - since) / (1. - low)))
    + 1.15 * mix(1., .15, group.r) * ridge(w.y * .135 - w.x * .095 - t * .52 + 1.)
    + .75 * mix(.2, 1., group.g) * ridge(w.y * .17 + w.x * .19 - t * .66);
  h *= set;
  // Steep rock throws them back, and they meet the ones that follow.
  if (to.w > 0.) h += .9 * to.w * (ridge(w.y * .15 + w.x * .06 + t * .58) - .3);
  return vec2(h + (cloud(vec3(xz * .26, t * .3)).r - .5) * (1. - .6 * to.z) - .85, crests);
}
/** The foam of a breaker over sand: white water down its front, and then what it leaves behind, less and less until the next one comes. Some stretches of each wave break less. */
float surf(vec2 xz, float crests) {
  float since = fract(crests);
  return max(1. - since, smoothstep(.86, .90, since)) * mix(.45, 1., smoothstep(.35, .6, cloud(vec3(waves(xz).x * .07, 3.7 * floor(crests + .12), 1.)).r));
}
/** How far the foam over sand has moved: in with a wave, and then back out with the water. It lies along the slope of a wave, so \`height\` counts too. */
vec2 wash(vec2 xz, float crests, float height) {
  float since = fract(crests), here = waves(xz).y;
  vec2 in_ = vec2(waves(xz + vec2(2., 0.)).y, waves(xz + vec2(0., 2.)).y) - here;
  return normalize(in_ + vec2(0., .001)) * (3. * (since < .4 ? since * 2.5 : (1. - since) / .6) + 1.5 * height);
}
/** Small waves in the wind. The smallest have sharp crests. */
float chop(vec2 xz, float t) { return .5 * (cloud(vec3(xz * .8 - WIND * t * .8, t * .5)).g - .5) + .13 * (.7 - 2. * abs(cloud(vec3(xz * 2. - WIND * t * 1.6, t * .8)).r - .5)); }
/** How much ripples too small for \`chop\` tilt the water. They lie across the wind and have sharp edges, and each size is gone where the eye could no longer make it out. */
vec2 ripples(vec2 xz, float t, float away) {
  vec2 q = vec2(dot(xz, WIND), dot(xz, vec2(-WIND.y, WIND.x))) * vec2(1., .4);
  #define RIPPLE(scale, speed) (vec2(.22, .0) - vec2(1., 0.) * abs(2. * cloud(vec3(q * scale - vec2(t * speed, 0.), t * speed * .4)).r - 1.) + vec2(0., .6) * (cloud(vec3(q * scale - vec2(t * speed, 0.), t * speed * .4)).g - .5))
  vec2 tilt = .9 * smoothstep(80., 20., away) * RIPPLE(3.6, 2.2);
  if (away < 35.) tilt += .8 * smoothstep(35., 10., away) * RIPPLE(9., 3.6);
  if (away < 14.) tilt += .7 * smoothstep(14., 5., away) * RIPPLE(22., 6.);
  return tilt.x * WIND + tilt.y * vec2(-WIND.y, WIND.x);
}
/** The height of the sea in meters over still water, for a swell of that shape. A high sea also stands higher. */
float height_(vec2 xz, float shape, float high) { return high * (1.6 + mix(.95, 1.15, smoothstep(36., 20., fromShaft(xz).y)) * shape); }
float seaAt(vec2 xz, float t, float high) { return height_(xz, swell_(xz, t).x, high); }
float detail(vec2 xz, float t, float high) { return mix(.22, 1., high) * chop(xz, t); }
/** Foam breaks on the crests, tears into lace and drifts off with the current. \`grit\` is its grain, and \`away\` how far the eye is: grain smaller than a pixel melts together. */
float foamAt(vec2 xz, float t, float crest, float high, float away, out float grit) {
  // It follows the current for six seconds and starts again as other foam, in two layers that take turns.
  vec4 current = texture(uDrift, onChart(xz));
  vec2 tide = uTide * current.zw, flow = (current.xy + tide) * 6.;
  float age = fract(t / 6.), turn = abs(2. * age - 1.), even = inversesqrt(turn * turn + (1. - turn) * (1. - turn));
  vec2 one = xz - flow * age, two = xz - flow * fract(age + .5), again = 17. * floor(t / 6. + vec2(0., .5)), a = TO_SHAFT * one + again.x, b = TO_SHAFT * two + again.y + 37.;
  #define BOTH(scale, speed) (.5 + even * (mix(cloud(vec3(a * scale, t * speed)), cloud(vec3(b * scale, t * speed)), turn) - .5))
  vec2 lace = BOTH(.5, .16);
  vec2 fine = away < 170. ? mix(BOTH(1.9, .3), vec2(.5), smoothstep(50., 170., away)) : vec2(.5);
  float crumb = away < 60. ? mix(cloud(vec3(xz * 6.5, t * .5)).r, .5, smoothstep(15., 60., away)) : .5;
  a = waves(one).xy + again.x; b = waves(two).xy + again.y + 37.;
  float long_ = BOTH(vec2(.24, .9), .12).g;
  grit = mix(fine.g, crumb, .5);
  float body = crest * .62 + long_ * .34 + lace.r * .22 + fine.r * .24 + crumb * .20 - .80;
  // Threads run where two fields of noise meet. They are wide where the foam is fresh.
  float thread = abs(lace.g * .62 + fine.r * .38 - .5), wide = mix(.018, .075, smoothstep(-.12, .2, body)) + .0002 * away;
  float web = smoothstep(wide, wide * .3, thread) * smoothstep(-.20, .02, body) * smoothstep(.03, .2, high);
  // In a lower sea long threads drift apart, drawn out along the waves. From far off their grain would repeat.
  float drawn = abs(long_ * .55 + lace.g * .45 - .5), fine_ = mix(.08, .05, high) + .0002 * away;
  float threads = smoothstep(fine_, fine_ * .5, drawn + .07 * (.5 - crumb)) * smoothstep(.42, .54, lace.r * .6 + fine.g * .4) * smoothstep(.15, .6, high) * mix(.35, 1., smoothstep(.0, .35, crest)) * mix(1., .25, smoothstep(.4, .9, high)) * smoothstep(130., 40., away);
  // Where the ebb runs fast it gathers foam in long lines, and carries them out to sea.
  float lines = uTide < 0. ? smoothstep(.45, 1.1, length(tide)) : 0.;
  if (lines > 0.) {
    #define LINE(at) smoothstep(.56, .84, cloud(vec3(at.x + 4. * cloud(vec3(at * .06, 9.)).r, at.y * .05, 2.)).r) * smoothstep(.48, .64, cloud(vec3(at * vec2(.10, .05), 5.)).g)
    float old = t / 20.;
    a = waves(xz - tide * 20. * fract(old)).xy + 17. * floor(old); b = waves(xz - tide * 20. * fract(old + .5)).xy + 17. * floor(old + .5) + 37.;
    float line = mix(LINE(a), LINE(b), abs(2. * fract(old) - 1.));
    // Strands drawn out along the current, torn by the finer foam.
    #define STRAND(at) abs(cloud(vec3(at.x * 1.1 + 2. * cloud(vec3(at * .16, 3.)).g, at.y * .16, 7.)).r - .5)
    float strand = mix(STRAND(a), STRAND(b), abs(2. * fract(old) - 1.));
    lines *= smoothstep(.04 + .15 * line, .02 * line, strand + .5 * thread) * smoothstep(0., .4, line) * mix(.5, 1., crest);
  }
  return max(max(max(web, threads), lines) * .8, smoothstep(.10, .42, body) * (.55 + .45 * crumb));
}
/** Neighbours take turns, so that two waters can fade into each other. */
float turns(vec2 pixel) { return fract(52.9829189 * fract(dot(pixel, vec2(.06711056, .00583715)))); }
/** Still water, in meters. */
const float STILL = ${WATER.toFixed(1)};
`;
