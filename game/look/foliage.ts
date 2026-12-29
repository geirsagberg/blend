/** The outline of the leaves on a card. The depth pass and the color pass must cut the same shape. */
export const LEAVES = /* glsl */ `
  #ifdef SPROUT
    // Sprigs alternate along the stem. Each bends its own way, and has lost a few of its four pairs of leaves.
    float across7 = abs(vCloth.x), branch7 = 1. - vCloth.y - .13 * across7;
    float shoot7 = hash(vec3(floor(branch7), sign(vCloth.x), vOne)), bend7 = fract(shoot7 * 17.);
    vec2 sprig = vec2(fract(branch7) * 2. - 1., across7 / (3.2 + 1.3 * shoot7));
    sprig.x += (bend7 - .5) * .7 * sprig.y * sprig.y;
    float own7 = 7. * floor(branch7) + 3. * sign(vCloth.x);
    bool twig7 = across7 < .034;
  #else
    vec2 sprig = vec2(vCloth.x * 2. - 1., 1. - vCloth.y);
    float own7 = 0., bend7 = .5, shoot7 = vOne;
    bool twig7 = false;
  #endif
  float side7 = sign(sprig.x), x7 = abs(sprig.x);
  float row7 = sprig.y * 5. - x7 * (.5 + .7 * bend7 - .18 * x7) + .3 * (bend7 - .23) * side7;
  float seed7 = hash(vec3(floor(row7), side7 + own7, vOne));
  float u7 = x7 / (.6 + .4 * seed7), v7 = fract(row7) - .5;
  float width7 = seed7 < .14 ? 0. : 4. * u7 * (1. - u7) * (.31 + .18 * seed7) * mix(.76, 1.24, fract(shoot7 * 41.));
  bool stem7 = twig7 || x7 < .024 * (1.25 - sprig.y);
`;

export const ORCHARD = /* glsl */ `#elif KIND == 19 // the orchards: leaves and thin amber glass, both lit through from behind
  #ifdef GLASS
    vec2 pane = vec2(vCloth.x * 45., vCloth.y * 13.) + .5, line = fwidth(pane);
    vec2 cut = smoothstep(line * 1.4 + .02, line * .4, .5 - abs(fract(pane) - .5)) * min(vec2(1.), .16 / line);
    float seam = max(cut.x * smoothstep(.08, .3, vCloth.y), cut.y);
    leading = seam;
    #ifdef SAIL // each pane was cast in one piece
      vec2 slab = floor(pane);
    #else
      vec2 slab = floor(pane * vec2(2., 3.));
    #endif
    float tint = hash(vec3(slab, 3.)) * .45 + fbm(vWorld * 1.1) * .8;
    diffuseColor.rgb *= mix(vec3(.92, .72, .5), vec3(1.12, 1.16, 1.3), smoothstep(.2, .95, tint)) * (1. - .5 * seam);
    glowColor = diffuseColor.rgb * uSunColor * (.55 + .5 * tint);
  #else
    float rib = abs(vCloth.y - .5), grain = noise(vSpot * 35.), depth = 1.;
    #ifdef OWN_SPACE // in a crown: dark inside and on the side away from the sun, and rounded by the light as a whole
      vec3 out_ = (vSpot - vec3(0., 1.72, 0.)) * vec3(1., 1.15, 1.);
      depth = smoothstep(.35, 1.1, length(out_)) * mix(.55, 1., smoothstep(-.9, .5, out_.y));
      bumpN = normalize(mix(flatN * sign(dot(flatN, out_) + .001), normalize(out_), .45));
      sunHere = smoothstep(-.35, .45, dot(normalize(vCrown), uSun)) * smoothstep(.2, .8, depth);
    #endif
    float near19 = smoothstep(14., 5., away_), vein19 = smoothstep(.09, .0, abs(fract(vCloth.x * 7. - rib * 2.4) - .5)) * smoothstep(9., 3., away_);
    diffuseColor.rgb *= ((.76 + .48 * grain) + .5 * smoothstep(.05, .0, rib) * near19 + .24 * vein19) * mix(.4, 1.08, depth);
    // A leaf between the eye and the sun lets the light through.
    glowColor = diffuseColor.rgb * uSunColor * vec3(1.1, 1., .35);
    glowing = .42 * max(0., -dot(worldFlat, uSun)) * sunHere;
    roughHere += .2 * (grain - .5);
  #endif`;

