// Turns the table of surfaces into materials. They are three's standard material with textures laid on from three sides,
// weathering, and the light of the steam city.
import * as THREE from "three";
import { AIR, LAMPS } from "./air";
import { SURFACES } from "./surfaces";

const VERTEX_HEAD = /* glsl */ `
out vec3 vWorld; out vec3 vSpot; out vec3 vSpotNormal; out vec2 vCloth; flat out float vOne;
uniform float uTime, uLayer; uniform mat4 uArmsLens;
`;
const VERTEX_MOVE = /* glsl */ `
#ifdef RUNS // legs and arms swing from the hips and shoulders
  float beat = uTime * 10.5 + float(gl_InstanceID) * 1.9, stride = sin(beat) * sign(transformed.x);
  float back = max(0., -cos(beat) * sign(transformed.x)) * smoothstep(.55, .1, transformed.y); // the leg on its way forward bends
  float arm = step(.16, abs(transformed.x)) * smoothstep(1.45, 1., transformed.y) * step(.85, transformed.y);
  transformed.z += stride * (arm > 0. ? -.26 * arm : .46 * smoothstep(.95, .1, transformed.y)) + .3 * back;
  transformed.y += .035 * abs(cos(beat)) + .22 * back;
#endif
#ifdef FLAPS // washing on a line: free at the bottom, pinned at the top
  // The wind leans on it, and waves run down through the cloth towards the hem.
  float free = 1. - uv.y;
  transformed.z += free * free * (.22 + .16 * sin(uTime * 1.1 + position.x * .5)) + free * (sin(uTime * 3.4 + position.x * 1.3 - free * 3.) + .5 * sin(uTime * 6.3 + position.x * 2.9 - free * 5.)) * .11;
  transformed.y += free * free * .05 * sin(uTime * 3.4 + position.x * 1.3);
#endif
`;
const VERTEX_TAIL = /* glsl */ `
vec4 spot_ = vec4(transformed, 1.); vec3 turned_ = objectNormal;
vOne = 0.;
#ifdef USE_INSTANCING
  spot_ = instanceMatrix * spot_; turned_ = mat3(instanceMatrix) * turned_;
  vOne = fract(dot(instanceMatrix[3].xyz, vec3(.317, .731, .173)));
#endif
vWorld = (modelMatrix * spot_).xyz;
#ifdef OWN_SPACE // things that move carry their texture with them
  vSpot = position; vSpotNormal = normal;
#else
  vSpot = vWorld; vSpotNormal = mat3(modelMatrix) * turned_;
#endif
#ifdef USE_UV_
  vCloth = uv;
#endif
#ifdef HELD // Pim's own body is always in front of the world
  // The arms have a narrower lens of their own, and are drawn in front of the body.
  if (uLayer < .5) gl_Position = uArmsLens * mvPosition;
  gl_Position.z = mix(-gl_Position.w, gl_Position.z, .01) + uLayer * .02 * gl_Position.w;
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
layout(location = 1) out highp vec4 outData; // normal in the world (octahedral), how wet, and what it is: 1 world, 2 train, 3 the line, 4 Pim
in vec3 vWorld; in vec3 vSpot; in vec3 vSpotNormal; in vec2 vCloth; flat in float vOne;
uniform sampler2D uMap, uRelief, uRustMap;
uniform float uTile, uBump, uRust, uStain, uGlow, uWet, uRain, uLampPower, uLure; uniform vec2 uCatch; uniform vec3 uSun;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}];
${AIR}
vec2 oct(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); }
vec3 sides(vec3 n) { vec3 w = pow(abs(n), vec3(6.)); return w / (w.x + w.y + w.z); }
vec3 threeSides(sampler2D t, vec3 p, vec3 w) { return texture(t, p.zy).rgb * w.x + texture(t, p.xz).rgb * w.y + texture(t, p.xy).rgb * w.z; }

/** How high the sea stands at a spot, from 0 to 1. Every wave drags the next ones along, which sharpens the crests. */
float waves(vec2 p, float fine) {
  float turn, rate = .36, speed = 1., weight = 1., sum = 0., total = 0.;
  p += (vec2(noise(vec3(p * .12, 2.)), noise(vec3(p * .12, 9.))) - .5) * 4.; // no wave runs straight for long
  for (int i = 0; i < 15; i++) {
    turn = 2.25 + (.25 + .15 * float(i)) * sin(float(i) * 2.4);
    vec2 way = vec2(sin(turn), cos(turn)); float x = dot(way, p) * rate + uTime * speed, crest = exp(sin(x) - 1.);
    p -= way * crest * cos(x) * weight * .9 / rate * .35;
    sum += crest * weight; total += weight;
    weight *= mix(.62, .84, fine); rate *= 1.29; speed *= 1.09;
  }
  return sum / total;
}

/** A lit room behind a window, seen at the right depth. Some have a curtain, some have someone in them. */
vec3 room(vec2 at, vec3 view, float h) {
  vec2 deep = at + view.xy / max(.35, abs(view.z)) * .5;
  vec3 lamp = mix(vec3(1., .42, .11), vec3(1., .62, .30), fract(h * 7.3));
  float light = .35 + .85 * smoothstep(1.3, .1, length(deep - vec2(fract(h * 31.) - .5, .55)));
  float shelf = step(fract(deep.y * 1.7 + h), .06) * step(.4, fract(h * 13.));
  vec2 who = deep - vec2((fract(h * 17.) - .5) * .8, -.35);
  float person = min(length(who * vec2(1., .85)) - .17, max(abs(who.x) - .27 + max(0., who.y + .42) * .5, who.y + .16));
  float there = step(.55, fract(h * 23.)) * smoothstep(.02, -.02, person);
  float curtain = smoothstep(.02, .0, abs(abs(at.x) - .62) - .16 * fract(h * 41.)) * (.7 + .3 * sin(at.x * 60.));
  return lamp * light * (1. - .6 * shelf) * (1. - .88 * there) * (1. - .45 * curtain);
}
`;

