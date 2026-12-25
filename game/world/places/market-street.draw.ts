// The air of market street: a shaft of daylight, rain between the houses, steam from the soup, and what the wet slates mirror.
import * as THREE from "three";
import { AIR } from "../../look/air";
import { view } from "../../look/drift";
import { shared } from "../../look/paint";
import { STREET } from "../level";
import { random } from "../place";
import type { Drawing } from "./draw";
import { EDGES, HEMS, LANE, LANTERNS, POTS, SHAFT, SHEETS, SLATE } from "./market-street";

/** How many lanterns the slates mirror at once. */
const NEAR = 30;
/** How wide the shaft is where it meets the paving, and up between the decks. */
const [FOOT, HEAD] = [8, 5];

const own = {
  uTop: { value: SHAFT.top },
  uFoot: { value: SHAFT.foot },
  uFlame: { value: Array.from({ length: NEAR }, () => new THREE.Vector3(0, 1e4, 0)) },
  /** How far down in the street the eye is, from 0 above the roofs to 1. */
  uDeep: { value: 0 },
};
const HEADER = /* glsl */ `
precision highp float; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel;
uniform vec3 uAirLight, uEye, uTop, uFoot; uniform float uRain, uWet, uLampPower, uDeep;
${AIR}
/** Distance to the world behind, less the distance to this. */
float gap(float deep) { vec2 uv = gl_FragCoord.xy * uPixel; if (texture(uData, uv).w > 3.5) return -1.; float z = texture(uDepth, uv).r * 2. - 1.; return 2. * .12 * 3000. / (3000.12 - z * 2999.88) - deep; }
`;
const see = (vertexShader: string, fragmentShader: string, add = false) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader: HEADER + fragmentShader, uniforms: { ...shared, ...view, ...own },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
  });

/** The shaft is one sheet that turns about its own axis to face the eye. */
const SHAFT_VERTEX = /* glsl */ `
uniform vec3 uTop, uFoot, uEye; out vec2 vAt; out float vDeep; out vec3 vSpot;
void main() {
  vec3 axis = normalize(uTop - uFoot), middle = mix(uFoot, uTop, position.y), side = normalize(cross(axis, uEye - middle));
  vAt = vec2(position.x * 2., position.y); vSpot = middle + side * position.x * 2. * mix(${FOOT.toFixed(1)}, ${HEAD.toFixed(1)}, position.y);
  vec4 v = viewMatrix * vec4(vSpot, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const SHAFT_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep; in vec3 vSpot;
void main() {
  float room = gap(vDeep); if (room < -2.) discard;
  float across = exp(-vAt.x * vAt.x * 5.) * smoothstep(1., .6, abs(vAt.x)), core = exp(-vAt.x * vAt.x * 30.);
  float bands = .75 + .5 * noise(vec3(vAt.x * 3.5, vAt.y * .8 + uTime * .03, 2.));
  float falling = .92 + .16 * noise(vec3(vAt.x * 70., vAt.y * 12. + uTime * 1.6, 5.)) * uRain;
  float high = mix(1., .42, smoothstep(.05, .45, vAt.y)) * smoothstep(1., .55, vAt.y) * smoothstep(-.02, .06, vAt.y);
  float a = (across * .75 + core * .45) * bands * falling * high * smoothstep(-2., 2.5, room) * (.35 + .65 * uDeep);
  c = vec4(vec3(.78, .96, .88) * uAirLight * 4.4 * a, 0.);
}`;

