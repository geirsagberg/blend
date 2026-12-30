// What a surface is, and the ones that many others start from.
export type Surface = {
  /** Average color, as seen in daylight. */
  color: string;
  /** A material from `textures/pack.py`, and how many meters one tile covers. */
  map?: string;
  tile?: number;
  rough?: number;
  metal?: number;
  /** Strength of the relief. */
  bump?: number;
  /** The pattern follows the model's own layout, which is in meters, so that bricks bend along with a vault. Soot gathers under it. */
  laid?: boolean;
  /** Rust that breaks through the paint. */
  rust?: number;
  /** Streaks and grime left by rain. */
  stain?: number;
  /** A picture painted on it long ago, laid out along the model. Its alpha says how much of the paint is left. */
  sign?: string;
  /** Light of its own. */
  glow?: number;
  /** People walk on it: it takes silt, polish, puddles and spills from the map in `wear.ts`. Feet polish dark stone, and dirty stone that is "pale". */
  trodden?: boolean | "pale";
  /** The glass of a solar sail, which shines as `glass.ts` says. */
  sail?: boolean;
  /** Flowers instead of leaves on the cards of a plant. */
  bloom?: boolean;
  /** How wet it stays when the weather is dry. Above 1, water stands on more of it. */
  soaked?: number;
  /** A surface with a pattern of its own, drawn in `paint.ts`. */
  kind?: "room" | "facade" | "petal" | "mirror" | "harlequin" | "leaf" | "pool" | "hall" | "net" | "sea" | "mark" | "stucco" | "slope" | "canopy" | "blocks" | "parlor" | "sand" | "house" | "slates" | "lamplit" | "paved" | "formed" | "swell" | "wet" | "citrusLeaf" | "amberGlass" | "wires" | "baked" | "coach" | "cells" | "canvas" | "stones" | "rill" | "earth" | "felt" | "deck" | "stage" | "thicket" | "leads" | "rooflight" | "roofGlass" | "blade" | "grass" | "panes" | "shuttered" | "riveted";
};

export const concrete = { map: "concrete", tile: 2.6, rough: 0.86, stain: 0.7 };
export const brick = { map: "brick", tile: 1.6, color: "#7d5445", rough: 0.82, stain: 0.6 };
export const painted = { map: "paint", tile: 1.4, rough: 0.42, rust: 0.3, stain: 0.35 };
export const cloth = { map: "render", tile: 1.1, rough: 0.95, bump: 0.4 };
export const woven = { map: "cloth", tile: 0.16, rough: 0.92, bump: 0.7 };
export const leaf = { kind: "leaf", rough: 0.75 } as const;

export const BAKED = /* glsl */ `#if KIND == 31 // a model with a skin of its own
  vec2 uv31 = vec2(vCloth.x, 1. - vCloth.y);
  diffuseColor.rgb *= texture(uMap, uv31).rgb;
  vec3 skin31 = texture(uRelief, uv31).rgb; roughHere = skin31.b; metalHere = texture(uRustMap, uv31).r;
  bumpN = skinned(flatN, uv31 * vec2(1., -1.), skin31.rg * 2. - 1.);`;

/** Old paint on a wall. It keeps to the faces of the bricks, lets go of the joints first, and ages with the wall. */
export const SIGN = /* glsl */ `
#ifdef SIGN
  {
    vec4 paint_ = texture(uRustMap, vCloth);
    // The mortar is bluer than the bricks.
    float joint_ = smoothstep(.62, 1.05, tone.b / max(tone.r, .02)), left_ = paint_.a * (1. - .45 * joint_);
    vec3 aged_ = diffuseColor.rgb / max(diffuse * tone, vec3(.001));
    diffuseColor.rgb = mix(diffuseColor.rgb, paint_.rgb * aged_ * mix(1., dot(tone, vec3(.33)), .45), left_);
    roughHere = mix(roughHere, .78, left_);
  }
#endif`;

export const HARLEQUIN = /* glsl */ `#elif KIND == 6 // printed cloth: a harlequin of cream and ink
  vec2 g6 = fract(vCloth) - .5;
  float diamond = smoothstep(.485, .515, abs(g6.x) + abs(g6.y));
  diffuseColor.rgb = mix(vec3(.56, .49, .38), vec3(.024, .021, .032), diamond) * tone;`;