const COLOR = /* glsl */ `
vec3 flatN = normalize(vSpotNormal), tone = vec3(1.);
#ifndef FLAT_SHADED
  if (!gl_FrontFacing) flatN = -flatN;
#endif
vec3 worldFlat = normalize(inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), viewMatrix));
vec3 w3 = sides(flatN), spot = vSpot / uTile;
vec4 relief = vec4(.5, .5, .5, 1.);
float lift = 0., glowing = uGlow, wetHere = 0., standing = 0.;
#ifdef MAPPED
  tone = threeSides(uMap, spot, w3) * 4.;
#endif
diffuseColor.rgb *= tone;
float roughTone = 0.;
vec3 bumpN = flatN;
#ifdef MAPPED
  {
    vec3 rx = texture(uRelief, spot.zy).rgb, ry = texture(uRelief, spot.xz).rgb, rz = texture(uRelief, spot.xy).rgb;
    roughTone = (rx.b * w3.x + ry.b * w3.y + rz.b * w3.z - .6) * .6;
    vec2 tx = (rx.rg * 2. - 1.) * uBump, ty = (ry.rg * 2. - 1.) * uBump, tz = (rz.rg * 2. - 1.) * uBump;
    bumpN = normalize(flatN + vec3(0., tx.y, tx.x) * w3.x + vec3(ty.x, 0., ty.y) * w3.y + vec3(tz.x, tz.y, 0.) * w3.z);
  }
#endif
float roughHere = roughness + roughTone, metalHere = metalness;
vec3 glowColor = diffuse;

// Age: broad patches, streaks that run down from ledges, and rust where paint has let go.
#ifndef HELD
  float along = abs(flatN.x) > abs(flatN.z) ? vSpot.z : vSpot.x;
#if KIND < 20
  float patches = fbm(vSpot * .23 + 3.);
  diffuseColor.rgb *= mix(1., .62 + .76 * patches, .65);
  float upright = 1. - smoothstep(.3, .7, abs(flatN.y));
  float streak = noise(vec3(along * 2.3, vSpot.y * .11, 5.)) * .6 + noise(vec3(along * 7., vSpot.y * .3, 9.)) * .4;
  diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .40, .37), smoothstep(.46, .78, streak) * upright * uStain);
#endif
#endif
#ifdef RUSTS
  float gone = smoothstep(.66, .74, fbm(vSpot * 3.4 + 11.) * .6 + noise(vSpot * .7 + 5.) * .4 + .16 * (texture(uRustMap, spot.xy * .7 + spot.zz).r - .3) + uRust * .12) * .8;
  vec3 rust = threeSides(uRustMap, vSpot / 1.7, w3) * 4. * vec3(.115, .058, .034);
  diffuseColor.rgb = mix(diffuseColor.rgb, rust, gone); roughHere = mix(roughHere, .88, gone); metalHere *= 1. - gone;
#endif

#if KIND == 1 // a window, sometimes with a light on inside
  float h1 = hash(vec3(floor(vSpot.xz * .7 + .5), 3.) + vOne * 91.);
  vec2 pane = vec2(fract((abs(flatN.x) > .5 ? vSpot.z : vSpot.x) / 1.7 + .5), fract(vSpot.y / 2.1 + .4)) * 2. - 1.;
  float on1 = step(1. - uGlow, h1);
  glowColor = room(pane * .85, normalize(cameraPosition - vWorld), fract(h1 * 57.)); glowing = on1 * (.5 + 1.3 * fract(h1 * 131.));
  diffuseColor.rgb = vec3(.015, .018, .02);
#elif KIND == 2 // a wall of windows for buildings far away, drawn at the right size for its floors
  if (abs(flatN.y) < .5) {
    // Some houses have single windows, some have narrow ones close together, and workshops have wide ones.
    float kind2 = fract(vOne * 17.);
    vec2 cell = vec2(kind2 < .4 ? 3. : kind2 < .7 ? 1.5 : 6., 3.2), pane2 = kind2 < .4 ? vec2(.62, .85) : kind2 < .7 ? vec2(.38, 1.05) : vec2(2.3, .9);
    vec2 f = vec2(along, vSpot.y), k = floor(f / cell), r = (fract(f / cell) - .5) * cell;
    float side2 = floor(dot(vSpot, abs(flatN)) * .2), h2 = hash(vec3(k, side2));
    // Every column has its own width and place, every floor its own height, and here and there the wall is blank.
    float column2 = hash(vec3(k.x, side2, vOne * 90.)), floor2 = hash(vec3(k.y, 9., vOne * 90.));
    pane2 *= vec2(mix(.62, 1.1, fract(column2 * 7.)), mix(.68, 1.08, floor2)); r.x -= (fract(column2 * 13.) - .5) * (cell.x - pane2.x * 2. - .5) * .6;
    pane2 *= step(.2, column2); diffuseColor.rgb *= mix(.6, 1.15, fract(vOne * 61.));
    diffuseColor.rgb *= 1. + .4 * smoothstep(.16, .1, abs(r.y + 1.5)) * step(fract(floor2 * 5.), .35);
    float hole = pane2.x < .1 ? 1. : max(abs(r.x) - pane2.x, abs(r.y - .1) - pane2.y), ledge = smoothstep(.12, .08, abs(r.y + .17 + pane2.y)) * step(abs(r.x), pane2.x + .23) * step(.1, pane2.x);
    float inside = smoothstep(.02, -.02, hole), rim = smoothstep(.16, .10, hole) - inside;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35, max(rim, ledge));
    diffuseColor.rgb *= 1. - .35 * smoothstep(.0, -.5, r.y + .9) * (1. - inside);
    vec2 bars = smoothstep(vec2(.03), vec2(.05), abs(vec2(kind2 < .7 ? r.x : (fract(r.x / .66 + .5) - .5) * .66, r.y - .35)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .022, .026), inside); roughHere = mix(roughHere, .12, inside);
    // Some houses are awake and some sleep, and a blind may be half down.
    float on = step(mix(.9, .6, fract(vOne * 43.)), h2) * inside * bars.x * bars.y, own2 = fract(h2 * 71.);
    on *= mix(.35, 1., own2) * mix(1., .3, step(.45, fract(h2 * 37.)) * smoothstep(-.02, .02, r.y - .1 - pane2.y * (fract(h2 * 113.) * 1.6 - .8)));
    glowColor = room(vec2(kind2 < .7 ? r.x : (fract(r.x / 2. + .5) - .5) * 2., r.y - .1), normalize(cameraPosition - vWorld), h2); glowing = on * 1.9;
    bumpN = normalize(mix(bumpN, flatN, inside));
  }
#elif KIND == 3 // thin amber glass on a lattice, lit through from behind
  vec2 g3 = abs(fract(vec2(vCloth.x * 45., vCloth.y * 9.)) - .5);
  float bar = max(smoothstep(.44, .47, g3.x) * smoothstep(.05, .3, vCloth.y), smoothstep(.45, .475, g3.y));
  float pane3 = hash(vec3(floor(vec2(vCloth.x * 45., vCloth.y * 9.)), vOne * 50.));
  diffuseColor.rgb = mix(diffuseColor.rgb * (.30 + .30 * pane3) * mix(.7, 1.15, fbm(vWorld * .4)), vec3(.05), bar);
  roughHere = mix(.18, .6, bar);
#elif KIND == 4 // a football pitch: mown bands and painted lines
  if (flatN.y > .5) {
    float blade = noise(vSpot * vec3(38., 1., 38.)) * .5 + noise(vSpot * vec3(9., 1., 9.)) * .5;
    diffuseColor.rgb *= mix(.82, 1.05, step(.5, fract(vSpot.x / 5.2 + .5))) * (.6 + .7 * blade);
    vec2 p = vSpot.xz - vec2(0., -84.);
    float line = min(abs(abs(p.x) - 11.4), abs(abs(p.y) - 15.6));
    line = max(abs(p.x) - 11.4, abs(p.y) - 15.6) > .1 ? 9. : min(min(line, abs(p.x)), abs(length(p) - 4.));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55), smoothstep(.07, .04, line) * smoothstep(.2, .5, blade));
  }
#elif KIND == 5 || KIND == 8 // open water, and pools with light in them
  vec2 roll = vec2(0.);
  for (int i = 0; i < 3; i++) { float s = KIND == 5 ? .12 * exp2(float(i) * 1.6) : .9 * exp2(float(i)); vec3 q = vec3(vWorld.xz * s, uTime * (.35 + .2 * float(i))); roll += (vec2(noise(q), noise(q + 31.)) - .5) / (1. + float(i)); }
  bumpN = normalize(vec3(roll.x, KIND == 5 ? 4.5 : 6., roll.y));
  roughHere = KIND == 5 ? mix(.06, .3, smoothstep(60., 700., length(vViewPosition))) : .05; wetHere = KIND == 5 ? .8 : .5;
  #if KIND == 8
    float caustic = abs(noise(vWorld * 1.6 + vec3(uTime * .6, 0., uTime * .4)) - .5);
    glowColor = vec3(.05, .42, .42) * (1. + 2.5 * smoothstep(.07, .0, caustic)); glowing = .8;
  #endif
#elif KIND == 6 // printed cloth: a harlequin of cream and ink
  vec2 g6 = fract(vCloth) - .5;
  float diamond = smoothstep(.485, .515, abs(g6.x) + abs(g6.y));
  diffuseColor.rgb = mix(vec3(.56, .49, .38), vec3(.024, .021, .032), diamond) * tone;
#elif KIND == 7 // leaves, cut out of cards
  vec2 q7 = vCloth * 3.; float leafed = 0.; vec2 rib = vec2(0.);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 c7 = floor(q7) + vec2(x, y); if (any(lessThan(c7, vec2(0.))) || any(greaterThan(c7, vec2(2.)))) continue;
    float h7 = hash(vec3(c7, floor(vSpot.x * .3) + vOne * 9.)), a7 = h7 * 6.28318;
    vec2 d7 = mat2(cos(a7), sin(a7), -sin(a7), cos(a7)) * (q7 - c7 - .5 - (vec2(fract(h7 * 13.), fract(h7 * 29.)) - .5) * .5);
    float in7 = 1. - length(vec2(d7.x / .66, d7.y / (.30 * (1. - .5 * d7.x))));
    if (in7 > 0.) { leafed = 1.; rib = vec2(d7.y, h7); }
  }
  if (leafed < .5) discard;
  diffuseColor.rgb *= .55 + .8 * rib.y + .25 * smoothstep(.03, .0, abs(rib.x));
  bumpN = normalize(flatN + vec3(rib.x * 2., .4, rib.x));
#elif KIND == 9 // into a workshop: a row of lamps, columns and flywheels in warm haze
  vec3 to9 = normalize(cameraPosition - vWorld);
  vec2 slant9 = vec2(abs(flatN.x) > abs(flatN.z) ? to9.z : to9.x, to9.y) / max(.3, abs(dot(to9, flatN)));
  // What is close stands dark against the lamps and the haze further in.
  vec2 at9 = vec2(vCloth.x, 1. - vCloth.y), near9 = at9 - slant9 * 1.6, far9 = at9 - slant9 * 6.;
  vec2 lamp9 = vec2((fract(far9.x / 3.5) - .5) * 3.5, far9.y - 6.6);
  float glow9 = smoothstep(.34, .22, length(lamp9)) * 2.2 + exp(-.75 * length(lamp9 * vec2(1., .8))) * .8;
  float haze9 = (.10 + .16 * smoothstep(0., 7., far9.y)) * (.5 + noise(vec3(far9 * .5, 4.)));
  haze9 *= 1. - .6 * smoothstep(.12, .06, abs(abs(fract(far9.x / 3.5) - .5) - .5) * 3.5);
  float house9 = floor(vOne * 97.), x9 = near9.x;
  vec2 hub9 = vec2(x9 - (hash(vec3(house9, 3., 1.)) - .5) * 1.6, near9.y - 2.9);
  float wheel9 = length(hub9), spoke9 = abs(sin(atan(hub9.y, hub9.x) * 3. + house9)) * wheel9;
  float dark9 = max(smoothstep(.2, .14, abs(wheel9 - 1.55)), step(wheel9, 1.55) * max(smoothstep(.13, .07, spoke9), step(wheel9, .3)));
  dark9 = max(dark9, smoothstep(.12, .06, abs(near9.y - 1.9 - .5 * hash(vec3(floor(near9.x / .8), 1., house9)))) * step(1.7, abs(hub9.x)));
  dark9 = max(dark9, step(near9.y, 1.9 + .5 * hash(vec3(floor(near9.x / .8), 1., house9))) * step(1.7, abs(hub9.x)));
  dark9 = max(dark9, smoothstep(.13, .08, abs(near9.y - 7.)));
  glowColor = mix(vec3(1., .40, .10), vec3(1., .64, .32), clamp(glow9, 0., 1.));
  glowing = (haze9 + glow9) * (1. - .9 * dark9) * (.85 + .25 * hash(floor(vSpot / .63)));
  diffuseColor.rgb = vec3(.015, .018, .02);
#elif KIND == 10 // a net. Far away its cords thin out instead of flickering.
  vec2 g10 = vec2(along + vSpot.y, along - vSpot.y) / .19, wide10 = max(fwidth(g10), vec2(1e-4)), cord10 = max(vec2(.08), wide10);
  vec2 on10 = smoothstep(cord10, cord10 * .5, abs(fract(g10) - .5)) * (.08 / cord10);
  if (max(on10.x, on10.y) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#elif KIND == 11 // painted, printed or stained onto something else. Soft edges thin out in a fine grain.
  vec4 mark11 = texture(uMap, vCloth);
  if (mark11.a < .12 + .76 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
  diffuseColor.rgb = mark11.rgb * .8;
#elif KIND == 12
  float tint12 = fract(vOne * 7.) * 5.;
  diffuseColor.rgb *= tint12 < 1.5 ? vec3(1.08, 1.03, .95) : tint12 < 2.5 ? vec3(1.18, .92, .62) : tint12 < 3.3 ? vec3(1.10, .74, .62) : tint12 < 4. ? vec3(.74, .92, .84) : vec3(.8);
#elif KIND == 17 // the open sea in the evening: long swells with thin lines of foam. In a basin, where the tile is small, only ripples.
  float away17 = length(vViewPosition), fine17 = smoothstep(260., 20., away17), step17 = .06 + away17 * .0025, open17 = step(.9, uTile);
  vec2 at17 = vWorld.xz / uTile;
  // It comes on near the weir, and leaves the rest of the estuary its plain water.
  float near17 = smoothstep(4., 20., cameraPosition.x) * smoothstep(-425., -440., cameraPosition.z);
  if (open17 * (1. - near17) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
  float high17 = waves(at17, fine17), rise17 = 7. * uTile;
  vec2 slant17 = (vec2(waves(at17 + vec2(step17, 0.), fine17), waves(at17 + vec2(0., step17), fine17)) - high17) * rise17 / (step17 * uTile);
  bumpN = normalize(vec3(-slant17.x, 1.7 + 2. * smoothstep(60., 600., away17) + 3. * (1. - open17), -slant17.y));
  diffuseColor.rgb = mix(vec3(.022, .10, .135), vec3(.035, .19, .225), smoothstep(.2, .66, high17)) * mix(.75, 1., open17);
  // Foam is drawn out into thin, broken lines, and gathers under the falls.
  vec2 drift17 = vWorld.xz + (vec2(noise(vec3(vWorld.xz * .11, uTime * .05)), noise(vec3(vWorld.zx * .11, 7. + uTime * .05))) - .5) * 16.;
  float web17 = min(abs(noise(vec3(drift17 * .085, uTime * .03)) - .5), .02 + .7 * abs(noise(vec3(drift17 * .19, 5. + uTime * .04)) - .5)), lace17 = noise(vec3(vWorld.xz * 1.7, uTime * .3)) * .6 + noise(vec3(vWorld.xz * 5., uTime * .5)) * .4;
  float foam17 = smoothstep(.045, .0, web17 - (lace17 - .5) * .1) * smoothstep(.24, .44, lace17 + (noise(vec3(vWorld.xz * .05, 3.)) - .5) * .7 + (high17 - .4) * .4) * open17;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .95, 1.), foam17 * .9);
  roughHere = mix(mix(.12, .3, smoothstep(50., 600., away17)), .8, foam17); wetHere = .3 * (1. - open17);
#elif KIND == 18 // concrete that the spray keeps wet. vCloth.x is how far along the path a spot is, and vCloth.y how far across.
  float level18 = smoothstep(.6, .9, flatN.y);
  float film18 = fbm(vec3(vCloth.x * .42, vCloth.y * 1.1, 1.)) + .22 * (noise(vec3(vCloth * 4.3, 6.)) - .5) - .05 * smoothstep(1.4, .2, abs(vCloth.y));
  film18 = smoothstep(.38, .52, film18);
  float bay18 = abs(fract(vCloth.x / 6.) - .5) * 6., seam18 = smoothstep(2.955, 2.975, bay18), form18 = abs(fract(vCloth.x / 1.5) - .5) * 1.5;
  vec3 dry18 = diffuseColor.rgb;
  diffuseColor.rgb *= mix(mix(1.15, 1., level18), .5, film18 * level18) * (1. - .8 * seam18 * level18) * (1. - .35 * smoothstep(.72, .745, form18) * (1. - level18));
  // A few yellow leaves have stuck to the wet floor along its edges.
  vec2 cell18 = vCloth * 4.2; float leaf18 = hash(vec3(floor(cell18), 5.)), spin18 = leaf18 * 700.;
  vec2 at18 = mat2(cos(spin18), sin(spin18), -sin(spin18), cos(spin18)) * (fract(cell18) - .5);
  float fallen18 = level18 * step(mix(.985, .84, smoothstep(1.5, 2.4, abs(vCloth.y))), leaf18) * smoothstep(.02, -.02, length(at18 * vec2(1., 2.1 + 2. * abs(at18.x))) - .27);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.42, .22, .03), vec3(.2, .11, .03), fract(leaf18 * 91.)), fallen18); film18 *= 1. - fallen18;
  // Algae follow the water down the wall, and the tide leaves a green band at its foot.
  float weed18 = (1. - level18) * smoothstep(-18.5, -23.5, vWorld.y + 6. * (noise(vec3(vCloth.x * .5, 3., vWorld.y * .12)) - .5) + 3. * (noise(vec3(vCloth.x * 2.6, vWorld.y * .3, 1.)) - .5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .05, .012) * (.6 + dry18 * 3.), weed18 * .85);
  roughHere = mix(roughHere, mix(.6, .13, film18), level18);
  // The low sun lies in the film of water.
  vec3 ray18 = normalize(vWorld - cameraPosition);
  float grazing18 = pow(1. - max(0., -dot(ray18, flatN)), 4.), towards18 = max(0., dot(normalize(ray18.xz), normalize(uSun.xz)));
  glowColor = uSunColor; glowing = level18 * film18 * grazing18 * towards18 * towards18 * 3. * min(1.6, tone.g * tone.g) * smoothstep(.38, .8, noise(vec3(vCloth.x * .5, vCloth.y * 1.1, 4.)) * .3 + noise(vec3(vCloth.x * 1.6, vCloth.y * 7., 2.)) * .35 + noise(vec3(vCloth.x * 6., vCloth.y * 26., 8.)) * .35) * sunThrough(vWorld, uSun);
#elif KIND == 20 // a hillside. vCloth.x says how open the spot is to the sky, and vCloth.y is half the woods on it, 1 on a far shore, or -1 on bare rock.
  float far20 = step(.75, vCloth.y), steep20 = 1. - flatN.y + .28 * step(vCloth.y, -.5), broad20 = fbm(vSpot * .031 + 4.), tuft20 = noise(vSpot * vec3(.9, .5, .9)) * .6 + noise(vSpot * vec3(2.7, 1.2, 2.7)) * .4;
  float shore20 = smoothstep(-19., -25., vSpot.y + 5. * broad20) * step(vSpot.z, -470.);
  float rock20 = max(smoothstep(.30, .46, steep20 + (noise(vSpot * .2) - .5) * .4) * (1. - far20), shore20);
  vec3 stone20 = diffuseColor.rgb, green20 = vec3(0.);
  if (rock20 > .01) {
    stone20 *= mix(vec3(1.), vec3(1.12, .98, .80), smoothstep(.5, .75, broad20)) * (.7 + .6 * noise(vSpot * vec3(.16, .5, .16)));
    stone20 *= 1. - .7 * smoothstep(.08, .0, abs(noise(vSpot * vec3(.21, .07, .21) + 3.) - .5)) - .35 * smoothstep(.06, .0, abs(noise(vSpot * vec3(.5, .9, .5) + 8.) - .5));
    stone20 *= mix(1., .38, smoothstep(-25.2, -26.4, vSpot.y) * step(vSpot.z, -470.)); // the tide keeps it dark
  }
  if (far20 > .5) green20 = vec3(.045, .055, .028) * (.6 + 1.5 * smoothstep(.42, .6, fbm(vSpot * .02))); // on a far shore, woods are only a change of tone
  else if (rock20 < .99) {
    green20 = mix(vec3(.046, .056, .018), vec3(.115, .105, .042), smoothstep(.44, .68, broad20 + (tuft20 - .5) * .35)) * (.55 + .9 * tuft20);
    green20 *= mix(1., .55, smoothstep(.56, .66, noise(vSpot * vec3(.42, .3, .42) + 21.))) * mix(1., .62, min(1., vCloth.y * 2.)); // low scrub, and shade under the trees
  }
  diffuseColor.rgb = mix(green20, stone20, rock20) * mix(.35, 1.15, vCloth.x);
  bumpN = normalize(mix(flatN + (vec3(tuft20, 0., broad20) - .5) * .7 * (1. - far20), bumpN, rock20));
#elif KIND == 21 // foliage seen from afar. Leaves gather in clumps with shade between them, and break up the edge.
  float clump21 = noise(vSpot * 1.15), spray21 = noise(vSpot * 3.1 + 5.), away21 = length(vViewPosition);
  float leaf21 = away21 > 220. ? .5 : mix(noise(vSpot * 6.5), .5, smoothstep(90., 220., away21)), tuft21 = clump21 * .36 + spray21 * .34 + leaf21 * .3;
  if (abs(dot(worldFlat, normalize(cameraPosition - vWorld))) < (tuft21 - .3) * .95) discard;
  float tree21 = fract(vOne * 23.);
  diffuseColor.rgb *= mix(vec3(.72, .9, .85), vec3(1.45, 1.22, .75), tree21 * tree21) * (.12 + 1.75 * tuft21) * mix(.32, 1.12, smoothstep(-.7, .75, flatN.y));
  bumpN = normalize(flatN + (vec3(spray21, leaf21, clump21) - .5) * 1.9);
#endif

#ifdef CATCH // the rail Pom looks at catches the light
  glowColor = vec3(1., .55, .22); glowing += smoothstep(9., 0., distance(vWorld.xz, uCatch)) * uLure * .9;
#endif

// Rain darkens, smooths, and stands in the low spots.
#if KIND != 5 && KIND != 8 && KIND != 17
  float level = smoothstep(.75, .97, flatN.y);
  #ifdef HELD
    diffuseColor.rgb *= mix(1., .78, uWet); roughHere = mix(roughHere, roughHere * .55, uWet);
  #else
  #if KIND == 18
    float puddle = level * film18 * .8;
  #else
    float puddle = level * smoothstep(.50, .62, fbm(vec3(vWorld.xz * .21, 2.)) + (uWet - .5) * .1);
  #endif
    float damp = uWet * mix(.55, 1., level);
    diffuseColor.rgb *= mix(1., .55, damp * (1. - metalHere) * step(KIND == 18 ? 0. : glowing, .01));
    roughHere = mix(roughHere, roughHere * .6, damp);
    standing = KIND == 4 || KIND == 7 || KIND >= 20 ? 0. : puddle * smoothstep(.05, .6, uWet);
    roughHere = mix(roughHere, .05, standing);
    bumpN = normalize(mix(bumpN, flatN, standing * .92));
    // Drops ring out where water stands.
    vec2 cell_ = vWorld.xz * 3.1; vec2 id_ = floor(cell_); float h_ = hash(vec3(id_, 4.)), age_ = fract(uTime * 1.3 + h_ * 7.);
    float ring_ = length(fract(cell_) - .5) - age_ * .45;
    bumpN = normalize(bumpN + vec3(1., 0., 1.) * sin(ring_ * 60.) * smoothstep(.06, .0, abs(ring_)) * (1. - age_) * .12 * uRain * level * step(.4, h_));
    wetHere = KIND == 4 || KIND == 7 || KIND >= 20 ? 0. : level * uWet * mix(.12, 1., standing);
  #endif
#endif
`;