export const SPRIGS = /* glsl */ `#elif KIND == 7 && defined(BLOOM) // a head of small flowers, each with five petals around a yellow eye
  vec2 g7 = vCloth * 3., cell7 = floor(g7); float own7 = hash(vec3(cell7, vOne * 9.)), own7b = fract(own7 * 57.);
  vec2 q7 = fract(g7) - .5 + (vec2(own7, own7b) - .5) * .26; float far7 = length(q7), turn7 = atan(q7.y, q7.x) + own7 * 40.;
  float fan7 = abs(cos(turn7 * 2.5)), petal7 = (.30 + .10 * own7b) * (.52 + .48 * sqrt(fan7));
  #ifndef NO_DISCARD
    if (far7 > petal7) discard;
  #endif
  float eye7 = smoothstep(.075, .05, far7);
  diffuseColor.rgb *= mix(vec3(.72, .66, .74), vec3(1.2, 1.12, 1.1), own7b) * mix(.5, 1.1, smoothstep(.05, .3, far7)) * mix(.62, 1.04, smoothstep(.0, .5, fan7)) * (.8 + .4 * noise(vWorld * 7.));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .27, .045), eye7);
  bumpN = normalize(flatN + vec3(q7.x, .25, q7.y) * 1.2);
  glowColor = diffuseColor.rgb * uSunColor; glowing = .35 * max(0., -dot(worldFlat, uSun));
#elif KIND == 7 // Opposite leaves meet a fine stem. The two sides are staggered.
${LEAVES}  #ifndef NO_DISCARD
    if (!stem7 && (row7 < 0. || row7 >= 4. || abs(v7) > width7)) discard;
  #endif
  sprig.y = min(1., sprig.y);
  float vein7 = abs(fract(u7 * 7. - abs(v7) * 1.5) - .5);
  float rib7 = smoothstep(.044, .005, abs(v7)) + .38 * smoothstep(.09, .01, vein7);
  // A young sprig is light and yellow, an old one dark and green. All of them lie in shade close to the branch.
  float young7 = fract(shoot7 * 71.); young7 *= young7;
  diffuseColor.rgb *= mix(vec3(.58, .71, .64), vec3(1.58, 1.32, .78), mix(seed7, young7, .6)) * mix(vec3(.62, .84, .66), vec3(1.42, 1.32, 1.), young7) * (.32 + 1.16 * sprig.y);
  diffuseColor.rgb *= stem7 ? .48 : .88 + .45 * rib7 + .36 * abs(v7);
  diffuseColor.rgb *= .72 + .52 * noise(vWorld * 1.7);
  bumpN = normalize(flatN + vec3(side7 * v7, .25, v7));
  if (!stem7 && vViewPosition.z < 9.) {
    // Up close a leaf folds along its rib, so one half is darker. Its edge has dried, and rust sits in spots.
    float near7 = smoothstep(9., 4., vViewPosition.z), fold7 = clamp(v7 / max(.02, width7), -1., 1.), rust7 = noise(vec3(sprig * vec2(24., 46.), own7 + side7 * 3.));
    diffuseColor.rgb *= 1. + near7 * (.24 * fold7 * side7 - .3 * smoothstep(.62, .3, u7) + .22 * (rust7 - .5));
    float dry7 = max(smoothstep(.72, .84, rust7) * step(.45, fract(seed7 * 23.)), smoothstep(.72, .98, abs(fold7) + .3 * (rust7 - .5)) * step(.6, fract(seed7 * 41.)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .085, .03), .7 * dry7 * near7);
  }
  glowColor = diffuseColor.rgb * uSunColor * vec3(1.18, 1., .38);
  glowing = .42 * max(0., -dot(worldFlat, uSun)) * sprig.y;`;

export const CANOPY = /* glsl */ `#elif KIND == 21 // foliage seen from afar. Leaves gather in clumps with shade between them, and break up the edge.
  float clump21 = noise(vSpot * 1.15), spray21 = noise(vSpot * 3.1 + 5.), away21 = length(vViewPosition);
  float leaf21 = away21 > 220. ? .5 : mix(noise(vSpot * 6.5), .5, smoothstep(90., 220., away21)), tuft21 = clump21 * .36 + spray21 * .34 + leaf21 * .3;
  float edge21 = abs(dot(worldFlat, normalize(cameraPosition - vWorld)));
  if (away21 < 85.) {
    float detail21 = (noise(vSpot * 18.) - .5) * (1. - smoothstep(44., 85., away21));
    tuft21 += detail21 * .62;
    #ifndef NO_DISCARD
      if (tuft21 < .29 || edge21 < .36 + detail21 * .84) discard;
    #endif
  }
  #ifndef NO_DISCARD
    if (edge21 < (tuft21 - .3) * .95) discard;
  #endif
  float tree21 = fract(vOne * 23.);
  diffuseColor.rgb *= mix(vec3(.72, .9, .85), vec3(1.45, 1.22, .75), tree21 * tree21) * (.12 + 1.75 * tuft21) * mix(.32, 1.12, smoothstep(-.7, .75, flatN.y));
  bumpN = normalize(flatN + (vec3(spray21, leaf21, clump21) - .5) * 1.9);
#elif KIND == 40 // the leaves deep in a crown, seen in the gaps between those in front
  vec2 at40 = abs(flatN.y) > .6 ? vSpot.xz : vec2(along, vSpot.y);
  float tone40 = .22, sharp40 = 1. - smoothstep(.02, .07, fwidth(at40.x) + fwidth(at40.y));
  for (int k = 0; k < 3; k++) {
    vec2 q = at40 / .15 + float(k) * vec2(.37, .61), cell = floor(q); q = fract(q) - .5;
    float own = hash(vec3(cell, float(k) + vOne * 9.)), turn = own * 6.283;
    q = vec2(q.x * cos(turn) + q.y * sin(turn), q.y * cos(turn) - q.x * sin(turn));
    float blade = .23 * (1. - q.x * q.x * 4.6) - abs(q.y);
    tone40 = mix(tone40, (.7 + 2.4 * fract(own * 31.)) * (q.y > 0. ? 1. : .72) * (.75 + .25 * smoothstep(.0, .02, abs(q.y))), smoothstep(0., .03, blade) * step(.2, fract(own * 17.)));
  }
  #ifndef NO_DISCARD
    if (tone40 < .3 && sharp40 > .5 && abs(dot(worldFlat, normalize(cameraPosition - vWorld))) < .62) discard;
  #endif
  diffuseColor.rgb *= mix(1., tone40, sharp40) * mix(.7, 1.25, smoothstep(-.6, .8, flatN.y));`;