/** A sheet just over the paving that holds only what the wet slates throw back. */
const MIRROR_VERTEX = /* glsl */ `
out vec3 vAt; out float vDeep;
void main() { vAt = position; vec4 v = viewMatrix * vec4(position, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v; }`;
const MIRROR_FRAGMENT = /* glsl */ `
in vec3 vAt; in float vDeep; uniform vec3 uFlame[${NEAR}];
/** Light from one point, off a surface of small ripples that lean every way. */
float glint(vec3 to, vec3 eye, vec2 lean, float spread) {
  vec3 h = normalize(to) + eye; vec2 s = h.xz / h.y - lean;
  return exp(-dot(s, s) / spread);
}
void main() {
  if (gap(vDeep) < -.06) discard;
  vec3 eye = normalize(uEye - vAt); float away = distance(uEye, vAt);
  // Every slate leans its own way, and water shivers on top of it.
  bool lane = abs(vAt.x - ${LANE.x.toFixed(1)}) < ${(LANE.wide / 2).toFixed(1)};
  float course = floor((${LANE.from.toFixed(1)} - vAt.z) / ${SLATE.deep}), along = fract((${LANE.from.toFixed(1)} - vAt.z) / ${SLATE.deep});
  float across_ = (vAt.x - ${LANE.x.toFixed(1)}) / ${SLATE.wide} + mod(course, 2.) * .5;
  float stone = hash(vec3(floor(across_), course, 3.)), other = hash(vec3(floor(across_), course, 8.));
  float fade = smoothstep(70., 25., away);
  float seam = lane ? mix(1., smoothstep(.0, .07, along) * smoothstep(1., .93, along) * smoothstep(0., .04, fract(across_)) * smoothstep(1., .96, fract(across_)), fade) : .8;
  vec2 lean = (vec2(stone, other) - .5) * (lane ? .05 : .02);
  vec2 q = vAt.xz * vec2(2.3, 3.4);
  lean += (vec2(noise(vec3(q, uTime * .6)), noise(vec3(q + 31., uTime * .6))) - .5) * .11 + (vec2(noise(vec3(q * 4.3, uTime * 1.4)), noise(vec3(q * 4.3 + 17., uTime * 1.4))) - .5) * .10;
  lean *= vec2(.42, 1.);
  float film = seam * (.35 + .65 * other) * (.45 + .75 * noise(vec3(vAt.xz * .9, 7.)));
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${NEAR}; i++) {
    vec3 to = uFlame[i] - vAt; float d = length(to);
    if (d > 40.) continue;
    float facing = .05 + .95 * pow(1. - max(0., dot(eye, normalize(normalize(to) + eye))), 4.);
    sum += vec3(1., .52, .16) * glint(to, eye, lean, .0036) * facing * (1. - d / 40.) * 15.;
  }
  sum *= uLampPower;
  // The shaft is a long light, taken a piece at a time.
  float pale = 0.;
  for (int i = 0; i < 7; i++) {
    vec3 to = mix(uFoot, uTop, .03 + .11 * float(i)) - vAt;
    float facing = .04 + .96 * pow(1. - max(0., dot(eye, normalize(normalize(to) + eye))), 4.);
    pale += glint(to, eye, lean, .012) * facing * (1. - .1 * float(i));
  }
  sum += vec3(.62, .9, .86) * uAirLight * pale * 11.;
  // The paving under the well is lit itself.
  float under = exp(-dot(vAt.xz - uFoot.xz, vAt.xz - uFoot.xz) / 26.);
  sum += vec3(.62, .9, .86) * uAirLight * under * 2.6;
  // Rain stands up in sparks where it hits.
  float spark = smoothstep(.80, .92, noise(vec3(vAt.xz * vec2(30., 44.), uTime * 3.))) * smoothstep(16., 5., away) * uRain;
  sum += uAirLight * spark * .4;
  c = vec4(sum * film * uWet * uDeep * exp(-away * .008), 0.);
}`;

/** Longer and closer drops than the open sky has, because the houses keep the wind out. */
const RAIN_VERTEX = /* glsl */ `
in vec4 seed; uniform float uTime, uRain, uDeep; uniform vec3 uEye; out vec2 vAt; out float vDeep, vShow, vOne;
void main() {
  vec3 fall = vec3(.9, -17., .5), box = vec3(30., 20., 30.);
  vec3 at = mod(seed.xyz * box + fall * uTime * (.8 + .4 * seed.w) - uEye, box) - box * .5 + uEye;
  vec3 along = normalize(fall), side = normalize(cross(along, normalize(uEye - at)));
  float near = distance(at, uEye);
  vShow = uRain * uDeep * smoothstep(1.2, 3.5, near) * smoothstep(15., 9., near); vOne = seed.w;
  at += along * position.y * (.55 + .5 * seed.w) + side * position.x * (.002 + .0016 * near);
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const RAIN_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow, vOne;
void main() {
  if (vShow < .01 || gap(vDeep) < 0.) discard;
  float a = (1. - vAt.x * vAt.x) * (1. - vAt.y * vAt.y) * vShow * (.1 + .32 * vOne * vOne);
  c = vec4(vec3(.95, .92, .88) * uAirLight * 5.2 * a, a * .25);
}`;

