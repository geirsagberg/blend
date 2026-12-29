export const WINDOWS = /* glsl */ `#elif KIND == 1 // a window, sometimes with a light on inside
  float h1 = hash(vec3(floor(vSpot.xz * .7 + .5), 3.) + vOne * 91.);
  vec2 pane = vec2(fract(along / 1.7 + .5), fract(vSpot.y / 2.1 + .4)) * 2. - 1.;
  float on1 = step(1. - uGlow, h1);
  glowColor = room(pane * .85, slantOn(along, worldFlat), fract(h1 * 57.)); glowColor *= uWindows; glowing = on1 * (.5 + 1.3 * fract(h1 * 131.));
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
    glowColor = room(vec2(kind2 < .7 ? r.x : (fract(r.x / 2. + .5) - .5) * 2., r.y - .1), slantOn(along, worldFlat), h2) * uWindows; glowing = on * 1.9;
    bumpN = normalize(mix(bumpN, flatN, inside));
  }
#elif KIND == 3 // thin amber glass on a lattice, lit through from behind
  vec2 g3 = abs(fract(vec2(vCloth.x * 45., vCloth.y * 9.)) - .5);
  float bar = max(smoothstep(.44, .47, g3.x) * smoothstep(.05, .3, vCloth.y), smoothstep(.45, .475, g3.y));
  float pane3 = hash(vec3(floor(vec2(vCloth.x * 45., vCloth.y * 9.)), vOne * 50.));
  diffuseColor.rgb = mix(diffuseColor.rgb * (.30 + .30 * pane3) * mix(.7, 1.15, fbm(vWorld * .4)), vec3(.05), bar);
  roughHere = mix(.18, .6, bar);
  leading = bar;`;

export const HALL = /* glsl */ `#elif KIND == 9 // into a workshop: a row of lamps, columns and flywheels in warm haze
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
  diffuseColor.rgb = vec3(.015, .018, .02);`;

export const LAMPLIT = /* glsl */ `#elif KIND == 16 // in a room with a lamp. The first texture coordinate says how much of its light falls here.
  glowColor = diffuseColor.rgb * vec3(1., .67, .28); glowing = vCloth.x;`;

export const PARLOR = /* glsl */ `#elif KIND == 14 // the back wall of a lit room, brightest by its lamp
  glowing *= (.28 + 1.25 * exp(-3.2 * length((vCloth - vec2(.5, .72)) * vec2(1., .8)))) * (.75 + .5 * noise(vSpot * vec3(5., 1.3, 5.)));`;
