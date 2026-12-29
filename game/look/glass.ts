// The shine of the amber glass in the solar sails.

/**
 * `mirrors` is the share of light the glass mirrors head-on. `dry` and `rain` say how rough it is in those weathers,
 * `body` how much of its own color shows on the side the sun is on, and `lean` how far each pane sits from flat.
 * Gray clouds would turn the glass gray, so in rain more of its own color shows and it tints what it mirrors.
 */
export const GLOSSES = {
  satin: { mirrors: 0.12, dry: 0.2, rain: 0.4, body: 0.5, lean: 0.03 },
  glass: { mirrors: 0.3, dry: 0.1, rain: 0.32, body: 0.25, lean: 0.05 },
  mirror: { mirrors: 0.5, dry: 0.06, rain: 0.26, body: 0.12, lean: 0.07 },
};

/** The address picks one, such as `?gloss=mirror`, and so does `bun run capture --gloss mirror`. */
const asked = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("gloss");
const { mirrors, dry, rain, body, lean } = GLOSSES[asked as keyof typeof GLOSSES] ?? GLOSSES.glass;
const number = (value: number) => value.toFixed(3);

/** Changes the surface of a sail after the rain has wet it. `leading` is 1 on the lattice between the panes. */
export const SAIL_PANES = /* glsl */ `
#ifdef SAIL
{
  // Each pane mirrors its own patch of sky. Far away they lie flat, or they would sparkle.
  vec2 cell_ = KIND == 3 ? vCloth * vec2(45., 9.) : vCloth * vec2(45., 13.) + .5, across_ = fwidth(cell_), pane_ = floor(cell_);
  vec3 off_ = vec3(hash(vec3(pane_, vOne * 31.)), hash(vec3(pane_, vOne * 31. + 7.)), hash(vec3(pane_, vOne * 31. + 13.))) - .5;
  bumpN = normalize(flatN + off_ * ${number(lean)} * smoothstep(.5, .15, max(across_.x, across_.y)));
  // Rain lies on the glass in beads and dulls it.
  roughHere = mix(mix(${number(dry)}, ${number(rain)}, uRain), .6, leading);
  wetHere = 0.;
  // With the sun behind it the glass glows. On the side of the sun it mirrors the sky instead.
  float body_ = mix(1., mix(${number(body)}, .55, uRain), smoothstep(-.2, .2, dot(worldFlat, uSun))) * (1. - .6 * leading);
  diffuseColor.rgb *= body_; glowing *= body_;
}
#endif
`;

/** Makes the panes mirror more than plain glass does. */
export const SAIL_MIRRORS = /* glsl */ `
#ifdef SAIL
  vec3 amber_ = diffuseColor.rgb / max(.001, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
  material.specularColorBlended = mix(${number(mirrors)} * mix(vec3(1.), .9 * amber_, uRain), material.specularColorBlended, leading);
#endif
`;