export const NETS_AND_MARKS = /* glsl */ `#elif KIND == 10 // a net. Far away its cords thin out instead of flickering.
  vec2 g10 = vec2(along + vSpot.y, along - vSpot.y) / .19, wide10 = max(fwidth(g10), vec2(1e-4)), cord10 = max(vec2(.08), wide10);
  vec2 on10 = smoothstep(cord10, cord10 * .5, abs(fract(g10) - .5)) * (.08 / cord10);
  if (max(on10.x, on10.y) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#elif KIND == 29 // upright wires 25 cm apart, which thin out like the cords of a net
  float g29 = along / .25, cord29 = clamp(fwidth(g29), .13, .6);
  if (smoothstep(cord29, cord29 * .5, abs(fract(g29) - .5)) * (.13 / cord29) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#elif KIND == 11 // painted, printed or stained onto something else. Soft edges thin out in a fine grain.
  vec4 mark11 = texture(uMap, vCloth);
  vec2 cell11 = vCloth * 4., at11 = fract(cell11);
  if (floor(cell11) == vec2(0., 0.)) {
    // Runoff scours the iron rim and bars. The slots stay dark.
    float iron11 = smoothstep(.025, .17, mark11.g);
    mark11.rgb += vec3(.31, .32, .32) * iron11;
    roughHere = mix(roughHere, .38, iron11);
    metalHere = .32 * iron11;
  }
  if (floor(cell11) == vec2(1., 1.)) {
    // Rust that water has carried away from iron: a thin brown stain in threads, which wanders a little and fades out.
    float down11 = 1. - at11.y, own11 = (vWorld.x + vWorld.y * .3 + vWorld.z) * .2;
    float thread11 = noise(vec3(at11.x * 13., down11 * 1.7, own11)) * .7 + noise(vec3(at11.x * 37., down11 * 3., own11)) * .3;
    float off11 = abs(at11.x - .5 + .22 * (noise(vec3(down11 * 2.6, own11 * 3., 5.)) - .5)), wide11 = mix(.13, .30, smoothstep(0., .5, down11));
    mark11 = vec4(mix(vec3(.105, .058, .033), vec3(.066, .042, .029), thread11), .9 * smoothstep(wide11, wide11 * .15, off11) * smoothstep(.18, .62, thread11) * smoothstep(1., .25, down11));
  }
  if (floor(cell11) == vec2(3., 3.)) {
    // Soot that rain has washed over an edge: a black curtain, with threads that hang down unlike each other.
    float down11 = 1. - at11.y, own11 = (vWorld.x + vWorld.z) * .9;
    float thread11 = noise(vec3(at11.x * 7., down11 * .6, own11)) * .75 + noise(vec3(at11.x * 23., down11 * 1.2, own11)) * .25;
    mark11 = vec4(.027, .025, .023, .8 * smoothstep(1., .0, down11 / (.15 + 1.4 * thread11)) * smoothstep(1., .7, down11) * smoothstep(0., .06, min(at11.x, 1. - at11.x)));
  }
  if (mark11.a < .12 + .76 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
  diffuseColor.rgb = mark11.rgb * .8;`;