/** The nearest lamps light the scene through the same equations as everything else. */
const LAMPLIGHT = /* glsl */ `
for (int i = 0; i < ${LAMPS}; i++) {
  vec3 to = uLamp[i].xyz - vWorld; float d2 = dot(to, to), reach = uLamp[i].w;
  if (d2 > reach * reach) continue;
  float fall = 1. - d2 / (reach * reach);
  directLight.direction = normalize((viewMatrix * vec4(to, 0.)).xyz);
  directLight.color = uLampColor[i] * uLampPower * fall * fall * 26. / (d2 + 1.6);
  directLight.visible = true;
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
}
`;

/** The light of the sky, on its way from one weather to the next. */
const TWO_SKIES = `
uniform samplerCube uNextLight; uniform float uBlend;
vec4 skies(samplerCube now, vec3 d, float blur) {
  vec4 light = uBlend < 1. ? textureLod(now, d, blur) : vec4(0.);
  return uBlend > 0. ? mix(light, textureLod(uNextLight, d, blur), uBlend) : light;
}
${THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll("textureLod( envMap,", "skies( envMap,")}`;

const SKY_SHARE = /* glsl */ `
float open_ = skyOpen(vWorld.y);
#ifndef HELD
  open_ *= mix(.55, 1., smoothstep(-1., .6, worldFlat.y)); // undersides see little of the sky
#endif
irradiance *= open_; radiance *= open_ * open_;
#if KIND == 17
  // The backs of the waves hide most of the pale sky near the horizon, and each glint of the sun stays small.
  radiance = mix(radiance, vec3(dot(radiance, vec3(.33))) * vec3(.68, .98, 1.), .6) * .72;
  // The gold lies in a path below the sun.
  float under17 = pow(max(0., dot(normalize(vWorld.xz - cameraPosition.xz), normalize(uSun.xz))), 70.);
  reflectedLight.directSpecular *= mix(.12, 1.8, under17) * vec3(4.4, 2.7, .85) / (1. + 2.6 * dot(reflectedLight.directSpecular, vec3(.33)));
#elif KIND == 18
  reflectedLight.directSpecular /= 1. + 1.4 * dot(reflectedLight.directSpecular, vec3(.33));
#endif
#if KIND == 21
  // Leaves at the edge of a crown glow when the sun stands behind them.
  reflectedLight.directDiffuse += diffuseColor.rgb * uSunColor * sunThrough(vWorld, uSun) * pow(max(0., dot(normalize(vWorld - cameraPosition), uSun)), 4.) * smoothstep(-.3, .8, worldFlat.y) * .3;
#endif
#if KIND == 3
  // The sun comes through the glass as color.
  float through = pow(max(0., dot(normalize(vWorld - cameraPosition), uSun)), 3.) * .8 + .2;
  reflectedLight.directDiffuse += diffuseColor.rgb * (1. - bar) * through * 2.2 * sunThrough(vWorld, uSun) * uSunColor;
#endif
#ifdef FLAPS
  // Sun on the far side shines through the cloth, less where a fold lies double.
  float thin = .55 + .45 * abs(normal.z);
  reflectedLight.directDiffuse += pow(diffuseColor.rgb, vec3(.8)) * thin * uSunColor * sunThrough(vWorld, uSun) * max(0., -dot(inverseTransformDirection(normal, viewMatrix), uSun)) * .42;
#endif
`;

