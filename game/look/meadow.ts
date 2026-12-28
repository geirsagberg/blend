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
