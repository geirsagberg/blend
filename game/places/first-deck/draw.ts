// The glass of the mirror court, and the light it sends down the well.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { AIR, direction } from "../../look/air";
import { THICK_LAYER, view } from "../../look/drift";
import { paint, shared } from "../../look/paint";
import { WEATHERS } from "../../look/weather";
import { raycast } from "../../movement/solid";
import type { Lamp } from "../../world/city";
import { GROUND } from "../../world/level";
import { boxGeometry, partsOf } from "../../world/models";
import { AMBER } from "../../world/place";
import type { Drawing, Mover } from "../place";
import { DECK } from "./kit";
import { CAGE, LIFTS, SHAFT, WEIGHT, cageBoxes, weightBox } from "./lifts";
import { RING, WELL } from "./middle";
import { CHANDELIER, type Mirror, hanging, onGlass, standing } from "./mirrors";

function glass(mirrors: Mirror[]) {
  const corners = mirrors.flatMap((mirror) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => onGlass(mirror, i, j)));
  const panes = new THREE.BufferGeometry().setFromPoints(corners);
  panes.setAttribute("normal", new THREE.Float32BufferAttribute(mirrors.flatMap(({ out }) => [1, 2, 3, 4].flatMap(() => out.toArray())), 3));
  panes.setAttribute("uv", new THREE.Float32BufferAttribute(mirrors.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]), 2));
  panes.setIndex(mirrors.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => 4 * i + k)));
  return new THREE.Mesh(panes, paint("silvered"));
}

/** The beams leave the glass of the chandelier and end on the square in the street. */
const [TOP, FOOT] = [CHANDELIER.y - 0.3, GROUND + 0.1];
/** The outer edge of the beams, just inside that of the glass. */
const WIDE = CHANDELIER.outer - 0.3;
/** How much the beams lean away from the sun, as a share of how slanted its own light is, and at most. More would throw them against the shaft and the piers. */
const LEAN = { share: 0.045, most: 0.07 };
/** What the sun of each weather gives the mirrors on the deck: the share of each one's glass that it reaches, past the houses, the steel and the other mirrors. */
const sunlit = () => Object.values(WEATHERS).map(({ sun: { around, up } }) => {
  const sun = direction(around, up), across = [-0.7, 0, 0.7];
  // The rays start clear of the mirror's own frame.
  const open = (glass: Mirror, i: number, j: number) => raycast(onGlass(glass, i, j).addScaledVector(sun, 1.2), sun, 400) === Infinity;
  const shares = standing.map((glass) => glass.out.dot(sun) <= 0 ? 0 : across.flatMap((i) => across.filter((j) => open(glass, i, j))).length / across.length ** 2);
  return { sun, shares, mean: shares.reduce((sum, share) => sum + share) / shares.length };
});

