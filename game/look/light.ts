// GLSL shared by the surfaces and the final picture: noise, the two skies and the spectrum that shadows are made of.
import { Vector3 } from "three";
import { STEAM } from "../world/level";

export const SUN = new Vector3(0.36, 0.5, -0.79).normalize();
const vec = (v: Vector3) => `vec3(${v.toArray().map((n) => n.toFixed(5))})`;

export const LAMPS = 14;
export const PULSES = 6;
/** The last one is the light through the hole Pim makes. */
export const SHAFTS = 6;

export const LIGHT = /* glsl */ `
const vec3 SUN = ${vec(SUN)};
const float STEAM = ${STEAM.toFixed(1)};

float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * .6 + noise(p * 2.3 + 7.) * .4; }

/** Shadow colour by metres from whatever casts it: ink blue at the contact, gold far away. */
vec3 spectrum(float metres) {
  float x = log2(1. + max(0., metres));
  vec3 c = mix(vec3(.10, .13, .52), vec3(.34, .20, .78), smoothstep(0., 1.5, x));
  c = mix(c, vec3(.87, .27, .66), smoothstep(1.4, 3.0, x));
  c = mix(c, vec3(1., .50, .42), smoothstep(2.9, 4.1, x));
  c = mix(c, vec3(1., .79, .46), smoothstep(4.0, 5.2, x));
  return mix(c, vec3(.72, .92, .82), smoothstep(5.2, 6.6, x));
}
/** The same colours in flat brushed bands. */
vec3 banded(float metres, float brush) {
  float x = log2(1. + max(0., metres)) * 2.2 + (brush - .5) * .9;
  float step_ = floor(x) + smoothstep(.42, .58, fract(x));
  return mix(spectrum(exp2(step_ / 2.2) - 1.), spectrum(metres), .35);
}

/** Marbled contour lines: x is the band, y is the line between bands. */
vec2 marble(vec2 p, float time) {
  vec2 q = vec2(noise(vec3(p * .021, time * .05)), noise(vec3(p * .021 + 40., time * .05)));
  float v = noise(vec3(p * .012 + q * 1.9, time * .03)) * 5. + noise(vec3(p * .05 + q * 3., time * .06)) * .8;
  float f = abs(fract(v) - .5);
  return vec2(v, 1. - smoothstep(.0, .5, (.5 - f) / max(fwidth(v) * 1.6, .035)));
}

/** Day over the steam: mint at the top, warm white at the horizon, and the sun as a set of thin rings. */
vec3 day(vec3 d) {
  vec3 c = mix(vec3(1., .955, .86), vec3(.80, .93, .86), smoothstep(-.02, .42, d.y));
  c = mix(c, vec3(.42, .72, .78), smoothstep(.35, 1., d.y));
  float a = acos(clamp(dot(d, SUN), -1., 1.));
  c = mix(c, vec3(1., .99, .95), exp(-a * 3.2) * .9);
  c = mix(c, vec3(1.), smoothstep(.066, .062, a));
  for (int i = 0; i < 4; i++) {
    float r = .125 + float(i) * (.075 + float(i) * .014);
    float line = smoothstep(.0045, .0015, abs(a - r));
    c = mix(c, spectrum(exp2(float(i) * 1.45 + .4)), line * (.85 - float(i) * .14));
  }
  // Long flat clouds, drawn as contours.
  float az = atan(d.x, -d.z);
  float cloud = fbm(vec3(az * 2.6, d.y * 13., 3.)) - smoothstep(.14, .7, d.y) * .3 - smoothstep(.10, .0, d.y) * .3;
  c = mix(c, vec3(1., .98, .94), smoothstep(.55, .565, cloud) * .75);
  c = mix(c, vec3(.96, .72, .66), smoothstep(.012, .004, abs(cloud - .555)) * .5);
  return c;
}
/** The air under the steam: a luminous ceiling over deep blue streets. */
vec3 night(vec3 d) {
  vec3 c = mix(vec3(.045, .050, .150), vec3(.13, .17, .30), smoothstep(-.25, .12, d.y));
  return mix(c, vec3(.28, .47, .54), smoothstep(.05, .8, d.y));
}`;

/** Lamps close to the camera, as position with reach, and colour. */
export const LAMP_UNIFORMS = /* glsl */ `uniform vec4 uLamp[${LAMPS}]; uniform vec3 uGlow[${LAMPS}];`;
/** Sun that falls through openings in the deck: x, z, radius and strength. */
export const SHAFT_UNIFORMS = /* glsl */ `uniform vec4 uShaft[${SHAFTS}];`;
/** Rings that run out through the city from footfalls, hooks and landings: position, then age, strength and hue. */
export const PULSE_UNIFORMS = /* glsl */ `
uniform vec4 uPulse[${PULSES}]; uniform vec2 uRing[${PULSES}];
vec4 pulses(vec3 p) {
  vec4 sum = vec4(0.);
  for (int i = 0; i < ${PULSES}; i++) {
    float age = uPulse[i].w, power = uRing[i].x;
    if (power <= 0.) continue;
    float d = distance(p, uPulse[i].xyz), front = age * 52.;
    float w = smoothstep(front + .6, front - .4, d) * smoothstep(front - 16. * power - 3., front, d) * exp(-age * 1.7) * power;
    sum += vec4(spectrum(exp2(uRing[i].y + (front - d) * .16)), 1.) * w;
  }
  return sum;
}`;