export const COACH_DECK_AND_CELLS = /* glsl */ `#elif KIND == 32 // the skin of a train: dust from below, soot from above, and a film that rain has drawn into lines
  float high32 = vSpot.y, dust32 = fbm(vSpot * vec3(2.6, 1.1, .55)), film32 = noise(vec3(along * 9., vSpot.y * .5, 3.)) * .6 + noise(vec3(along * 31., vSpot.y * 1.3, 8.)) * .4;
  float low32 = smoothstep(1.75, .7, high32 + (dust32 - .5) * 1.3) * upright, top32 = smoothstep(.55, .95, flatN.y) * smoothstep(3., 3.4, high32);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.052, .040, .032), low32 * .72);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .029, .028), top32 * smoothstep(.35, .7, dust32) * .6);
  diffuseColor.rgb *= 1. - .22 * smoothstep(.45, .75, film32) * upright;
  roughHere = mix(roughHere + .16 * smoothstep(.4, .7, dust32), .82, max(low32 * .8, top32 * .4)); metalHere *= 1. - .8 * low32;
#elif KIND == 39 // a ship's deck: caulked planks along the ship, with plugs over the bolts, and gray where the crew walks
  if (flatN.y > .7) {
    float soft39 = fwidth(vSpot.x) + fwidth(vSpot.z), near39 = smoothstep(.07, .012, soft39);
    float row39 = floor(vSpot.z / .15), in39 = fract(vSpot.z / .15) * .15, long39 = 5.4, run39 = vSpot.x + long39 * fract(row39 * .4 + .1 * hash(vec3(row39, 7., 1.)));
    float own39 = hash(vec3(row39, floor(run39 / long39), 4.)), end39 = fract(run39 / long39) * long39; end39 = min(end39, long39 - end39);
    float grain39 = noise(vec3(vSpot.x * 2.2 + own39 * 40., 3., vSpot.z * 62.)) * .6 + noise(vec3(vSpot.x * 9., own39 * 9., vSpot.z * 170.)) * .4 * near39 + .2 * (1. - near39);
    float wide39 = fbm(vec3(vSpot.xz * vec2(.22, .5), 21.)), spots39 = noise(vec3(vSpot.xz * 1.7, 5.));
    vec3 wood39 = mix(vec3(.118, .074, .045), vec3(.205, .142, .092), own39) * (.62 + .76 * grain39);
    // Feet and salt have bleached the ways along the ship. Beside them the oil still sits in the wood.
    float gray39 = smoothstep(.40, .64, wide39 + .10 * (own39 - .5) + .12 * (spots39 - .5));
    wood39 = mix(wood39, vec3(.172, .158, .138) * (.62 + .76 * grain39) * (.86 + .28 * own39), gray39 * .8);
    wood39 *= mix(1., .62, smoothstep(.62, .74, noise(vec3(vSpot.xz * vec2(.7, 1.3), 40.))));
    roughHere = mix(.58, .82, gray39);
    // A plug of end grain covers every bolt. They stand in pairs at the ends, and over each beam.
    float beam39 = mod(vSpot.x + .45, .9) - .45; vec2 plug39 = vec2(end39 < .3 ? end39 - .11 : beam39, abs(in39 - .075) - .034);
    float round39 = smoothstep(.013 + soft39, .013 - soft39, length(plug39)) * near39;
    wood39 *= mix(1., .6 + .5 * hash(vec3(row39, floor(vSpot.x / .9 + .5), 9.)), round39);
    // Pitch fills the seams. It has run over here and there, and cracked open elsewhere.
    float seam39 = min(min(in39, .15 - in39), end39), over39 = .0045 + .006 * smoothstep(.62, .8, noise(vec3(vSpot.x * 3.1, row39, 2.)));
    float pitch39 = smoothstep(over39 + soft39 * .7, over39 - soft39 * .4, seam39) * mix(.42, 1., near39);
    wood39 = mix(wood39, vec3(.016, .015, .015), pitch39); roughHere = mix(roughHere, .38, pitch39);
    diffuseColor.rgb = wood39;
    bumpN = normalize(flatN + (bumpN - flatN) * .5 + near39 * vec3(0., 0., 1.) * ((own39 - .5) * .05 + .5 * smoothstep(.018, .006, seam39) * sign(in39 - .075)));
  }
#elif KIND == 46 // the floor of a stage: long boards nailed to joists, unlike each other, and pale where feet go
  {
    // Boards run along z, or along x where they close the ends of the others. On their sides they run level.
    #ifdef CROSSED
    vec2 at46 = flatN.y > .7 ? vSpot.zx : vec2(vSpot.y, along);
    #else
    vec2 at46 = flatN.y > .7 ? vSpot.xz : vec2(vSpot.y, along);
    #endif
    const float WIDE46 = .19, JOIST46 = .61;
    vec2 soft46 = fwidth(at46); float blur46 = max(soft46.x, soft46.y), near46 = smoothstep(.035, .006, blur46);
    float row46 = floor(at46.x / WIDE46), in46 = (fract(at46.x / WIDE46) - .5) * WIDE46;
    float long46 = JOIST46 * 7., run46 = at46.y + JOIST46 * floor(7. * hash(vec3(row46, 3., 8.)));
    vec3 id46 = vec3(row46, floor(run46 / long46), 5.); float own46 = hash(id46), end46 = fract(run46 / long46) * long46; end46 = min(end46, long46 - end46);
    float grain46 = mix(.5, noise(vec3(at46.y * 1.7 + own46 * 60., own46 * 31., at46.x * 64.)) * .6 + noise(vec3(at46.y * 6., own46 * 17., at46.x * 190.)) * .4, smoothstep(.03, .008, blur46));
    float patch46 = fbm(vec3(at46 * vec2(1.1, .5), 12.)), trod46 = flatN.y > .7 ? smoothstep(.15, .75, wear.g + .3 * (patch46 - .5)) : 0.;
    vec3 wood46 = mix(vec3(.112, .066, .038), vec3(.235, .160, .102), own46);
    // The sun has grayed most of the boards. Where feet go the bare wood shows, and dirt stays in the grain beside it.
    wood46 = mix(wood46, vec3(.205, .182, .152) * (.8 + .4 * own46), .7 * smoothstep(.34, .62, patch46 + .3 * (fract(own46 * 7.) - .5)));
    wood46 = mix(wood46, vec3(.330, .245, .165) * (.82 + .3 * own46), .62 * trod46);
    wood46 *= .52 + .96 * grain46;
    wood46 *= mix(1., .55, smoothstep(.60, .74, noise(vec3(at46 * vec2(2.6, .8), 40.))) * (1. - .6 * trod46));
    // Cracks follow the grain from the ends of a board.
    float crack46 = smoothstep(.70, .76, noise(vec3(at46.x * 38., at46.y * .8, own46 * 50.))) * near46;
    wood46 *= 1. - .6 * crack46;
    roughHere = mix(.86, .62, trod46);
    // Two nails hold every board to every joist, each in a ring of rust.
    vec2 nail46 = vec2(abs(in46) - .062, mod(run46 + JOIST46 * .5, JOIST46) - JOIST46 * .5); if (end46 < .1) nail46.y = end46 - .035;
    float head46 = length(nail46);
    wood46 *= 1. - .45 * smoothstep(.03, .004, head46) * near46;
    wood46 = mix(wood46, vec3(.05, .043, .038), smoothstep(.0065 + blur46, .0065 - blur46, head46) * near46);
    // The gaps are dark, and thin out in the distance instead of flickering.
    float gap46 = .0032 + .0045 * hash(vec3(row46, 11., 2.)), seam46 = min(WIDE46 * .5 - abs(in46), end46 + .002);
    float open46 = smoothstep(gap46 + blur46, gap46 - blur46 * .4, seam46) * min(1., 2.2 * gap46 / max(blur46, .0001));
    wood46 *= 1. - .88 * open46;
    diffuseColor.rgb = wood46;
    if (flatN.y > .7) {
      // No board lies quite level, and all have curled up a little at the edges.
      vec2 tilt46 = smoothstep(.09, .02, blur46) * vec2((own46 - .5) * .07 + in46 * -.5 + .6 * sign(in46) * smoothstep(.014, .003, seam46), (fract(own46 * 13.) - .5) * .02);
      tilt46.x += (grain46 - .5) * .35 * near46;
      #ifdef CROSSED
      bumpN = normalize(flatN + vec3(tilt46.y, 0., tilt46.x));
      #else
      bumpN = normalize(flatN + vec3(tilt46.x, 0., tilt46.y));
      #endif
    }
  }
#elif KIND == 33 // cells under glass, with the leads between them
  vec2 at33 = vec2(vSpot.z, vSpot.x) / .152, cell33 = abs(fract(at33) - .5); float soft33 = fwidth(at33.x) + fwidth(at33.y);
  float gap33 = smoothstep(.47 - soft33, .47 + soft33, max(cell33.x, cell33.y)) + smoothstep(.86, .9, cell33.x + cell33.y), lead33 = smoothstep(.035 + soft33, .02, abs(cell33.y - .22)) * smoothstep(.5, .1, soft33);
  diffuseColor.rgb *= .75 + .5 * hash(vec3(floor(at33), 4.));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .33, .30), clamp(gap33 * .2 + lead33 * .22, 0., 1.));
  roughHere += .25 * smoothstep(.45, .75, fbm(vSpot * vec3(3., 3., 1.2)));`;