const VERTEX = /* glsl */ `
uniform vec2 drift; out vec3 vAt; out float vDeep;
void main() {
  vAt = position; vAt.xz += drift * (${TOP.toFixed(1)} - vAt.y);
  vec4 p = viewMatrix * vec4(vAt, 1.); vDeep = -p.z; gl_Position = projectionMatrix * p;
}`;
const BEAMS = /* glsl */ `
precision highp float;
in vec3 vAt; in float vDeep;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel, drift; uniform vec3 uEye, beamLight; uniform float shares[8];
${AIR}
const float TOP = ${TOP.toFixed(1)}, FOOT = ${FOOT.toFixed(1)}, WIDE = ${WIDE.toFixed(1)};
const vec2 WELL = vec2(${WELL.x.toFixed(1)}, ${WELL.z.toFixed(1)});
/** A spot seen along the beams, where they all stand upright around the middle of the well. */
vec3 upright(vec3 p) { return vec3(p.x - WELL.x - drift.x * (TOP - p.y), p.y, p.z - WELL.y - drift.y * (TOP - p.y)); }
/** How much of the sun falls on an upright spot. Each pane throws one beam, as strong as its mirror on the deck is lit, and what misses the ring under the shaft stays behind. */
float beam(vec3 q) {
  float r = length(q.xz), pane = mod(atan(q.z, q.x) * 1.27324 + 8., 8.), off = abs(fract(pane) - .5);
  float even = shares[min(int(pane), 7)] * (.55 + .45 * sin(floor(pane) * 2.4 + uTime * .11));
  float lit = smoothstep(.36, .1, off) * smoothstep(2.4, 3.8, r) * smoothstep(WIDE, WIDE - 1.4, r) * even;
  float under = length(q.xz + drift * (TOP - ${RING.y.toFixed(1)}));
  return lit * mix(1., smoothstep(${RING.r.toFixed(2)}, ${(RING.r - 0.7).toFixed(2)}, under), step(q.y, ${RING.y.toFixed(1)}));
}
/** How far ahead the world stands at a spot in the picture. Pim's arms are not in the well's light. */
float behind(vec2 uv) {
  vec4 data = texture(uData, uv);
  if (data.w > 3.5) discard;
  return data.w < .5 ? 3000. : 720. / (3000.12 - (texture(uDepth, uv).r * 2. - 1.) * 2999.88);
}`;
/** The dust and the damp in the beams, walked through in the half-size picture of the steam. */
const DUST = /* glsl */ `
layout(location = 0) out vec4 c; layout(location = 1) out vec4 outShade;
${BEAMS}
void main() {
  outShade = vec4(0.); // the shade stays as it is
  vec3 ray = vAt - uEye; float long_ = length(ray); ray /= long_;
  vec3 eye = upright(uEye), dir = vec3(ray.x + drift.x * ray.y, ray.y, ray.z + drift.y * ray.y);
  // Where the ray enters and leaves the light.
  float a = max(1e-5, dot(dir.xz, dir.xz)), b = dot(eye.xz, dir.xz), h = b * b - a * (dot(eye.xz, eye.xz) - WIDE * WIDE);
  if (h <= 0.) discard;
  h = sqrt(h);
  float y0 = (FOOT - eye.y) / dir.y, y1 = (TOP - eye.y) / dir.y;
  float t0 = max(max(0., (-b - h) / a), min(y0, y1)), t1 = min(min((-b + h) / a, max(y0, y1)), long_ * behind(gl_FragCoord.xy * uPixel * 2.) / vDeep);
  if (t1 <= t0) discard;
  // The same nine offsets as the steam, so that no pattern is left when the picture is scaled up.
  ivec2 cell = ivec2(gl_FragCoord.xy); float jitter = (float(3 * ((cell.x + 2 * cell.y) % 3) + cell.y % 3) + .5) / 9.;
  int steps = clamp(int((t1 - t0) / 1.2), 6, 20);
  float step_ = (t1 - t0) / float(steps), sum = 0.;
  for (int i = 0; i < steps; i++) {
    float t = t0 + (float(i) + jitter) * step_;
    vec3 q = eye + dir * t; float lit = beam(q);
    if (lit <= 0.) continue;
    // The clean air over the deck shows little of them, and the steam takes them bit by bit on the way down.
    float thick = mix(1., .3, smoothstep(${(DECK - 8).toFixed(1)}, ${(DECK + 4).toFixed(1)}, q.y)) * mix(.5, 1., smoothstep(FOOT, ${RING.y.toFixed(1)}, q.y));
    float drifting = .35 + 1.3 * noise(q * vec3(.32, .13, .32) + vec3(uTime * .05, uTime * .1, 0.));
    sum += lit * thick * drifting * smoothstep(TOP, TOP - 2., q.y) * smoothstep(1., 9., t);
  }
  // Dust throws most light onward, so the beams are brightest against the light.
  c = vec4(beamLight * sum * step_ * (.7 + .9 * max(0., ray.y) * max(0., ray.y)), 0.);
}`;
/** Where the beams land. What is there already gets brighter, so that its own color and texture stay. */
const LANDING = /* glsl */ `
out vec4 c;
${BEAMS}
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel, e = texture(uData, uv).xy;
  vec3 p = upright(uEye + (vAt - uEye) * behind(uv) / vDeep);
  if (p.y > TOP || p.y < FOOT - .5 || dot(p.xz, p.xz) > WIDE * WIDE) discard;
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  if (n.z < 0.) n.xy = (1. - abs(e.yx)) * vec2(e.x < 0. ? -1. : 1., e.y < 0. ? -1. : 1.);
  c = vec4(beamLight * 90. * beam(p) * smoothstep(.1, .8, normalize(n).y), 0.);
}`;

