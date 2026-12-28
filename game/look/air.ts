// The air both halves of the city share: noise, haze, and the steam that drifts between them.
import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping, Vector3 } from "three";
import { QUAY, STEAM, STREET } from "../world/level";

export const LAMPS = 14;

/** The noise repeats after this many steps. */
const GRID = 128;
const fract = (x: number) => x - Math.floor(x);
/** `hash` in `AIR`, so that banks of steam stay where the views were composed around them. */
function hash(x: number, y: number, z: number) {
  const [a, b, c] = [fract(x * 0.1031), fract(y * 0.103), fract(z * 0.0973)];
  const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33);
  return fract((a + b + 2 * d) * (c + d));
}
/** The random values behind `noise`. One look at a picture is much quicker than working out the eight around a spot. */
export function noiseGrid() {
  const step = (i: number) => ((i + GRID / 2) % GRID) - GRID / 2;
  const values = Uint8Array.from({ length: GRID ** 3 }, (_, i) => hash(step(i % GRID), step(Math.floor(i / GRID) % GRID), step(Math.floor(i / GRID ** 2))) * 255);
  const grid = new Data3DTexture(values, GRID, GRID, GRID);
  grid.format = RedFormat;
  grid.minFilter = grid.magFilter = LinearFilter;
  grid.wrapS = grid.wrapT = grid.wrapR = RepeatWrapping;
  grid.needsUpdate = true;
  return grid;
}

export const AIR = /* glsl */ `
const float STEAM = ${STEAM.toFixed(1)}, STREET = ${STREET.toFixed(1)};
/** Where the wind blows, on the map. */
const vec2 BREEZE = vec2(.91, .41);
uniform float uTime, uSteam, uHaze, uOpen;
/** Where the steam thins for a falling Pim: x, z, strength and radius. */
uniform vec4 uRift;

float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
uniform highp sampler3D uNoise;
/** Random values on a grid, blended smoothly in between. */
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  return textureLod(uNoise, (i + f * f * (3. - 2. * f) + .5) / ${GRID.toFixed(1)}, 0.).r;
}
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.3 + 19.) * .16; }

/** How much steam hangs over a spot on the map, from 0 to 1. It gathers in banks and leaves gaps. It rises from the city, so few banks get out over the harbor. */
float bank(vec2 p) {
  float n = noise(vec3(p * .013 + uTime * vec2(.004, .012), 3.)) * .65 + noise(vec3(p * .037 - uTime * vec2(.01, 0.), 8.)) * .35 - .10 * smoothstep(${(QUAY + 90).toFixed(1)}, ${(QUAY - 30).toFixed(1)}, p.y);
  float rift = smoothstep(uRift.w + 9., uRift.w - 3., distance(p, uRift.xy)) * uRift.z;
  return smoothstep(.38, .72, n) * (1. - .85 * rift);
}
/** How far the steam has risen or sunk over a spot, in meters. \`lump\` is the share of it that differs within a bank, from 0 to 1. */
float swell(vec2 p, out float lump) { lump = noise(vec3(p * .045 + uTime * vec2(0., .02), 6.)); return (noise(vec3(p * .011 - uTime * vec2(.006, .003), 5.)) - .5) * 34. + (lump - .5) * 13.; }
float swell(vec2 p) { float lump; return swell(p, lump); }
/** Share of the sun that comes through the steam to a point. */
float sunThrough(vec3 p, vec3 sun) {
  float under = smoothstep(STEAM + 5., STEAM - 6., p.y);
  if (under <= 0.) return 1.;
  vec2 at = p.xz + sun.xz / max(.12, sun.y) * max(0., STEAM - p.y);
  return mix(1., exp(-uSteam * (.5 + 5. * bank(at))), under);
}
/** Share of the sky that a point can see, which shrinks on the way down into the streets. */
float skyOpen(float y) { return mix(1., .42, smoothstep(STEAM + 8., STREET + 4., y) * (1. - uOpen)); }
`;

export const direction = (around: number, up: number) => {
  const a = (around * Math.PI) / 180;
  const h = (up * Math.PI) / 180;
  return new Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
};
