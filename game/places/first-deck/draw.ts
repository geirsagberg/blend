// The glass of the mirror court, and the light it sends down the well.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { AIR } from "../../look/air";
import { view } from "../../look/drift";
import { paint, shared } from "../../look/paint";
import type { Lamp } from "../../world/city";
import { boxGeometry, partsOf } from "../../world/models";
import { AMBER } from "../../world/place";
import type { Drawing, Mover } from "../place";
import { DECK } from "./kit";
import { CAGE, LIFTS, SHAFT, WEIGHT, cageBoxes, weightBox } from "./lifts";
import { WELL } from "./middle";
import { type Mirror, hanging, onGlass, standing } from "./mirrors";

function glass(mirrors: Mirror[]) {
  const corners = mirrors.flatMap((mirror) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => onGlass(mirror, i, j)));
  const panes = new THREE.BufferGeometry().setFromPoints(corners);
  panes.setAttribute("normal", new THREE.Float32BufferAttribute(mirrors.flatMap(({ out }) => [1, 2, 3, 4].flatMap(() => out.toArray())), 3));
  panes.setAttribute("uv", new THREE.Float32BufferAttribute(mirrors.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]), 2));
  panes.setIndex(mirrors.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => 4 * i + k)));
  return new THREE.Mesh(panes, paint("silvered"));
}

/** How far down the light of the mirrors reaches before the steam has taken it. */
const DEEP = 34;
const VERTEX = /* glsl */ `
out vec3 at; out float deep, down;
void main() {
  at = (modelMatrix * vec4(position, 1.)).xyz; down = 1. - uv.y;
  vec4 p = viewMatrix * vec4(at, 1.); deep = -p.z; gl_Position = projectionMatrix * p;
}`;
const BEAMS = /* glsl */ `
precision highp float;
in vec3 at; in float deep, down; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uSun, uSunColor;
${AIR}
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel;
  if (texture(uData, uv).w > 3.5) discard;
  float room = 720. / (3000.12 - (texture(uDepth, uv).r * 2. - 1.) * 2999.88) - deep;
  if (room <= 0.) discard;
  // Eight beams side by side. Each is brightest where the eye looks along its skin.
  float round = atan(at.z - ${WELL.z.toFixed(1)}, at.x) * 1.2732;
  float beam = smoothstep(.5, .12, abs(fract(round) - .5));
  vec3 out_ = normalize(vec3(at.x, 0., at.z - ${WELL.z.toFixed(1)}));
  float face = abs(dot(normalize(cameraPosition - at), out_));
  float dust = .55 + .45 * noise(at * vec3(.5, .2, .5) - vec3(0., uTime * .12, 0.));
  c = vec4(uSunColor * .022 * beam * dust * smoothstep(0., .5, face) * smoothstep(0., .12, down) * pow(1. - down, 1.3) * smoothstep(0., 2., room) * smoothstep(1., 5., deep), 1.);
}`;

export async function drawFirstDeck(): Promise<Drawing> {
  const world = new THREE.Group().add(glass(standing), glass(hanging));
  const lifts = await drawLifts(world);
  const middle = new THREE.Vector3(WELL.x, DECK, WELL.z);
  // From the glass of the chandelier, straight down through the ring under the shaft.
  const top = hanging[0].middle.y - 1;
  const cone = new THREE.CylinderGeometry(4.6, 5.6, DEEP, 48, 1, true).translate(WELL.x, top - DEEP / 2, WELL.z);
  const beams = new THREE.Mesh(cone, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...shared, ...view }, vertexShader: VERTEX, fragmentShader: BEAMS,
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  return { world, air: beams, lamps: lifts.lamps, update(time, eye) {
    lifts.update(time);
    beams.visible = shared.uSunColor.value.x > 2 && shared.uSun.value.y > 0.2 && eye.distanceToSquared(middle) < 120 ** 2;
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
