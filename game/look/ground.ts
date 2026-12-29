export const HILLSIDE_HEAD = /* glsl */ `
/** Cuts a line into pieces of uneven length, one on average for each unit: the number of the piece around \`x\`, and where it begins and ends. */
vec3 between(float x, float seed) {
  float n = floor(x), cut = n + .1 + .8 * hash(vec3(n, seed, 1.)), way = x < cut ? -1. : 1.;
  float other = n + way + .1 + .8 * hash(vec3(n + way, seed, 1.));
  return x < cut ? vec3(n - 1., other, cut) : vec3(n, cut, other);
}
/** The block of a bed at \`x\` meters along it, between joints about \`reach\` meters apart. xyz: how it sits askew, each -.5 to .5. w: how dark the joint beside it is. Blocks without an open joint between them run into each other. */
vec4 blockAt(float x, float reach, float bed, float thin) {
  vec3 part = between(x / reach, bed * 3. + 7.);
  float left = x / reach - part.y, right = part.z - x / reach, near = min(left, right), own = hash(vec3(part.x, bed, 9.));
  float open_ = smoothstep(.45, .9, hash(vec3((left < right ? part.y : part.z) * 7., bed, 3.)));
  float whole = mix(smoothstep(0., .45 * (part.z - part.y), near), 1., open_);
  return vec4((vec3(own, fract(own * 13.), fract(own * 7.)) - .5) * whole, smoothstep(thin, 0., near * reach) * open_);
}`;
export const HILLSIDE = /* glsl */ `#elif KIND == 20 // a hillside. vCloth.x says how open the spot is to the sky, and vCloth.y is half the woods on it, 1 on a far shore, or -1 on bare rock.
  #ifdef BANK // boxes know nothing of the land around them
    vec2 land20 = vec2(.72, .22);
  #else
    vec2 land20 = vCloth;
  #endif
  float drift20 = 0., far20 = step(.75, land20.y), steep20 = 1. - flatN.y + .28 * step(land20.y, -.5), broad20 = fbm(vSpot * .031 + 4.), tuft20 = noise(vSpot * vec3(.9, .5, .9)) * .6 + noise(vSpot * vec3(2.7, 1.2, 2.7)) * .4;
  float shore20 = smoothstep(-19., -25., vSpot.y + 5. * broad20) * step(vSpot.z, -470.);
  float rock20 = max(smoothstep(.30, .46, steep20 + (noise(vSpot * .2) - .5) * .4) * (1. - far20), shore20);
  #ifdef FAN_ROCK
    // Keep green turf and moss draped over the upper ridge and hanging into gullies between slanting rock spurs.
    float warp20 = (broad20 - .5) * 1.4 + (noise(vSpot * .17 + 2.1) - .5) * .9;
    float crackMask20 = smoothstep(.22, .78, noise(vSpot * .09 + 4.3));
    float dip20 = vSpot.y * .19 + vSpot.x * .09 + vSpot.z * .04 + warp20;
    float crack20 = smoothstep(.09, .015, abs(fract(dip20) - .5)) * crackMask20;
    float joint20 = smoothstep(.06, .01, abs(fract(vSpot.x * .075 - vSpot.y * .04 + warp20 * .8) - .5)) * smoothstep(.28, .82, noise(vSpot * .13 + 7.7));
    float soot20 = clamp(vSoot + (broad20 - .5) * .28 + (crack20 * .14 + joint20 * .10) * vSoot - .22 * smoothstep(.26, .62, flatN.y), 0., 1.) * smoothstep(.02, .14, vSoot);
    float mantle20 = smoothstep(.18, .52, flatN.y + (broad20 - .5) * .34 + (1. - land20.x) * .24) * (1. - smoothstep(.52, .84, soot20));
    rock20 = clamp(mix(rock20, 0., mantle20 * .9) + smoothstep(.48, .84, soot20) * (1. - mantle20 * .6), 0., 1.);
  #endif
  vec3 stone20 = diffuseColor.rgb, green20 = vec3(0.), ledge20 = vec3(0.);
  if (rock20 > .01) {
    stone20 *= mix(vec3(1.), vec3(1.12, .98, .80), smoothstep(.5, .75, broad20)) * (.7 + .6 * noise(vSpot * vec3(.16, .5, .16)));
    // The stone lies in beds. Over the hill they turn from nearly level to steep, and bands of thin beds follow bands of thick ones.
    const float BED = 3.4; // meters, on average
    float stir20 = noise(vSpot * .13 + 2.), jag20 = noise(vSpot * .9), sweep20 = noise(vSpot * vec3(.009, .004, .009) + 6.);
    float height20 = (vSpot.y + .47 * vSpot.x + .21 * vSpot.z + 44. * sweep20 + 4. * broad20 + 2. * stir20 + .6 * jag20) / BED;
    height20 += 1.3 * sin(height20 * .55 + 4. * sweep20);
    vec3 bed20 = between(height20, 5.);
    float thick20 = (bed20.z - bed20.y) * BED, foot20 = (height20 - bed20.y) * BED, top20 = (bed20.z - height20) * BED, near20 = min(foot20, top20);
    // Each border gapes in stretches of its own and closes in others, where the beds run into each other. Far away cracks would only flicker, so there the stone keeps nothing but its tones.
    float gape20 = smoothstep(.44, .68, noise(vec3(vSpot.xz * .12, (foot20 < top20 ? bed20.y : bed20.z) * 5.)) * .7 + jag20 * .3);
    float whole20 = mix(smoothstep(0., .45 * thick20, near20), 1., gape20), thin20 = .05 + .0009 * away_, sharp20 = smoothstep(320., 120., away_);
    // Two sets of upright joints cross the beds and stop at their borders. Each shows on the faces it cuts across, and both where the rock turns a corner.
    float own20 = hash(vec3(bed20.x, 5., 9.)), long20 = 4. + 8. * own20, turn20 = abs(flatN.x) / max(.001, length(flatN.xz)), shift20 = 1.2 * stir20 + .6 * jag20;
    vec2 cut20 = smoothstep(.35, .7, vec2(turn20, sqrt(max(0., 1. - turn20 * turn20))));
    vec4 block20 = vec4(0.);
    if (cut20.x > 0.) block20 += cut20.x * blockAt(vSpot.z - .21 * vSpot.y + shift20, long20, bed20.x, thin20 * 2.4);
    if (cut20.y > 0.) block20 += cut20.y * blockAt(vSpot.x - .47 * vSpot.y + shift20, long20, bed20.x + .5, thin20 * 2.4);
    block20.xyz *= whole20 / (cut20.x + cut20.y);
    float seam20 = smoothstep(min(thin20 * (.8 + 3.2 * gape20), .5 * thick20), 0., near20) * .8 * gape20;
    stone20 *= mix(1., (1. + .4 * (own20 - .5) * whole20) * (1. + .24 * block20.x), smoothstep(700., 300., away_)) * (1. - sharp20 * max(seam20, .6 * min(1., block20.w)));
    // The top of a bed juts out into the light and its foot draws back into shade. Every block sits a little askew.
    float lip20 = min(.8, .5 * thick20);
    ledge20 = sharp20 * (.5 * block20.xyz + vec3(0., (.7 * smoothstep(lip20, 0., top20) - .6 * smoothstep(lip20, 0., foot20)) * (.1 + .9 * gape20), 0.));
    stone20 *= mix(1., .38, smoothstep(-25.2, -26.4, vSpot.y) * step(vSpot.z, -470.)); // the tide keeps it dark
  }
  if (far20 > .5) green20 = vec3(.045, .055, .028) * (.6 + 1.5 * smoothstep(.42, .6, fbm(vSpot * .02))); // on a far shore, woods are only a change of tone
  else if (rock20 < .99) {
    green20 = mix(vec3(.046, .056, .018), vec3(.115, .105, .042), smoothstep(.44, .68, broad20 + (tuft20 - .5) * .35)) * (.55 + .9 * tuft20);
    // Long grass bleaches in drifts, with short green turf between them.
    drift20 = driftAt(vSpot.xz) + .3 * (tuft20 - .5) - .6 * max(0., land20.y);
    green20 = mix(mix(green20, vec3(.070, .088, .024), .6), vec3(.150, .128, .045), smoothstep(.4, .75, drift20)) * (.62 + .76 * tuft20);
    green20 *= mix(1., .62, min(1., land20.y * 2.)); // shade under the trees
  }
  diffuseColor.rgb = mix(green20, stone20, rock20) * mix(.35, 1.15, land20.x);
  #ifdef FAN_ROCK
    float edge20 = smoothstep(.0, .16, vSoot);
    // Crisp faceted normals give the cliff hard, slanting rock planes instead of soft cloth-like folds.
    vec3 fN20 = cross(dFdx(vSpot), dFdy(vSpot));
    vec3 faceN20 = dot(fN20, fN20) > 1e-10 ? normalize(fN20) : flatN;
    if (dot(faceN20, flatN) < 0.) faceN20 = -faceN20;
    vec3 hardN20 = normalize(mix(flatN, faceN20, rock20 * .78 * edge20));
    // Four-stage tonal ramp: pale warm-gray ledges -> warm gray spurs -> cool slate -> near-black only close to the rim.
    vec3 pale20 = mix(stone20, stone20 * vec3(1.14, 1.08, .96), edge20);
    vec3 warm20 = stone20 * vec3(.86, .84, .80);
    vec3 slate20 = stone20 * vec3(.58, .64, .74);
    vec3 rim20 = stone20 * vec3(.22, .26, .31);
    float light20 = mix(.35, 1.15, land20.x);
    vec3 cliff20 = mix(pale20, warm20, smoothstep(.08, .40, soot20));
    cliff20 = mix(cliff20, slate20, smoothstep(.38, .70, soot20));
    cliff20 = mix(cliff20, rim20, smoothstep(.72, .96, soot20));
    // Crisp dark fissures and slight bright highlights on upward-facing bedding edges.
    float upEdge20 = smoothstep(.12, .55, hardN20.y) * rock20;
    cliff20 *= mix(1., (1. - .32 * crack20 - .24 * joint20) * (1. + .22 * upEdge20), edge20);
    diffuseColor.rgb = mix(green20, cliff20, rock20) * light20;
    float spray20 = smoothstep(.50, .95, soot20) * smoothstep(-10., -26., vSpot.y + 3. * broad20);
    diffuseColor.rgb *= mix(1., .64, spray20);
    roughHere = mix(roughHere, mix(.91, .52, max(spray20 * .8, smoothstep(.78, 1., soot20) * .45)), edge20);
    bumpN = normalize(mix(bumpN, hardN20 + (bumpN - flatN) * .55, rock20 * edge20));
  #endif
  bumpN = normalize(mix(flatN + (vec3(tuft20, 0., broad20) - .5) * .7 * (1. - far20), bumpN + ledge20, rock20));
  float close20 = 1. - smoothstep(9., 32., length(vViewPosition));
  if (close20 > 0.) {
    float grit = noise(vSpot * 94.), bed = noise(vSpot * 12.);
    // Roots and old blades between the tufts, and bare earth where the turf has worn through.
    vec3 thatch = mix(vec3(.088, .110, .030), vec3(.172, .142, .056), smoothstep(.4, .75, drift20 + .3 * (bed - .5)));
    vec3 earth = mix(vec3(.108, .072, .042), thatch, smoothstep(.02, .24, drift20 + .5 * (bed - .5)));
    // Dry leaves settle under the trees, catching light along their midribs.
    for (int i = 0; i < 2; i++) {
      vec2 fallen = vSpot.xz * (i > 0 ? 12.7 : 8.1) + float(i) * 3.7;
      float own = hash(vec3(floor(fallen), 7. + float(i))), turn = own * 86.;
      vec2 blade = fract(fallen) - .5 - .24 * (vec2(fract(own * 31.), fract(own * 53.)) - .5);
      blade = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * blade * (1. + .7 * fract(own * 17.));
      float outline = length(blade * vec2(1., 2. + 3.4 * abs(blade.x + .1))), litter = smoothstep(.34, .30, outline) * step(.86 - .56 * land20.y, fract(own * 7.));
      // Curled, so that one half catches the light, and browner the longer it has lain.
      vec3 dry = mix(vec3(.20, .105, .030), vec3(.060, .040, .022), smoothstep(.1, .75, fract(own * 91.))) * (blade.y > 0. ? 1.15 : .7) * (.8 + .4 * grit);
      earth = mix(earth * (1. - .4 * smoothstep(.46, .34, outline) * step(.86 - .56 * land20.y, fract(own * 7.))), dry, litter);
    }
    // Right by the feet, old blades lie matted over each other, and crumbs and pebbles lie loose in the bare earth.
    vec2 stir20 = vec2(0.);
    float feet20 = (1. - smoothstep(3.5, 9., away_)) * (1. - rock20);
    if (feet20 > 0.) {
      float grown = smoothstep(.02, .24, drift20 + .5 * (bed - .5));
      for (int i = 0; i < 3; i++) {
        float turn = float(i) * 1.13 + .4;
        vec2 lay = (mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (vSpot.xz + .11 * sin(vSpot.zx * 4.1 + float(i) * 2.))) * vec2(8.5, 34.) + float(i) * 5.3;
        lay.x += .5 * hash(vec3(floor(lay.y), 3., float(i)));
        vec2 strand = fract(lay) - .5; float own = hash(vec3(floor(lay), 11. + float(i)));
        float bend20 = strand.y + (own - .5) * .4 + strand.x * (fract(own * 13.) - .5) * 1.1, straw = smoothstep(.2, .08, abs(bend20)) * smoothstep(.5, .3, abs(strand.x)) * step(.25, own) * feet20 * grown;
        earth *= 1. - .38 * smoothstep(.46, .2, abs(bend20)) * feet20 * grown;
        earth = mix(earth, mix(thatch * 1.6, vec3(.27, .215, .115), step(.6, fract(own * 29.)) * .8) * (.55 + .8 * fract(own * 7.)) * (1. - .5 * abs(strand.x)), straw);
      }
      for (int i = 0; i < 2; i++) {
        vec2 bits = vSpot.xz * (i > 0 ? 41. : 15.) + float(i) * 2.7; float own = hash(vec3(floor(bits), 23. + float(i)));
        vec2 off = fract(bits) - .5 - .3 * (vec2(fract(own * 17.), fract(own * 43.)) - .5);
        float wide = .08 + .3 * pow(fract(own * 71.), 2.), lump = smoothstep(wide, wide * .6, length(off * vec2(1., 1.2 + .5 * fract(own * 5.)))) * step(i > 0 ? .35 : .72, own) * feet20 * (1. - grown);
        earth *= 1. - .4 * smoothstep(wide * 1.7, wide, length(off + .06)) * step(i > 0 ? .35 : .72, own) * feet20 * (1. - grown);
        earth = mix(earth, (i > 0 ? vec3(.135, .088, .052) : vec3(.21, .195, .165)) * (.7 + .6 * fract(own * 9.)), lump);
        stir20 += off / wide * lump;
      }
    }
    vec3 soil = mix(earth * (.42 + 1.12 * grit), stone20 * (.86 + .28 * grit), rock20) * mix(.6, 1.15, land20.x);
    #ifdef FAN_ROCK
      soil = mix(soil, soil * vec3(.22, .25, .29), smoothstep(.1, .85, soot20));
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, soil, .74 * close20);
    // The ground lies in hummocks, darker in the dips between them. The screen tells which way they lean.
    vec3 right20 = dFdx(vSpot), up20 = dFdy(vSpot), r120 = cross(up20, flatN), r220 = cross(flatN, right20);
    float det20 = dot(right20, r120);
    vec3 lean20 = sign(det20) * (dFdx(tuft20) * r120 + dFdy(tuft20) * r220) / max(abs(det20), 1e-7);
    diffuseColor.rgb *= mix(1., .7 + .6 * tuft20, close20 * (1. - rock20));
    bumpN = normalize(bumpN - close20 * (1. - rock20) * clamp(lean20 * .22, -.6, .6) + close20 * (vec3(bed, grit, tuft20) - .5) * .5 + .7 * vec3(stir20.x, 0., stir20.y));
  }`;