/** The light the mirrors send down the well, in the air and on what it meets. */
function drawBeams() {
  const middle = new THREE.Vector3(WELL.x, DECK, WELL.z);
  const own = { drift: { value: new THREE.Vector2() }, beamLight: { value: new THREE.Vector3() }, shares: { value: Array<number>(8).fill(0) } };
  const suns = sunlit();
  const shape = new THREE.CylinderGeometry(WIDE + 0.1, WIDE + 0.1, TOP - FOOT + 0.6, 24, 1).translate(WELL.x, (TOP + FOOT) / 2, WELL.z);
  const light = (fragmentShader: string, src: THREE.BlendingDstFactor | THREE.BlendingSrcFactor) => {
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { ...shared, ...view, ...own }, vertexShader: VERTEX, fragmentShader, side: THREE.BackSide,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: src as THREE.BlendingSrcFactor, blendDst: THREE.OneFactor,
    }));
    // The beams lean out of the shape that the culling knows.
    mesh.frustumCulled = false;
    return mesh;
  };
  const dust = light(DUST, THREE.OneFactor);
  dust.layers.set(THICK_LAYER);
  const air = new THREE.Group().add(dust, light(LANDING, THREE.DstColorFactor));
  // What the lit square throws back on the people and the trees around it. It reaches far enough to have no halo, since no lamp hangs there.
  const square: Lamp = { at: new THREE.Vector3(WELL.x, GROUND + 7, WELL.z), reach: 31, color: new THREE.Vector3() };
  return { air, square, update(eye: THREE.Vector3) {
    const sun = shared.uSun.value, color = shared.uSunColor.value, power = Math.max(color.x, color.y, color.z);
    // Between two weathers the sun fades out before it moves, and the beams go with it.
    air.visible = power > 0 && eye.distanceToSquared(middle) < 120 ** 2;
    if (!air.visible) return void square.color.setScalar(0);
    const { shares, mean } = suns.reduce((best, each) => (each.sun.dot(sun) > best.sun.dot(sun) ? each : best));
    own.shares.value = shares;
    const flat = Math.hypot(sun.x, sun.z), lean = Math.min(LEAN.most, (LEAN.share * flat) / sun.y);
    own.drift.value.set(-sun.x, -sun.z).multiplyScalar(lean / flat);
    // Eyes get used to a strong sun, so a pale one behind the clouds is not as much weaker as it is dimmer.
    own.beamLight.value.copy(color).multiplyScalar(0.028 / Math.sqrt(power));
    square.color.copy(own.beamLight.value).multiplyScalar(40 * mean);
  } };
}

export async function drawFirstDeck(): Promise<Drawing> {
  const world = new THREE.Group().add(glass(standing), glass(hanging));
  const lifts = await drawLifts(world);
  const beams = drawBeams();
  return { world, air: beams.air, lamps: [...lifts.lamps, beams.square], update(time, eye) {
    lifts.update(time);
    beams.update(eye);
  } };
}

async function drawLifts(world: THREE.Group) {
  const steel = paint("steel"), concrete = paint("concrete");
  const cageGeometry = mergeGeometries(cageBoxes.map(boxGeometry));
  const weightGeometry = boxGeometry(weightBox);
  const cable = new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, -0.5, 0);
  const { parts } = await partsOf("market-street-lantern", true);
  const lantern = parts.map(({ geometry, local, surface, options }) => {
    const mesh = new THREE.Mesh(geometry, paint(surface === "amber" ? "lamp" : surface, options));
    mesh.applyMatrix4(local);
    mesh.receiveShadow = true;
    return mesh;
  });
  // The oil lantern bolts under the roof, to one side of the way through the cage.
  const mount = new THREE.Vector3(0.55, CAGE.high - 0.12, -0.93);
  const scale = 0.72;
  const flame = mount.clone().setY(mount.y - 0.34 * scale);
  const draw = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  };
  const hang = ({ course }: Mover, geometry: THREE.BufferGeometry, material: THREE.Material, top: number, high: number) => {
    const body = draw(geometry, material), rope = draw(cable, steel);
    return { body, update(time: number) {
      course(time, body.position, body.quaternion);
      rope.position.set(body.position.x, top, body.position.z);
      rope.scale.y = top - body.position.y - high;
    } };
  };
  const lifts = LIFTS.map(({ cage, counterweight }) => {
    const car = hang(cage, cageGeometry, steel, CAGE.ropeTop, CAGE.high);
    const weight = hang(counterweight, weightGeometry, concrete, SHAFT.head, WEIGHT.high);
    const fixture = new THREE.Group().add(...lantern.map((mesh) => mesh.clone()));
    fixture.position.copy(mount);
    fixture.scale.setScalar(scale);
    car.body.add(fixture);
    const lamp: Lamp = { at: new THREE.Vector3(), reach: 5.5, color: new THREE.Vector3(...AMBER).multiplyScalar(0.85) };
    return { lamp, update(time: number) {
      car.update(time);
      weight.update(time);
      lamp.at.copy(flame).applyQuaternion(car.body.quaternion).add(car.body.position);
    } };
  });
  const update = (time: number) => lifts.forEach((lift) => lift.update(time));
  update(0);
  return { lamps: lifts.map(({ lamp }) => lamp), update };
}