/** Rain that breaks on an edge, and drops that fall from a hem. `aFall` is how far a drop has to fall. */
const SPLASH_VERTEX = /* glsl */ `
in vec3 aSpot; in vec2 aFall; uniform float uTime, uRain, uDeep; uniform vec3 uEye; out vec2 vAt; out float vDeep, vShow;
void main() {
  bool drip = aFall.x > 0.; float near = distance(aSpot, uEye), beat = fract(uTime * (drip ? .9 : 2.2 + aFall.y) + aFall.y * 61.);
  vec3 at = aSpot, side = normalize(cross(vec3(0., 1., 0.), uEye - at));
  float fall = 4.9 * beat * beat / .81, tall = drip ? .05 + .16 * beat : .03 + .05 * aFall.y;
  if (drip) at.y -= fall; else at.y += .02 + .05 * beat;
  tall *= smoothstep(-1., 7., near);
  vShow = uRain * uDeep * smoothstep(60., 20., near) * (drip ? step(fall, aFall.x) * .4 : (1. - beat) * step(.35, fract(sin(aFall.y * 97. + floor(uTime * (2.2 + aFall.y) + aFall.y * 61.) * 7.3) * 437.5)));
  at += side * position.x * (drip ? .003 + .0017 * near : .003 + .0022 * near) + vec3(0., position.y * (tall + .001 * near), 0.);
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const SPLASH_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow;
void main() {
  if (vShow < .01 || gap(vDeep) < -.15) discard;
  float a = (1. - vAt.x * vAt.x) * (1. - vAt.y * vAt.y) * vShow;
  c = vec4(vec3(.95, .95, .92) * uAirLight * 6. * a, a * .3);
}`;

/** Glints where water runs over canvas and glaze. `aRun` is the way it runs. */
const GLINT_VERTEX = /* glsl */ `
in vec3 aSpot, aRun; in float aOne; uniform float uTime, uWet, uDeep; uniform vec3 uEye; out vec2 vAt; out float vDeep, vShow;
void main() {
  float near = distance(aSpot, uEye), move = fract(aOne * 31. + uTime * .25);
  vec3 to = normalize(uEye - aSpot), at = aSpot + aRun * (move * .25 - .12) + to * .03, side = normalize(cross(aRun, to));
  float twinkle = .35 + .65 * fract(sin(aOne * 911. + floor(uTime * 5. + aOne * 40.)) * 437.5);
  vShow = uWet * uDeep * smoothstep(45., 12., near) * smoothstep(0., .2, move) * smoothstep(1., .7, move) * smoothstep(1.5, 4., near) * twinkle * (.12 + .88 * pow(aOne, 4.));
  at += side * position.x * (.001 + .0017 * near) + aRun * position.y * (.03 + .13 * aOne * aOne);
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const GLINT_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow;
void main() {
  if (vShow < .01 || gap(vDeep) < -.12) discard;
  c = vec4(vec3(.92, .95, .95) * uAirLight * 6. * (1. - vAt.x * vAt.x) * (1. - vAt.y * vAt.y) * vShow, 0.);
}`;

const STEAM_VERTEX = /* glsl */ `
out vec2 vAt; out float vDeep, vLife, vOne; uniform float uTime; uniform vec3 uEye, uPot;
void main() {
  float i = float(gl_InstanceID); vOne = fract(i * .618); vLife = fract(uTime * .22 + i / 9.);
  vec3 at = uPot + vec3(sin(vLife * 5. + i) * .12 + vLife * .16, vLife * 1.35, cos(vLife * 4. + i * 2.) * .1);
  vec3 to = normalize(uEye - at), side = normalize(cross(vec3(0., 1., 0.), to));
  at += (side * position.x + cross(to, side) * position.y) * (.34 + .75 * vLife);
  vAt = position.xy * 2.; vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const STEAM_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vLife, vOne;
void main() {
  float room = gap(vDeep); if (room < 0.) discard;
  float curl = fbm(vec3(vAt * 1.5 + vOne * 19. - vec2(0., uTime * .3), uTime * .3));
  float a = smoothstep(.4, .85, curl + .35 - .4 * length(vAt)) * smoothstep(1., .4, length(vAt)) * smoothstep(0., .15, vLife) * smoothstep(1., .4, vLife) * .30 * smoothstep(0., .3, room);
  c = vec4(mix(vec3(.55, .43, .3) * uLampPower * .35, uAirLight * 1.8, smoothstep(.1, .9, vLife)) * a, a);
}`;