const vec4s = () => Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 0.001));
export const shared = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Vector3() },
  uSteam: { value: 0 },
  /** How far the weather has come on its way to the next, and the light of that next sky. */
  uBlend: { value: 0 },
  uNextLight: { value: null as THREE.Texture | null },
  uHaze: { value: 0 },
  uRift: { value: new THREE.Vector4(0, 0, 0, 1) },
  uWet: { value: 0 },
  uRain: { value: 0 },
  uLamp: { value: vec4s() },
  uLampColor: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
  uLampPower: { value: 1 },
  uPom: { value: new THREE.Vector3() },
  /** Where the left palm touches the world, and how firmly. */
  uPalm: { value: new THREE.Vector4() },
  /** Where Pom would catch, and how surely. */
  uCatch: { value: new THREE.Vector2() },
  uLure: { value: 0 },
  uArmsLens: { value: new THREE.Matrix4() },
};

const loader = new THREE.TextureLoader();
const textures = new Map<string, THREE.Texture>();
const loading: Promise<unknown>[] = [];
export function texture(name: string, colors: boolean) {
  const known = textures.get(name);
  if (known) return known;
  let done = () => {};
  loading.push(new Promise<void>((ready) => (done = ready)));
  const made = loader.load(`./textures/${name}.avif`, done, undefined, () => {
    console.error(`Texture ${name} is missing`);
    done();
  });
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.anisotropy = 8;
  made.colorSpace = colors ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  textures.set(name, made);
  return made;
}
export const texturesLoaded = () => Promise.all(loading);

