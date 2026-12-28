// Spray: every wave that meets steep rock or a wall is thrown up, comes apart in drops and falls back.
import * as THREE from "three";
import { AIR } from "./air";
import { SEE_THROUGH, seeThrough, view } from "./drift";
import { shared } from "./paint";
import { SEA } from "./sea";

/** The time between two crests of the longest waves in `swell_`, how hard spray falls, and how far it goes to the sides for its height. It hangs a little, as large splashes seem to. */
const LAUNCH = /* glsl */ `const float PERIOD = 3.14159 / .46, FALL = 7.5, SPREAD = .8;`;
const VERTEX = /* glsl */ `
${AIR}
${SEA}
${LAUNCH}
in vec3 aSpot;
uniform vec3 uEye;
out vec2 vAt; out float vDeep; out vec3 vWorld; flat out float vSince, vSpeed, vSeed;
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  vec2 spot = aSpot.xy; float away = distance(spot, uEye.xz);
  if (away > 260.) return;
  // Neighbours are hit one after the other.
  float one = fract(float(gl_InstanceID) * .618), late = one * .9;
  float crests = swell_(spot, uTime - late).y, since = fract(crests) * PERIOD;
  vec4 lucky = vec4(hash(vec3(floor(crests), one * 90., 1.)), hash(vec3(floor(crests), one * 90., 2.)), 0., 0.);
  float high = runs(fromShaft(spot), chart(spot).r), peak = swell_(spot, uTime - late - since).x;
  float force = high * aSpot.z * smoothstep(-.5, 1.1, peak) * mix(.4, 1.25, lucky.x);
  float speed = 9.5 * sqrt(force), life = 2. * speed / FALL;
  if (force < .06 || since > life * 1.1) return;
  float wide = SPREAD * speed * (since + .45), tall = 1.15 * speed * (1.15 * speed / (2. * FALL) + .12);
  vec3 base = vec3(spot.x, STILL + height_(spot, peak, high) - .5, spot.y);
  vec3 side = normalize(vec3(uEye.z - spot.y, 0., spot.x - uEye.x));
  vAt = vec2(position.x * wide, position.y * (tall + .6) - .6);
  vWorld = base + side * vAt.x + vec3(0., vAt.y, 0.) + vec3(BREEZE.x, 0., BREEZE.y) * since * since * .35;
  vSince = since; vSpeed = speed; vSeed = lucky.y * 60. + one * 30.;
  vec4 v = viewMatrix * vec4(vWorld, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const FRAGMENT = /* glsl */ `${SEE_THROUGH}
${LAUNCH}
in vec2 vAt; in float vDeep; in vec3 vWorld; flat in float vSince, vSpeed, vSeed;
void main() {
  // Every drop keeps the speed it was thrown with, so the pattern is laid out by speed and opens up on its own.
  float since = vSince + .12;
  vec2 thrown = vec2(vAt.x / (SPREAD * (vSince + .45)), (vAt.y + .5 * FALL * vSince * vSince) / since) / vSpeed;
  float life = vSince * FALL / (2. * vSpeed);
  // Jets of uneven height, highest in the middle.
  float jet = noise(vec3(thrown.x * 4., vSeed, 1.)) * .55 + noise(vec3(thrown.x * 13., vSeed, 5.)) * .3 + noise(vec3(thrown.x * 37., vSeed, 9.)) * .15;
  float top = sqrt(max(0., 1. - thrown.x * thrown.x)) * mix(.5, 1.15, smoothstep(.2, .85, jet));
  float under = top - thrown.y;
  if (under < 0. || abs(thrown.x) > 1.) discard;
  vec3 at = vec3(thrown * vec2(9., 5.), vSeed);
  float sheet = noise(at * .8) * .34 + noise(at * vec3(2.6, 1.5, 1.) + 5.) * .30 + noise(at * vec3(6.5, 3.2, 1.) + 9.) * .22 + noise(at * vec3(15., 7., 1.) + 2.) * .14;
  float drops = noise(vec3(thrown * vec2(46., 30.), vSeed + 3.));
  // Close by, a clot turns out to be many small drops.
  float near_ = smoothstep(20., 7., vDeep), fine = near_ > 0. ? noise(vec3(thrown * vec2(130., 85.), vSeed + 7.)) * .6 + noise(vec3(thrown * vec2(290., 190.), vSeed + 8.)) * .4 : .5;
  drops = mix(drops, fine, .6 * near_);
  // First it is a white sheet, then strings, and at last single drops.
  float torn = mix(.36, .66, smoothstep(0., .75, life)) + .14 * smoothstep(.35, .0, under), body_ = smoothstep(torn, torn + .26, sheet + .30 * (drops - .5));
  float loose = smoothstep(mix(.70, .60, near_), mix(.80, .70, near_), drops) * smoothstep(.1, .4, life) * smoothstep(torn - .28, torn, sheet);
  body_ *= mix(1., smoothstep(.36, .62, fine + .25 * (sheet - torn)), near_ * smoothstep(0., .3, life));
  float mist = .24 * smoothstep(.3, .75, noise(vec3(vAt * .8, vSeed + uTime * .3)) * .6 + noise(vec3(vAt * 2.3, vSeed + uTime * .4)) * .4) * smoothstep(0., .4, life) * smoothstep(0., .45, under);
  float a = max(max(body_ * .78, loose * .55), mist) * smoothstep(0., .16, under) * smoothstep(1.08, .72, life) * smoothstep(1., .55, abs(thrown.x));
  a *= smoothstep(0., .5, gap(vDeep)) * smoothstep(1.5, 7., vDeep) * smoothstep(260., 180., vDeep);
  if (a < .01) discard;
  // White water takes light from all around, and glows with the sun behind it.
  vec3 lit = uAirLight * mix(.45, 1., skyOpen(vWorld.y)) * (.30 + .42 * sheet + .12 * drops);
  float behind = pow(max(0., dot(normalize(vWorld - uEye), uSun)), 4.);
  lit += uSunColor * sunThrough(vWorld, uSun) * (.12 + .20 * drops + .55 * behind * (1. - .5 * body_));
  c = vec4(lit * a, a);
}`;

export function drawSpray(spots: { x: number; z: number; steep: number }[]) {
  const sheet = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = sheet.index;
  geometry.setAttribute("position", sheet.getAttribute("position"));
  geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(Float32Array.from(spots.flatMap(({ x, z, steep }) => [x, z, steep])), 3));
  geometry.instanceCount = spots.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, ...view }, ...seeThrough }));
  mesh.frustumCulled = false;
  return mesh;
}