export const RIVETED = /* glsl */ `#elif KIND == 49 // iron plates riveted together. The model says in vCloth how far along a row of rivets a spot is, and how far from it. 9 is a plate without any.
  {
    // glTF turns the second coordinate upside down.
    float across49 = 1. - vCloth.y;
    vec2 at49 = vec2((fract(vCloth.x / .115) - .5) * .115, across49); float big49 = max(fwidth(vCloth.x), fwidth(vCloth.y)), off49 = length(at49), near49 = smoothstep(.05, .012, big49);
    float row49 = step(abs(across49), 1.) * step(.0001, fwidth(vCloth.x) + fwidth(vCloth.y));
    float head49 = row49 * smoothstep(.024 + big49 * .5, .020 - big49 * .3, off49) * near49;
    // Damp stays around the heads and in the seams, so rust starts there and runs down.
    float own49 = floor(dot(vSpot, vec3(.7, 1.9, .7))), grit49 = noise(vSpot * 37.), old49 = noise(vSpot * 1.3 + 4.), seam49 = row49 * smoothstep(.075, .02, abs(across49));
    float rust49 = smoothstep(.60, .82, old49 * .62 + grit49 * .24 + .17 * seam49 + .13 * hash(vec3(floor(vCloth.x / .115), own49, 3.)) * row49 * smoothstep(.05, .022, off49) * near49);
    float run49 = smoothstep(.62, .84, noise(vec3(along * 13., vSpot.y * .8, 7.)) * .7 + .3 * old49) * upright;
    diffuseColor.rgb *= mix(1., .55, row49 * (1. - near49) * smoothstep(.05, .0, abs(across49)) * .5);
    diffuseColor.rgb *= 1. - .45 * row49 * near49 * smoothstep(.034, .024, off49) * (1. - head49);
    diffuseColor.rgb = mix(diffuseColor.rgb * (1. + .25 * head49), vec3(.115, .055, .028) * (.5 + grit49), max(rust49 * .8, run49 * .4));
    roughHere = mix(roughHere, .88, max(rust49, run49 * .5)); metalHere *= 1. - rust49;
    if (head49 > 0.) bumpN = skinned(bumpN, vec2(vCloth.x, across49), at49 / .024 * .75 * head49);
  }`;
