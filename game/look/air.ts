// The air both halves of the city share: noise, haze, and the steam that drifts between them.
import { Vector3 } from "three";
import { STEAM, STREET } from "../world/level";

export const LAMPS = 14;

export const AIR = /* glsl */ `
const float STEAM = ${STEAM.toFixed(1)}, STREET = ${STREET.toFixed(1)};
uniform float uTime, uSteam, uHaze, uOpen;
/** Where the steam thins for a falling Pim: x, z, strength and radius. */
uniform vec4 uRift;

float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.3 + 19.) * .16; }

/** How much steam hangs over a spot on the map, from 0 to 1. It gathers in banks and leaves gaps. */
float bank(vec2 p) {
  float n = noise(vec3(p * .013 + uTime * vec2(.004, .012), 3.)) * .65 + noise(vec3(p * .037 - uTime * vec2(.01, 0.), 8.)) * .35;
  float rift = smoothstep(uRift.w + 9., uRift.w - 3., distance(p, uRift.xy)) * uRift.z;
  return smoothstep(.38, .72, n) * (1. - .85 * rift);
}
/** How far the steam has risen or sunk over a spot, in meters. */
float swell(vec2 p) { return (noise(vec3(p * .011 - uTime * vec2(.006, .003), 5.)) - .5) * 34. + (noise(vec3(p * .045 + uTime * vec2(0., .02), 6.)) - .5) * 7.; }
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
