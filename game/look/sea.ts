// The sea: one swell for the whole estuary. It rolls in towards the fan works, and every weather says how high it runs.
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

/** Works out the sea at a spot. `q` is a spot measured from the shaft of the fan works, with y running out of the duct. */
export const SEA = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uClouds; uniform sampler2D uChart; uniform float uSea;
/** Noise with one bump in every meter. */
vec2 cloud(vec3 q) { return texture(uClouds, q / 8.).rg; }
const mat2 TO_SHAFT = mat2(${f(Math.cos(bearing))}, ${f(Math.sin(bearing))}, ${f(-Math.sin(bearing))}, ${f(Math.cos(bearing))});
vec2 fromShaft(vec2 xz) { return TO_SHAFT * (xz - vec2(${f(shaft.x)}, ${f(shaft.z)})); }
/** How much of the swell gets to a spot, how close it lies to a shore, whether there is sea, and bed depth in 64ths of a meter with 32 at the waterline. */
vec4 chart(vec2 xz) { return texture(uChart, (xz - vec2(${CHART[0]}., ${CHART[1]}.)) / vec2(${CHART[2]}., ${CHART[3]}.)); }
/** Where the fan works draw the water themselves, from 0 to 1. */
float inDuct(vec2 q) { return smoothstep(42., 30., q.y) * smoothstep(37., 33., abs(q.x)); }
/** How high the waves run, from 0 to 1. The draft pulls a swell into the duct in any weather. */
float runs(vec2 q, float open) { return open * mix(uSea, max(uSea, .8), smoothstep(48., 20., q.y) * smoothstep(48., 34., abs(q.x))); }
float ridge(float a) { return 1. - abs(sin(a)); }
/** The shape of the swell without its size. Crests sharpen as they go. */
float swell_(vec2 q, float t) {
  vec2 w = q + (cloud(vec3(q * .07, t * .06)).rg - .5) * 9.;
  float h = 1.3 * pow(ridge(w.y * .115 + w.x * .03 + t * .46), 1.7) + .62 * pow(ridge(w.y * .24 - w.x * .16 + t * .7 + 1.), 1.5) + .34 * pow(ridge(w.x * .39 + w.y * .33 + t * .87), 1.4);
  return h + (cloud(vec3(q * .26 + vec2(0., t * .3), t * .2)).r - .5) - .85;
}
float chop(vec2 q, float t) { return .5 * (cloud(vec3(q * .8 + vec2(0., t * .8), t * .5)).g - .5) + .17 * (cloud(vec3(q * 2.6 + vec2(t * .7, t), t)).r - .5); }
/** The height of the sea in meters over still water. A high sea also stands higher. */
float seaAt(vec2 q, float t, float high) { return high * (1.6 + mix(.95, 1.15, smoothstep(36., 20., q.y)) * swell_(q, t)); }
float detail(vec2 q, float t, float high) { return mix(.22, 1., high) * chop(q, t); }
/** Foam breaks on the crests, tears into lace and trails down their backs. \`grit\` is its grain, and \`away\` how far the eye is: grain smaller than a pixel melts together. */
float foamAt(vec2 q, float t, float crest, float high, float away, out float grit) {
  vec2 lace = cloud(vec3(q * .5 + vec2(0., t * .5), t * .16));
  vec2 fine = away < 170. ? mix(cloud(vec3(q * 1.9 + vec2(0., t * 1.3), t * .3)), vec2(.5), smoothstep(50., 170., away)) : vec2(.5);
  float crumb = away < 60. ? mix(cloud(vec3(q * 6.5 + vec2(0., t * 3.), t * .5)).r, .5, smoothstep(15., 60., away)) : .5;
  float long_ = cloud(vec3(q.x * .24, q.y * .9 + t * .9, t * .12)).g;
  grit = mix(fine.g, crumb, .5);
  float body = crest * .62 + long_ * .34 + lace.r * .22 + fine.r * .24 + crumb * .20 - .80;
  // Threads run where two fields of noise meet. They are wide where the foam is fresh.
  float thread = abs(lace.g * .62 + fine.r * .38 - .5), wide = mix(.018, .075, smoothstep(-.12, .2, body)) + .0002 * away;
  float web = smoothstep(wide, wide * .3, thread) * smoothstep(-.20, .02, body) * smoothstep(.03, .2, high);
  // In a lower sea long threads drift apart, drawn out along the waves.
  float drawn = abs(long_ * .55 + lace.g * .45 - .5), fine_ = mix(.15, .07, high) + .0003 * away;
  float threads = smoothstep(fine_, fine_ * .5, drawn + .07 * (.5 - crumb)) * smoothstep(.42, .54, lace.r * .6 + fine.g * .4) * smoothstep(.15, .6, high) * mix(.35, 1., smoothstep(.0, .35, crest)) * mix(1., .25, smoothstep(.4, .9, high));
  return max(max(web, threads) * .8, smoothstep(.10, .42, body) * (.55 + .45 * crumb));
}
/** Neighbours take turns, so that two waters can fade into each other. */
float turns(vec2 pixel) { return fract(52.9829189 * fract(dot(pixel, vec2(.06711056, .00583715)))); }
/** Still water, in meters. */
const float STILL = ${WATER.toFixed(1)};
`;
