/** Where long grass grows in drifts across open ground, from 0 where the earth is bare to 1 in the middle of a drift. */
export function driftAt(x: number, z: number) {
  const [a, b] = [x + 2.2 * Math.sin(z * 0.37), z + 2.6 * Math.sin(x * 0.29)];
  return 0.5 + 0.25 * Math.sin(a * 0.61) + 0.25 * Math.sin(b * 0.83 + 1.1 * Math.sin(a * 0.23));
}
/** The same drifts for the ground under them. */
export const DRIFT = /* glsl */ `
float driftAt(vec2 p) {
  vec2 q = p + vec2(2.2, 2.6) * sin(p.yx * vec2(.37, .29));
  return .5 + .25 * sin(q.x * .61) + .25 * sin(q.y * .83 + 1.1 * sin(q.x * .23));
}
`;

export const PITCH = /* glsl */ `#elif KIND == 4 // a football pitch: mown bands and painted lines
  if (flatN.y > .5) {
    float blade = noise(vSpot * vec3(38., 1., 38.)) * .5 + noise(vSpot * vec3(9., 1., 9.)) * .5;
    float growth = noise(vSpot * vec3(.83, 1., 1.4));
    vec2 p = vSpot.xz - vec2(0., -84.);
    // Somebody pushes the mower by eye: the bands wander, no two are as wide or as pale, and in places a strip is missed between them.
    float lane4 = (p.x + 1.9 * (noise(vec3(p.x * .23, 2., p.y * .09)) - .5)) / 2.28 + .5, id4 = floor(lane4), in4 = lane4 - id4;
    vec2 pale4 = vec2(hash(vec3(id4 - 1., 4., 1.)), hash(vec3(id4, 4., 1.))) * .17 + vec2(mod(id4 + 1., 2.), mod(id4, 2.)) * .38 + .68;
    float band4 = mix(pale4.x, pale4.y, smoothstep(0., .06 + .1 * growth, in4)) - .16 * smoothstep(.045, .0, abs(in4 - .03)) * smoothstep(.5, .62, growth);
    // Play runs from goal to goal: down both wings and in towards the boxes, slantwise over the middle, and out to the bench.
    float sway4 = 1.6 * (growth - .5), reach4 = smoothstep(11.6, 9., abs(p.x));
    float run4 = min(abs(p.y - 10.4 + .052 * p.x * p.x + sway4), abs(p.y + 9.1 - .034 * (p.x - 1.5) * (p.x - 1.5) + sway4) * 1.25);
    run4 = min(run4, abs(p.y - .52 * p.x - 1.1 * sin(p.x * .5) + sway4) * 1.4);
    run4 = min(run4, p.x > 0. ? abs(p.y - .72 * p.x + sway4) * 1.6 : 9.);
    float trod4 = smoothstep(1.15, .1, run4) * reach4;
    diffuseColor.rgb *= mix(band4, .98, .45 * trod4) * (.46 + .68 * blade + .38 * growth);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.135, .125, .052) * (.45 + 1.1 * blade), .5 * trod4);
    float line = min(abs(abs(p.x) - 11.4), abs(abs(p.y) - 15.6));
    line = max(abs(p.x) - 11.4, abs(p.y) - 15.6) > .1 ? 9. : min(min(line, abs(p.x)), abs(length(p) - 4.));
    vec2 boxEdge = vec2(7.7 - abs(p.x), abs(p.y) - 4.5);
    if (abs(p.x) < 11.4) line = min(line, abs(max(boxEdge.x, boxEdge.y)));
    float grass = min(length(p * vec2(.61, .78)), length(vec2((abs(p.x) - 10.62) * .78, p.y * .48)));
    // Bare earth in the goalmouths, thin grass along the chalk and scattered divots.
    float torn = (blade - .5) * 1.45 + (growth - .5) * 1.25;
    float wear = 1. - smoothstep(.26, 1.87, grass + torn);
    wear = max(wear, .52 * (1. - smoothstep(.03, .45, line + torn * .5)));
    wear = max(wear, .68 * smoothstep(.57, .81, torn));
    wear = max(wear, .66 * trod4 * smoothstep(.12, .62, torn + .2 * trod4));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.23, .143, .067) * (.36 + blade), wear * .94);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55), (1. - smoothstep(.04, .07, line)) * smoothstep(.21, .49, blade - wear * .19));
  }`;

export const GROUND_COVER = /* glsl */ `#elif KIND == 43 // one leaf of a garden plant, with its midrib in the middle of the texture. Stalks have no number.
  if (vCloth.x > 1.5) {
    float leaf43 = floor(vCloth.x), across43 = (vCloth.x - leaf43 - .5) / .4, along43 = vCloth.y, seed43 = hash(vec3(leaf43, 5., vOne)), soft43 = fwidth(along43) * 7.;
    float vein43 = abs(fract(along43 * 6. - abs(across43) * 1.1) - .5), near43 = smoothstep(.9, .2, soft43);
    float rib43 = smoothstep(.10 + soft43 * .2, .03, abs(across43)), side43 = smoothstep(.12 + soft43 * .4, .0, vein43) * near43;
    // Young leaves are pale and yellow, old ones dark. Some have dried from the tip.
    diffuseColor.rgb *= mix(vec3(.68, .84, .66), vec3(1.42, 1.22, .74), seed43 * seed43) * (.72 + .42 * along43);
    diffuseColor.rgb *= 1. + .42 * rib43 * near43 + .2 * side43 - .16 * smoothstep(.2, .0, vein43 - .3) * near43;
    diffuseColor.rgb *= .86 + .28 * noise(vWorld * 23.);
    float dry43 = step(.86, fract(seed43 * 31.)) * smoothstep(.62, .9, along43 + .25 * (noise(vWorld * 60.) - .5) + .12 * abs(across43));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .095, .035), dry43 * .85);
    // The upper side is waxed. The lower side is pale and dull.
    if (!FRONT_) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .17, .09), .35); roughHere = .85; }
    roughHere += .3 * dry43;
    bumpN = normalize(bumpN + skinned(flatN, vec2(across43, along43), vec2(0., near43 * .5 * (fract(along43 * 6. - abs(across43) * 1.1) - .5))) - flatN);
    glowColor = diffuseColor.rgb * uSunColor * vec3(1.18, 1., .38);
    glowing = .5 * max(0., -dot(worldFlat, uSun)) * (1. - .5 * rib43);
  }
#elif KIND == 44 // One blade of grass. A tuft is green or dry as a whole, and dries from the tips. Ears lie above 1.
  float blade44 = hash(vec3(floor(vCloth.x), 9., vOne)), age44 = clamp(vOne * .7 + blade44 * .5 - .1, 0., 1.), up44 = min(vCloth.y, 1.);
  vec3 dry44 = mix(vec3(1.05, .86, .62), vec3(1.5, 1.32, 1.05), blade44), green44 = mix(vec3(.48, .8, .4), vec3(.92, 1.24, .6), blade44);
  diffuseColor.rgb *= mix(green44, dry44, smoothstep(.25, .8, age44 + .45 * up44 - .15)) * mix(.42, 1.08, smoothstep(0., .8, up44));
  if (vCloth.y > 1.02) diffuseColor.rgb *= vec3(.82, .66, .5);`;