export async function drawMarketStreet(): Promise<Drawing> {
  const air = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial, order: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    air.add(mesh);
    return mesh;
  };
  const sheet = () => new THREE.PlaneGeometry(1, 1);
  const many = (count: number) => {
    const geometry = new THREE.InstancedBufferGeometry().copy(sheet() as unknown as THREE.InstancedBufferGeometry);
    geometry.instanceCount = count;
    return geometry;
  };
  const floor = new THREE.PlaneGeometry(57, 316).rotateX(-Math.PI / 2).translate(6.5, STREET + 0.045, -238);
  add(floor, see(MIRROR_VERTEX, MIRROR_FRAGMENT, true), -3);
  const shaft = add(sheet().translate(0, 0.5, 0), see(SHAFT_VERTEX, SHAFT_FRAGMENT, true), -2);
  for (const pot of POTS) {
    const steam = see(STEAM_VERTEX, STEAM_FRAGMENT);
    steam.uniforms.uPot = { value: pot };
    add(many(9), steam, -1);
  }
  const drops = many(14000);
  const roll = random(8);
  drops.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: 14000 * 4 }, roll), 4));
  add(drops, see(RAIN_VERTEX, RAIN_FRAGMENT), 1);

  const spots: number[] = [];
  const falls: number[] = [];
  const spread = (from: THREE.Vector3, to: THREE.Vector3, each: number, wide: number, drip: boolean) => {
    for (let n = Math.round(from.distanceTo(to) * each); n > 0; n--) {
      const at = from.clone().lerp(to, roll());
      spots.push(at.x + (roll() - 0.5) * wide, at.y, at.z + (roll() - 0.5) * wide);
      falls.push(drip ? at.y - STREET : 0, roll());
    }
  };
  for (const [from, to, wide] of EDGES) spread(from, to, 14 + wide * 40, wide, false);
  for (const [from, to] of HEMS) spread(from, to, 4, 0.03, true);
  const splashes = many(spots.length / 3);
  splashes.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
  splashes.setAttribute("aFall", new THREE.InstancedBufferAttribute(new Float32Array(falls), 2));
  add(splashes, see(SPLASH_VERTEX, SPLASH_FRAGMENT), 1);

  const glints: number[] = [];
  const runs: number[] = [];
  const ones: number[] = [];
  for (const [corner, along, down] of SHEETS)
    for (let n = Math.round(along.length() * down.length() * 90); n > 0; n--) {
      // Water gathers in the same few folds.
      const [u, v] = [roll(), roll()];
      const at = corner.clone().addScaledVector(along, u + 0.03 * Math.sin(u * along.length() * 9 + v * 2)).addScaledVector(down, v);
      glints.push(at.x, at.y, at.z);
      const run = down.clone().normalize();
      runs.push(run.x, run.y, run.z);
      ones.push(roll());
    }
  const wet = many(ones.length);
  wet.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(glints), 3));
  wet.setAttribute("aRun", new THREE.InstancedBufferAttribute(new Float32Array(runs), 3));
  wet.setAttribute("aOne", new THREE.InstancedBufferAttribute(new Float32Array(ones), 1));
  add(wet, see(GLINT_VERTEX, GLINT_FRAGMENT, true), 0);

  return {
    air,
    update(_, eye) {
      own.uDeep.value = 1 - THREE.MathUtils.smoothstep(eye.y, -8, 14);
      air.visible = eye.x > -60 && eye.x < 80 && eye.z > -430 && eye.z < -40;
      if (!air.visible) return;
      // From above the roofs only the shaft shows.
      for (const mesh of air.children) mesh.visible = mesh === shaft || own.uDeep.value > 0;
      const near = [...LANTERNS].sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye)).slice(0, NEAR);
      own.uFlame.value.forEach((flame, i) => near[i] && flame.copy(near[i]));
    },
  };
}