export const SAND_STONES_AND_EARTH = /* glsl */ `#elif KIND == 15 // sand that the tide has left in ripples
  float bend15 = fbm(vWorld * .35) * 9. + noise(vWorld * 1.7) * 1.6, wave15 = vWorld.z * 13. + vWorld.x * 3.5 + bend15 * 2.;
  float fade15 = smoothstep(55., 12., length(vViewPosition)) * smoothstep(.25, .6, noise(vWorld * .22 + 9.));
  // The current turns the ripples from bank to bank, two sets meet and fork, and in between the mud lies smooth.
  float turn15 = fbm(vec3(vWorld.xz * .11, 31.)), calm15 = fbm(vec3(vWorld.xz * .34, 37.));
  wave15 += (turn15 - .5) * 46. + 1.9 * sin(vWorld.x * 2.3 + bend15) * smoothstep(.46, .6, turn15);
  fade15 *= mix(.12, 1.25, smoothstep(.38, .58, calm15));
  bumpN = normalize(bumpN + vec3(.26, 0., .97) * cos(wave15) * .17 * fade15);
  diffuseColor.rgb *= (1. + .13 * sin(wave15) * fade15) * (.72 + .56 * fbm(vWorld * .9 + 5.));
  float near15 = smoothstep(12., 3., away_), grain15 = noise(vWorld * 90.), shell15 = hash(floor(vWorld * vec3(24., 0., 24.)) + 3.);
  diffuseColor.rgb *= 1. + near15 * (.7 * grain15 - .35);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.045), vec3(.42, .38, .32), fract(shell15 * 91.)), near15 * step(.985, shell15) * smoothstep(.4, .3, length(fract(vWorld.xz * 24.) - .5)));
  if (near15 > 0. && flatN.y > .5) {
    // Dark silt settles in the troughs. Pebbles lie in drifts, each with a wet hollow around it, and worms leave coils of sand.
    float trough15 = smoothstep(.2, -.9, sin(wave15)) * fade15, drift15 = smoothstep(.5, .68, fbm(vec3(vWorld.xz * .6, 17.)));
    diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .62, .62), trough15 * (.5 + .5 * noise(vWorld * 7.)) * near15);
    for (int i = 0; i < 2; i++) {
      float size = i == 0 ? 3.1 : 9.; vec2 at = vWorld.xz * size + float(i) * 7.3, cell = floor(at); vec3 seed = vec3(cell, 40. + float(i));
      float pick = hash(seed), kind = fract(pick * 57.);
      if (pick > mix(.90, .42, drift15) + .06 * float(1 - i)) {
        vec2 d = fract(at) - .3 - .4 * vec2(fract(pick * 131.), fract(pick * 311.)); float turn = pick * 91.;
        d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d * vec2(1., 1.2 + kind); float r = length(d) + .05 * noise(vec3(d * 9., pick * 40.)), wide = .10 + .13 * fract(pick * 17.);
        bool coil = i == 1 && kind > .72;
        float on = smoothstep(wide, wide - .05, r) * near15;
        diffuseColor.rgb *= 1. - .5 * smoothstep(wide + .13, wide, r) * (1. - on) * near15;
        diffuseColor.rgb = mix(diffuseColor.rgb, coil ? diffuseColor.rgb * (.8 + .5 * sin(r * 90.)) : mix(vec3(.085, .088, .092), vec3(.27, .24, .20), kind) * (.75 + .5 * noise(vec3(d * 30., pick))), on);
        bumpN = normalize(mix(bumpN, normalize(vec3(0., 1., 0.) + vec3(d.x, 0., d.y) / wide * .9), on * .8));
      }
    }
  }
#elif KIND == 35 // broken stone, each piece with its own tint and tilt
  float near35 = smoothstep(290., 85., away_ / (uTile * .07)) * smoothstep(.5, .8, flatN.y);
  if (near35 > 0.) {
    vec2 at35 = vWorld.xz / (uTile * .07) + 1.1 * vec2(noise(vWorld * 19.), noise(vWorld * 19. + 5.)), cell35 = floor(at35), off35 = vec2(0.), stone35 = cell35; float first35 = 9., second35 = 9.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = cell35 + vec2(i, j), d = c + .15 + .7 * vec2(hash(vec3(c, 3.)), hash(vec3(c, 7.))) - at35;
      float far = max(abs(d.x * .8 + d.y * .6), abs(d.y * .8 - d.x * .6)) * .6 + length(d) * .5;
      if (far < first35) { second35 = first35; first35 = far; off35 = d; stone35 = c; } else second35 = min(second35, far);
    }
    float tint35 = hash(vec3(stone35, 11.)), gap35 = smoothstep(.02, .26, second35 - first35);
    vec2 tilt35 = vec2(hash(vec3(stone35, 13.)), hash(vec3(stone35, 17.))) - .5;
    bumpN = normalize(bumpN + vec3(tilt35.x * 1.5 - off35.x * .7, 0., tilt35.y * 1.5 - off35.y * .7) * near35);
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.), vec3(1.14, .98, .84), step(.8, fract(tint35 * 23.))) * (.62 + .9 * tint35) * (.12 + 1.05 * gap35), near35);
    // Where people walk, the stones have sunk into their own dust. Elsewhere they lie loose, and dark ones gather.
    float way35 = fbm(vec3(vWorld.xz * .23, 6.)) + .10 * (noise(vWorld * 7.) - .5), sunk35 = smoothstep(.50, .62, way35) * near35;
    vec3 dust35 = diffuse * (.62 + .30 * noise(vWorld * 90.) + .16 * noise(vWorld * 23.));
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., .74, smoothstep(.46, .34, way35)), dust35, sunk35 * smoothstep(.95, .25, tint35 * gap35 + .25 * (1. - sunk35)));
    bumpN = normalize(mix(bumpN, flatN, .6 * sunk35));
  }
#elif KIND == 36 // turned earth: clods, crumbs, small stones and what the trees have dropped
  float near36 = smoothstep(16., 4., away_) * smoothstep(.5, .8, flatN.y), clod36 = fbm(vWorld * 6.);
  diffuseColor.rgb *= .5 + 1. * clod36;
  if (near36 > 0.) {
    vec3 a36 = vWorld * 13., b36 = vWorld * 41.;
    float crumb36 = noise(b36);
    bumpN = normalize(bumpN + near36 * (vec3(noise(a36) - .5, 0., noise(a36 + 9.) - .5) * 1.5 + vec3(crumb36 - .5, 0., noise(b36 + 9.) - .5) * 1.1));
    diffuseColor.rgb *= mix(1., .45 + 1.1 * crumb36, near36);
    for (int i = 0; i < 2; i++) {
      vec2 at36 = vWorld.xz / (i > 0 ? .19 : .11) + float(i) * 7.3, cell36 = floor(at36); float seed36 = hash(vec3(cell36, 5. + float(i))), turn36 = seed36 * 97.;
      vec2 d36 = fract(at36) - .3 - .4 * vec2(fract(seed36 * 13.), fract(seed36 * 29.)); d36 = mat2(cos(turn36), sin(turn36), -sin(turn36), cos(turn36)) * d36;
      float leaf36 = i > 0 ? step(seed36, .3) * smoothstep(.02, -.02, abs(d36.y) - .13 * (1. - d36.x * d36.x * 11.)) : step(seed36, .14) * smoothstep(.17, .14, length(d36 * vec2(1., 1.4)));
      vec3 tint36 = i > 0 ? mix(vec3(.17, .095, .025), vec3(.075, .062, .02), fract(seed36 * 53.)) * (.7 + .5 * smoothstep(.0, .03, abs(d36.y))) : vec3(.15, .135, .115) * (.6 + 2. * seed36 * 3.);
      diffuseColor.rgb = mix(diffuseColor.rgb, tint36, leaf36 * near36);
      bumpN = normalize(mix(bumpN, normalize(flatN + vec3(d36.x, 0., d36.y) * 1.2), leaf36 * near36 * .8));
    }
  }`;
