// The sky, and the haze that distance fades into. Everything that puts air in front of the city reads them.
/** Needs `uSun`, `uSunColor` and `uBlend` from `shared`, and the rest from `view`. */
export const SKY = /* glsl */ `
uniform sampler2D uSky, uSkyNext; uniform vec3 uSkyColor, uSkyColorNext, uSun, uSunColor; uniform float uBlend;
/** A color of its own for the haze, how much of it there is, and how far away the haze begins. */
uniform vec4 uVeil; uniform float uVeiled;
/** The color that a deep street gives the light of the sky in its haze and steam, as a factor. */
uniform vec3 uAirTint;
/** How far each sky is turned, and how hard its clouds stand out. */
uniform vec2 uSkyShape, uSkyShapeNext;
vec3 oneSky(sampler2D picture, vec2 shape, vec3 color, vec3 d, float blur) {
  vec2 at = vec2(fract(atan(d.x, -d.z) / 6.28318 + .5 + shape.x), clamp(asin(clamp(d.y, -1., 1.)) / 1.5708, .015, .995));
  vec3 s = textureLod(picture, at, blur).rgb;
  s = s * s * 8.; float l = max(1e-3, dot(s, vec3(.33)));
  return s * pow(l, shape.y - 1.) * color;
}
/** Light from the sky in a direction, on its way from one weather to the next. Below the horizon it stays the color of the haze. */
vec3 sky(vec3 d, float blur) {
  vec3 now = uBlend < 1. ? oneSky(uSky, uSkyShape, uSkyColor, d, blur) : vec3(0.);
  return uBlend > 0. ? mix(now, oneSky(uSkyNext, uSkyShapeNext, uSkyColorNext, d, blur), uBlend) : now;
}
/** The color distance fades to, brighter towards the sun but never white. */
vec3 hazeColor(vec3 d) {
  float towards = max(0., dot(d, uSun));
  vec3 c = sky(normalize(vec3(d.x, .10 + max(0., d.y), d.z)), 6.) * uAirTint * .9 + uSunColor * (pow(towards, 5.) * .03 + pow(towards, 40.) * .05);
  float l = dot(c, vec3(.33)) / .34;
  c = mix(c, dot(c, vec3(.33)) * uVeil.rgb, uVeiled);
  return c / sqrt(1. + l * l);
}
`;

/** How the haze lies over what is far away. It comes after `AIR` and `SKY`. */
export const HAZE = /* glsl */ `
/** Share of something \`dist\` meters away that is lost in the haze, for its height and that of the eye. Haze is thicker low down. */
float hazed(float dist, float y, float eyeY) {
  float low = exp(-max(0., min(y, eyeY) - STREET) / 60.);
  return 1. - exp(-pow(max(0., dist - uVeil.w) * uHaze * mix(.0011, .0024, low), 1.15));
}
/** The light of the haze in front of it. */
vec3 hazeAt(vec3 d, float y, float eyeY) { return hazeColor(d) * mix(1., skyOpen(mix(y, eyeY, .5)), .75); }
`;
