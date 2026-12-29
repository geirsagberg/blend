// The sea: a swell that turns towards every shore, and foam that follows the current. Every weather says how high it runs and which way the tide goes.
import * as THREE from "three";
import { WATER, bearing, shaft } from "../world/level";

/** Noise in a box that repeats, in two channels. Reading it is much faster than working it out for every step through the mist. */
export function clouds() {
  const size = 64;
  const count = size * size * size;
  const data = new Uint8Array(count * 2);
  let seed = 7;
  const sum = new Float32Array(count * 2);
  const octaves: [number, number][] = [[8, 0.56], [16, 0.29], [32, 0.15]];
  const i0 = new Int32Array(size), i1 = new Int32Array(size);
  const ff = new Float32Array(size), omf = new Float32Array(size);
  for (let o = 0; o < octaves.length; o++) {
    const cells = octaves[o][0], share = octaves[o][1];
    const wildLen = cells * cells * cells * 2;
    const wild = new Float32Array(wildLen);
    for (let i = 0; i < wildLen; i++) {
      seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
      wild[i] = (seed >>> 0) / 4294967296;
    }
    for (let i = 0; i < size; i++) {
      const t = (i * cells) / size;
      const fl = Math.floor(t);
      const f = t - fl;
      i0[i] = fl;
      i1[i] = (fl + 1) % cells;
      const e = f * f * f * (f * (f * 6 - 15) + 10);
      ff[i] = e;
      omf[i] = 1 - e;
    }
    const stride = cells * cells;
    for (let z = 0, at = 0; z < size; z++) {
      const z0 = i0[z] * stride, z1 = i1[z] * stride, fz = ff[z], omfz = omf[z];
      for (let y = 0; y < size; y++) {
        const y0 = i0[y] * cells, y1 = i1[y] * cells, fy = ff[y], omfy = omf[y];
        const l00 = (z0 + y0) * 2, l10 = (z0 + y1) * 2;
        const l01 = (z1 + y0) * 2, l11 = (z1 + y1) * 2;
        for (let x = 0; x < size; x++) {
          const x0 = i0[x] * 2, x1 = i1[x] * 2, fx = ff[x], omfx = omf[x];
          const w000 = wild[l00 + x0] * omfx + wild[l00 + x1] * fx;
          const w100 = wild[l10 + x0] * omfx + wild[l10 + x1] * fx;
          const w010 = wild[l01 + x0] * omfx + wild[l01 + x1] * fx;
          const w110 = wild[l11 + x0] * omfx + wild[l11 + x1] * fx;
          sum[at++] += share * ((w000 * omfy + w100 * fy) * omfz + (w010 * omfy + w110 * fy) * fz);
          const w001 = wild[l00 + x0 + 1] * omfx + wild[l00 + x1 + 1] * fx;
          const w101 = wild[l10 + x0 + 1] * omfx + wild[l10 + x1 + 1] * fx;
          const w011 = wild[l01 + x0 + 1] * omfx + wild[l01 + x1 + 1] * fx;
          const w111 = wild[l11 + x0 + 1] * omfx + wild[l11 + x1 + 1] * fx;
          sum[at++] += share * ((w001 * omfy + w101 * fy) * omfz + (w011 * omfy + w111 * fy) * fz);
        }
      }
    }
  }
  for (let i = 0; i < data.length; i++) {
    const v = (sum[i] - 0.5) * 1.7 + 0.5;
    data[i] = v <= 0 ? 0 : v >= 1 ? 255 : (255 * v) | 0;
  }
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

export const POOL = /* glsl */ `#elif KIND == 8 // pools with light in them
  vec2 roll = vec2(0.);
  for (int i = 0; i < 3; i++) { vec3 q = vec3(vWorld.xz * .9 * exp2(float(i)), uTime * (.35 + .2 * float(i))); roll += (vec2(noise(q), noise(q + 31.)) - .5) / (1. + float(i)); }
  bumpN = normalize(vec3(roll.x, 6., roll.y));
  roughHere = .05; wetHere = .5;
  float caustic = abs(noise(vWorld * 1.6 + vec3(uTime * .6, 0., uTime * .4)) - .5);
  glowColor = vec3(.05, .42, .42) * (1. + 2.5 * smoothstep(.07, .0, caustic)); glowing = .8;`;

export const RILL_BASIN_AND_SEA = /* glsl */ `#elif KIND == 37 // a rill: ripples on what lies level, and threads of water where it falls
  if (flatN.y > .5) {
    vec3 at37 = vec3(vWorld.xz * 6., uTime * 1.2), fine37 = vec3(vWorld.xz * 17., uTime * 2.3);
    bumpN = normalize(flatN + (vec3(noise(at37), 0., noise(at37 + 9.)) - .5) * .3 + (vec3(noise(fine37), 0., noise(fine37 + 9.)) - .5) * .14);
  } else {
    float sway37 = along + .03 * noise(vec3(vWorld.y * .8, uTime * .7, 4.));
    float thread37 = noise(vec3(sway37 * 8., 2., uTime * .3)) * .5 + noise(vec3(sway37 * 27., vWorld.y * .8 + uTime * 5., 7.)) * .5;
    if (thread37 < .43) discard;
    float white37 = smoothstep(.46, .72, thread37 + .3 * (noise(vec3(sway37 * 60., vWorld.y * 5. + uTime * 17., 1.)) - .5));
    diffuseColor.rgb = mix(vec3(.05, .09, .09), vec3(.62, .70, .72), white37);
    bumpN = normalize(flatN + (vec3(noise(vec3(sway37 * 27., vWorld.y * 3. + uTime * 9., 3.))) - .5) * .9);
    roughHere = .18;
  }
#elif KIND == 17 // ripples in a basin
  float away17 = length(vViewPosition), fine17 = smoothstep(260., 20., away17), step17 = .06 + away17 * .0025;
  float bank17 = smoothstep(3., 0., abs(vCloth.x));
  vec2 at17 = vWorld.xz / uTile + uTime * vec2(.13, -.06);
  float high17 = waves(at17, fine17);
  vec2 slant17 = (vec2(waves(at17 + vec2(step17, 0.), fine17), waves(at17 + vec2(0., step17), fine17)) - high17) * 7. / step17;
  bumpN = normalize(vec3(-slant17.x, 4.7 - 2. * bank17 + 2. * smoothstep(60., 600., away17), -slant17.y));
  diffuseColor.rgb = mix(vec3(.022, .10, .135), vec3(.035, .19, .225), smoothstep(.2, .66, high17)) * .75;
  roughHere = mix(.12, .3, smoothstep(50., 600., away17)) + .16 * bank17; wetHere = .3 - .18 * bank17;
  if (bank17 > 0. && away17 < 55.) {
    vec2 drift = vWorld.xz + vec2(.055, -.023) * uTime;
    vec2 leaf = fract(drift * 2.) - .5;
    float seed = hash(vec3(floor(drift * 2.), 3.));
    float oil = sin(18. * noise(vec3(drift * .65, 3.)) + high17 * 11.);
    diffuseColor.rgb += bank17 * smoothstep(.53, .75, high17) * vec3(.055 + .04 * oil, .028, .06 - .04 * oil);
    leaf.y += leaf.x * (fract(seed * 43.) - .5) * 3.;
    float afloat = bank17 * step(.91, seed) * smoothstep(.19, .13, length(leaf * vec2(1., 2.5)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.37, .16, .025), afloat);
    wetHere *= 1. - afloat;
  }
#elif KIND == 30 // the sea
  vec2 q30 = fromShaft(vWorld.xz); vec4 chart30 = chart(vWorld.xz);
  if (chart30.b < .5 || inDuct(q30) > turns(gl_FragCoord.xy)) discard;
  float away30 = length(vViewPosition), high30 = runs(q30, chart30.r), near30 = smoothstep(260., 30., away30), step30 = .16 + away30 * .004;
  #define HEIGHT30(xz, shape) (height_(xz, shape, high30) + (near30 > 0. ? near30 * detail(xz, uTime, high30) : 0.))
  vec2 swell30 = swell_(vWorld.xz, uTime); float crest30 = swell30.x;
  float level30 = HEIGHT30(vWorld.xz, crest30);
  vec2 east30 = vWorld.xz + vec2(step30, 0.), south30 = vWorld.xz + vec2(0., step30);
  vec3 lean30 = normalize(vec3(level30 - HEIGHT30(east30, swell_(east30, uTime).x), step30, level30 - HEIGHT30(south30, swell_(south30, uTime).x)));
  if (away30 < 80.) lean30.xz += lean30.y * mix(.6, 1., high30) * ripples(vWorld.xz, uTime, away30);
  bumpN = normalize(mix(lean30, vec3(0., 1., 0.), smoothstep(30., 400., away30) * .8));
  // No ripple tilts so far away that it mirrors what lies below the horizon.
  float dip30 = reflect(normalize(vWorld - cameraPosition), bumpN).y;
  if (dip30 < .1) bumpN = normalize(bumpN + vec3(0., .1 - dip30, 0.));
  // Green where a crest is thin.
  diffuseColor.rgb = mix(vec3(.010, .050, .070), vec3(.030, .155, .180), smoothstep(-.4, 1.3, crest30 * mix(.15, 1., high30)));
  // The fan works swallow the light as well as the sea.
  float maw30 = smoothstep(110., 34., q30.y) * smoothstep(75., 30., abs(q30.x));
  diffuseColor.rgb *= 1. - .75 * maw30;
  float depth30 = (chart30.a * 255. - 32.) / 64. + vWorld.y - STILL;
  // Waves break over the shallows.
  vec4 to30 = waves(vWorld.xz);
  float surf30 = smoothstep(.4, .9, to30.z) * smoothstep(.05, .4, depth30);
  float broken30 = max(smoothstep(0., .9, crest30) * mix(mix(.3, 1., high30), 1.3 * uSea, surf30), surf30 > 0. ? 1.3 * surf30 * uSea * surf(vWorld.xz, swell30.y) : 0.);
  vec2 wash_ = surf30 > 0. ? surf30 * wash(vWorld.xz, swell30.y, level30) : vec2(0.);
  // Along the shore there is only as much foam as the waves can make there.
  float beat30 = smoothstep(0., .4, max(to30.z, to30.w));
  float shore30 = beat30 * smoothstep(.25, 1., chart30.g) * mix(.35, 1., uSea), grit30, foam30 = foamAt(vWorld.xz - wash_, uTime, broken30 + .7 * shore30, high30, away30, grit30);
  // The last of the water is a clear film that ends in tongues. Foam lies along it only where a wave has just run up.
  float wash30 = smoothstep(.15, .02, depth30 + .11 * crest30 + .24 * (grit30 - .5));
  if (depth30 < .1 && away30 < 160.) {
    float film30 = depth30 + .05 * (noise(vec3(q30 * 1.9, uTime * .15)) - .5);
    if (smoothstep(-.01, .07, film30) < turns(gl_FragCoord.xy)) discard;
  }
  if (wash30 > 0.) wash30 *= mix(.25, 1., smoothstep(.40, .66, noise(vec3(q30 * .16, uTime * .09)))) * mix(.8, 1., uSea);
  float break30 = beat30 * max(wash30, smoothstep(.12, .86, chart30.g) * (.72 + .28 * crest30));
  float fresh30 = smoothstep(.84, 1.33, break30 * .8 + .78 * grit30);
  foam30 = max(foam30, sqrt(fresh30) * (.4 + .55 * uSea));
  // Close by, foam is a net of bubbles that tears as it thins. Under it the water is pale with the air that was beaten into it.
  float beaten30 = foam30 * (1. - .7 * maw30), froth30 = 1.;
  if (foam30 > 0. && away30 < 70.) {
    vec2 run30 = q30 + .25 * vec2(sin(uTime * .5 + q30.y), cos(uTime * .4 + q30.x));
    float cell30 = min(abs(cloud(vec3(run30 * 2.6, uTime * .12)).r - .5), .75 * abs(cloud(vec3(run30 * 6.1 + 3., uTime * .2)).g - .5));
    float whole30 = smoothstep(25., 70., away30), close30 = smoothstep(26., 8., away30);
    // Thick foam is heaped up in bubbles of all sizes, and thin foam is a film between them.
    vec2 bubbles30 = close30 > 0. ? cloud(vec3(run30 * 15., uTime * .35)) * .6 + cloud(vec3(run30 * 37., uTime * .5)) * .4 : vec2(.5);
    float net30 = smoothstep(.05 + .30 * foam30, .16 * foam30, cell30 + close30 * .16 * (bubbles30.r - .5));
    foam30 *= mix(net30, 1., whole30);
    froth30 = mix(1., .52 + .75 * smoothstep(.25, .7, bubbles30.g) * (.6 + .5 * net30), close30);
    float heap30 = (.10 * foam30 + .035 * foam30 * bubbles30.g) * close30;
    vec3 a30 = dFdx(vWorld), b30 = dFdy(vWorld), p30 = cross(b30, bumpN), q_ = cross(bumpN, a30);
    float flat30 = dot(a30, p30);
    bumpN = normalize(abs(flat30) * bumpN - clamp(sign(flat30), -1., 1.) * (dFdx(heap30) * p30 + dFdy(heap30) * q_));
  }
  float shoal30 = smoothstep(2., 0., depth30);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.040, .120, .115), vec3(.105, .118, .082) * (.7 + .6 * grit30), smoothstep(.35, 1., shoal30)), shoal30 * .85);
  // The mud shows through where it is shallow.
  if (depth30 < 1.2 && near30 > 0.)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.058, .047, .032) * (.75 + .5 * noise(vec3(vWorld.xz * 3.1, 2.))), exp(-max(depth30, 0.) * 4.5) * near30 * .85);
  foam30 *= 1. - .6 * smoothstep(80., 400., away30);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .25, .26), .55 * beaten30 * smoothstep(120., 40., away30));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.68, .74, .75) * (.5 + .8 * grit30) * froth30 * (1. - .3 * maw30), foam30 * .9);
  roughHere = mix(mix(.10, .32, smoothstep(40., 500., away30)), .8, foam30); wetHere = mix(.7, .15, high30) * (1. - foam30);`;