const KINDS = { room: 1, facade: 2, petal: 3, pitch: 4, water: 5, harlequin: 6, leaf: 7, pool: 8, hall: 9, net: 10, mark: 11, stucco: 12, swell: 17, wet: 18, slope: 20, canopy: 21 };
/** Pom's face is glazed, though the model calls it cream like cloth. */
const HELD_NAMES: Record<string, string> = { cream: "mask", ceramic: "mask" };

type Options = { held?: boolean; line?: boolean; grain?: number; flaps?: boolean; catch?: boolean; rides?: boolean; runs?: boolean; own?: boolean };
export function paint(name: string, options: Options = {}) {
  const surface = SURFACES[(options.held && HELD_NAMES[name]) || name];
  if (!surface) throw new Error(`No surface called ${name}`);
  const { color, map, tile = 1, rough = 0.8, metal = 0, bump = 1, rust = 0, stain = 0, glow = 0, kind } = surface;
  const material = new THREE.MeshStandardMaterial({ name, color, roughness: rough, metalness: metal, side: kind === "slope" || kind === "canopy" ? THREE.FrontSide : THREE.DoubleSide });
  Object.assign(material.defines!, {
    KIND: kind ? KINDS[kind] : 0,
    THING: options.held ? 4 : options.line ? 3 : options.rides ? 2 : 1,
    ...(map && kind !== "mark" && { MAPPED: "" }),
    ...(rust && { RUSTS: "" }),
    ...((kind === "harlequin" || kind === "petal" || kind === "leaf" || kind === "hall" || kind === "mark" || kind === "slope" || kind === "wet") && { USE_UV_: "" }),
    ...((options.held || options.rides || options.runs || options.flaps || options.own) && { OWN_SPACE: "" }),
    ...(options.held && { HELD: "" }),
    ...(options.flaps && { FLAPS: "" }),
    ...(options.catch && { CATCH: "" }),
    ...(options.runs && { RUNS: "" }),
  });
  const own = {
    uMap: { value: map ? texture(map, true) : null },
    uRelief: { value: map && kind !== "mark" ? texture(`${map}-relief`, false) : null },
    uRustMap: { value: rust ? texture("rust", true) : null },
    uTile: { value: tile },
    uBump: { value: bump },
    uRust: { value: rust },
    uStain: { value: stain },
    // Lamps in a train are seen from close by, so they burn lower.
    uGlow: { value: options.rides ? glow * 0.3 : glow },
    uLayer: { value: 0 },
  };
  material.userData.uLayer = own.uLayer;
  // Marks lie flat on what they are painted on.
  if (kind === "mark") Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <skinning_vertex>", `#include <skinning_vertex>\n${VERTEX_MOVE}`).replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>\n${VERTEX_TAIL}`);
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace("getSunLightInfo( sunLight, directLight );", "getSunLightInfo( sunLight, directLight );\n directLight.color *= sunThrough(vWorld, uSun);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunColor;\n${FRAGMENT_HEAD}`)
      .replace("#include <envmap_physical_pars_fragment>", TWO_SKIES)
      .replace("#include <map_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughHere, .04, 1.);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalHere;")
      // The bump is worked out in the space of the texture and added to the smooth normal.
      .replace("#include <normal_fragment_maps>", BUMP)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = glowColor * glowing;")
      .replace("#include <lights_fragment_begin>", `${lights}\n${LAMPLIGHT}`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>\n${SKY_SHARE}`)
      .replace("#include <dithering_fragment>", "outData = vec4(oct(inverseTransformDirection(normal, viewMatrix)), wetHere, float(THING));");
  };
  material.customProgramCacheKey = () => JSON.stringify(material.defines);
  return material;
}

const BUMP = /* glsl */ `
#ifdef OWN_SPACE
  // Carry the change in the normal over from the model's own space.
  vec3 change = bumpN - flatN;
  vec3 a_ = dFdx(vSpot), b_ = dFdy(vSpot), p_ = dFdx(-vViewPosition), q_ = dFdy(-vViewPosition);
  float aa = dot(a_, a_), bb = dot(b_, b_), ab = dot(a_, b_), det_ = max(1e-12, aa * bb - ab * ab);
  vec2 k_ = vec2(dot(change, a_), dot(change, b_));
  vec2 s_ = vec2(bb * k_.x - ab * k_.y, aa * k_.y - ab * k_.x) / det_;
  normal = normalize(normal + p_ * s_.x + q_ * s_.y);
#else
  normal = normalize(normal + (viewMatrix * vec4(bumpN - flatN, 0.)).xyz);
#endif
`;

/** Repaints every mesh in a loaded model. */
export function repaint(root: THREE.Object3D, options: Options = {}) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.material = paint((node.material as THREE.Material).name, { own: true, ...options });
    node.frustumCulled = false;
    node.receiveShadow = true;
  });
  return root;
}
