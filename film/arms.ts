// Pim's arms and Pom, posed in camera space (x right, y up, -z ahead).
import * as THREE from "three";
import { ANCHORS, TIMES, WALL, flight, keys, strideAt } from "./flight";
import { paint, repaint, shared } from "./look";
import { load } from "./models";
import { between } from "./world";

const { vault, leap, land } = TIMES;
const [first, second] = ANCHORS;
const smooth = THREE.MathUtils.smoothstep;
const window_ = (t: number, a: number, b: number, c: number, d: number) => smooth(t, a, b) - smooth(t, c, d);

// Each pose: wrist x, y, z, then forearm yaw, pitch and roll, then wrist bend and finger curl.
type Pose = [number, number, number, number, number, number, number, number];

const RIGHT: Record<string, Pose> = {
  run: [0.215, -0.135, -0.46, 24, 32, -14, -4, 0.95],
  vault: [0.27, -0.19, -0.44, 26, 30, -20, 4, 0.5],
  leap: [0.24, -0.11, -0.5, 24, 24, -22, 8, 0.35],
  cast: [0.13, 0.0, -0.62, 14, 24, -10, -8, 0.15],
  hang: [0.165, -0.045, -0.5, 20, 46, -20, 2, 1],
  fly: [0.23, -0.12, -0.47, 26, 26, -24, 6, 0.4],
  rest: [0.165, -0.115, -0.42, 34, 34, -26, 6, 0.6],
};
const LEFT: Record<string, Pose> = {
  run: [-0.24, -0.17, -0.45, -24, 30, 12, -4, 0.95],
  plant: [-0.2, -0.24, -0.5, -12, -8, 6, 34, 0.05],
  tuck: [-0.27, -0.27, -0.36, -8, 52, 24, -6, 0.75],
  spread: [-0.33, -0.13, -0.52, -28, 22, 26, 14, 0.06],
  trail: [-0.36, -0.2, -0.48, -34, 18, 34, 10, 0.18],
  reach: [-0.24, -0.09, -0.6, -14, 16, 14, 12, 0.08],
  low: [-0.3, -0.27, -0.46, -20, 20, 18, 20, 0.12],
  rest: [-0.33, -0.27, -0.46, -26, 24, 20, 6, 0.45],
};

const right = keys([
  [0, ...RIGHT.run],
  [vault, ...RIGHT.run],
  [vault + 0.25, ...RIGHT.vault],
  [vault + 0.55, ...RIGHT.run],
  [leap - 0.1, ...RIGHT.run],
  [leap + 0.2, ...RIGHT.leap],
  [first.fire - 0.1, ...RIGHT.leap],
  [first.fire + 0.04, ...RIGHT.cast],
  [first.hit + 0.08, ...RIGHT.cast],
  [first.hit + 0.35, ...RIGHT.hang],
  [first.release - 0.04, ...RIGHT.hang],
  [first.release + 0.22, ...RIGHT.fly],
  [second.fire - 0.12, ...RIGHT.fly],
  [second.fire + 0.02, ...RIGHT.cast],
  [second.hit + 0.08, ...RIGHT.cast],
  [second.hit + 0.35, ...RIGHT.hang],
  [second.release - 0.04, ...RIGHT.hang],
  [second.release + 0.4, ...RIGHT.leap],
  [land - 0.25, ...RIGHT.cast],
  [land + 0.1, ...RIGHT.fly],
  [land + 0.6, ...RIGHT.rest],
  [10, ...RIGHT.rest],
]);
const left = keys([
  [0, ...LEFT.run],
  [vault - 0.12, ...LEFT.run],
  [vault + 0.1, ...LEFT.plant],
  [vault + 0.3, ...LEFT.plant],
  [vault + 0.55, ...LEFT.run],
  [leap - 0.1, ...LEFT.run],
  [leap + 0.25, ...LEFT.spread],
  [first.hit, ...LEFT.spread],
  [first.hit + 0.6, ...LEFT.trail],
  [first.hit + 1.2, ...LEFT.low],
  [first.release - 0.2, ...LEFT.trail],
  [first.release + 0.25, ...LEFT.reach],
  [second.fire, ...LEFT.spread],
  [second.hit + 0.6, ...LEFT.trail],
  [second.release - 0.3, ...LEFT.low],
  [second.release + 0.28, ...LEFT.tuck],
  [land - 0.5, ...LEFT.tuck],
  [land - 0.12, ...LEFT.reach],
  [land + 0.06, ...LEFT.plant],
  [land + 0.3, ...LEFT.plant],
  [land + 0.75, ...LEFT.rest],
  [10, ...LEFT.rest],
]);

// Pom's face: gaze x and y, lids (1 is open), brow raise, brow anger, then grin, smirk and whoa.
const face = keys([
  [0, -0.2, 0.5, 1, 0.1, 0.3, 0.3, 0.3, 0],
  [0.5, -0.9, 0.1, 1, 0.5, 0, 0.6, 0.2, 0],
  [vault, 0, 0.6, 1.05, 0.2, 0.7, 0.1, 0.6, 0],
  [leap - 0.3, -0.2, 0.4, 1, 0, 0.6, 0.6, 0, 0],
  [leap + 0.2, -0.3, -0.8, 1.15, 1, 0, 0, 0, 1],
  [first.fire - 0.1, -0.2, -0.6, 1.15, 1, 0, 0, 0, 0.9],
  [first.fire + 0.05, -0.4, 1, 0.8, 0, 1, 0.3, 0.5, 0],
  [first.hit + 0.3, -0.3, 0.7, 1, 0.3, 0.5, 0.9, 0, 0],
  [first.hit + 1.0, -0.9, -0.6, 1.05, 0.7, 0, 1, 0, 0],
  [first.release, -0.4, 0.4, 1, 0.3, 0.3, 1, 0, 0],
  [first.release + 0.35, -1, 0, 1, 0.8, 0, 0.7, 0.4, 0],
  [second.fire, -0.2, 1, 0.8, 0, 1, 0.2, 0.7, 0],
  [second.hit + 0.5, 0.2, 0.2, 1, 0.5, 0.2, 0.8, 0, 0],
  [second.hit + 1.0, 1, 0.1, 1.1, 1, 0, 0.2, 0, 0.7],
  [second.release, 0.9, 0, 1, 0.6, 0.1, 1, 0, 0],
  [second.release + 0.6, -0.1, -0.7, 1.15, 1, 0, 0, 0, 1],
  [land - 0.2, 0, -0.9, 1.15, 0.9, 0, 0, 0, 1],
  [land + 0.35, -0.6, 0.2, 1, 0.4, 0, 0.8, 0.2, 0],
  [10, -0.75, 0.25, 0.95, 0.55, 0.1, 1, 0.5, 0],
]);
const TOWARDS_PIM = 44;
// Pom's head: turn, nod and tilt in degrees. Zero looks back at Pim; positive turns right and down.
const head = keys([
  [0, 6, 0, 0],
  [0.5, -8, -4, -6],
  [vault + 0.2, 14, 8, 8],
  [leap + 0.2, -10, 10, -10],
  [first.fire, -20, -16, 8],
  [first.hit + 0.6, -8, -2, -8],
  [first.hit + 1.1, -22, 8, 6],
  [first.release + 0.3, -14, 0, -12],
  [second.fire, -18, -14, 8],
  [second.hit + 0.5, 6, 0, 4],
  [second.hit + 1.1, 30, 0, 10],
  [second.release + 0.6, -6, 12, -12],
  [land + 0.05, 4, 16, 6],
  [land + 0.45, -10, -4, -8],
  [10, -12, -6, -12],
]);

const FINGERS = ["index", "middle", "ring", "pinky"];
const radians = THREE.MathUtils.degToRad;
const UP = new THREE.Vector3(0, 1, 0);

type Rig = { root: THREE.Group; bones: Map<string, THREE.Object3D>; rest: Map<string, THREE.Quaternion> };

function rigUp(model: THREE.Group): Rig {
  const bones = new Map<string, THREE.Object3D>();
  const rest = new Map<string, THREE.Quaternion>();
  model.traverse((node) => {
    bones.set(node.name, node);
    rest.set(node.name, node.quaternion.clone());
  });
  const root = new THREE.Group();
  root.add(model);
  return { root, bones, rest };
}

const turn = new THREE.Quaternion();
/** Rotates a bone about an axis given in its own rest frame. */
function bend(rig: Rig, name: string, axis: THREE.Vector3, angle: number) {
  const bone = rig.bones.get(name)!;
  bone.quaternion.copy(rig.rest.get(name)!).multiply(turn.setFromAxisAngle(axis, angle));
}
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

function pose(rig: Rig, side: number, [x, y, z, yaw, pitch, roll, wrist, curl]: number[], t: number) {
  rig.root.position.set(x, y, z);
  rig.root.rotation.set(radians(pitch), radians(yaw), radians(roll), "YXZ");
  bend(rig, "hand", X, radians(-wrist));
  FINGERS.forEach((finger, i) => {
    const flutter = 0.04 * Math.sin(t * 9 + i * 1.3);
    const c = THREE.MathUtils.clamp(curl + flutter + (i - 1.5) * 0.05 * (1 - curl), -0.1, 1);
    bend(rig, `${finger}_1`, X, radians(-84 * c));
    bend(rig, `${finger}_2`, X, radians(-96 * c - 6));
    bend(rig, `${finger}_3`, X, radians(-62 * c - 4));
  });
  // The thumb swings under the palm and folds across the fingers.
  bend(rig, "thumb_1", Z, radians(-side * 34 * curl));
  rig.bones.get("thumb_1")!.quaternion.multiply(turn.setFromAxisAngle(X, radians(-46 * curl)));
  bend(rig, "thumb_2", Z, radians(-side * 34 * curl));
  bend(rig, "thumb_3", Z, radians(-side * 48 * curl));
}

export async function buildArms() {
  const arms = new THREE.Scene();
  const rightRig = rigUp((await load("pim-right-with-pom")) as THREE.Group);
  const leftRig = rigUp((await load("pim-left")) as THREE.Group);
  for (const rig of [rightRig, leftRig]) arms.add(repaint(rig.root, { held: true, grain: 34 }));

  const find = (name: string) => rightRig.bones.get(name)!;
  const pom = find("pom");
  const pomRest = pom.quaternion.clone();
  const morph = (name: string, weights: Record<string, number>) =>
    find(name).traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.morphTargetDictionary) return;
      for (const [key, value] of Object.entries(weights)) node.morphTargetInfluences![node.morphTargetDictionary[key]] = value;
    });

  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), paint("cable", { color: new THREE.Color("#1f1829") }), 48);
  const hook = repaint(await load("grapple"));
  cable.frustumCulled = false;

  function posePom(t: number) {
    const [gx, gy, lids, raise, angry, grin, smirk, whoa] = face(t);
    const [yaw, nod, tilt] = head(t);
    const bob = Math.sin(t * 7.3) * 1.6;
    pom.quaternion.copy(pomRest).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(radians(nod + bob), radians(tilt), radians(TOWARDS_PIM - yaw), "ZXY")));
    // One blink mid-swing, and a wink to finish.
    const blink = window_(t, 5.72, 5.77, 5.79, 5.86) + window_(t, 1.42, 1.47, 1.49, 1.56);
    const wink = window_(t, 9.62, 9.69, 9.84, 9.92);
    for (const letter of ["l", "r"]) {
      find(`pom_eye_${letter}`).rotation.set(radians(-gy * 13), 0, radians(-gx * 19));
      const open = lids * (1 - Math.min(1, blink + (letter === "r" ? wink : 0)));
      find(`pom_lid_${letter}`).rotation.set(radians(THREE.MathUtils.lerp(28, -34, open)), 0, 0);
      morph(`pom_brow_${letter}`, { raise: raise * (letter === "l" ? 1 : 0.55) - (letter === "r" ? wink * 0.5 : 0), angry });
    }
    morph("pom_mouth", { grin, smirk, whoa });
  }

  /** The arms have their own lens. This is the world ray through a point on them, one metre deep. */
  function sightline(point: THREE.Vector3, eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera) {
    const { x, y } = point.clone().project(armsEye);
    const ray = new THREE.Vector3(x, y, 0.5).unproject(eye).sub(eye.position).normalize();
    return ray.divideScalar(ray.dot(eye.getWorldDirection(new THREE.Vector3())));
  }

  /** The cable leaves the reel, flies out with a wobble, then snaps straight. */
  function poseCable(t: number, eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera) {
    const shot = ANCHORS.find((a) => t >= a.fire && t < a.release + 0.22);
    cable.visible = hook.visible = !!shot;
    if (!shot) return;
    arms.updateMatrixWorld(true);
    const throat = find("hand").localToWorld(new THREE.Vector3(0, 0.13, -0.031));
    const start = eye.position.clone().addScaledVector(sightline(throat, eye, armsEye), -throat.z);
    const out = smooth(t, shot.fire - 0.02, shot.hit);
    const back = smooth(t, shot.release, shot.release + 0.2);
    const tip = start.clone().lerp(shot.point, t < shot.release ? out : 1 - back);
    const loose = (1 - smooth(t, shot.hit - 0.05, shot.hit + 0.06)) * out + back;
    const span = tip.distanceTo(start);
    const side = tip.clone().sub(start).cross(UP).normalize();
    const lift = side.clone().cross(tip.clone().sub(start)).normalize();
    const at = (s: number) => {
      const swell = Math.sin(s * Math.PI) * (1 - s) * loose * span * 0.03;
      return start.clone().lerp(tip, s).addScaledVector(side, Math.sin(s * 9 - t * 60) * swell).addScaledVector(lift, Math.cos(s * 7 - t * 55) * swell);
    };
    for (let i = 0; i < 48; i++) {
      // Shorter pieces near the hand, and never thinner than a drawn line.
      const [a, b] = [at((i / 48) ** 2), at(((i + 1) / 48) ** 2)];
      cable.setMatrixAt(i, between(a, b, Math.max(0.0045, a.distanceTo(eye.position) * 0.001)));
    }
    cable.instanceMatrix.needsUpdate = true;
    hook.position.copy(tip);
    hook.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), shot.point.clone().sub(start).normalize());
    hook.scale.setScalar(Math.max(0.7, tip.distanceTo(eye.position) * 0.12));
  }

  return {
    arms,
    cable: [cable, hook],
    update(t: number, eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera) {
      const r = right(t);
      const l = left(t);
      const run = 1 - smooth(t, leap - 0.15, leap + 0.05);
      const pump = run * (1 - window_(t, vault - 0.1, vault + 0.08, vault + 0.35, vault + 0.6));
      const beat = Math.sin(strideAt(t));
      for (const [p, side] of [[r, 1], [l, -1]] as const) {
        const swing = beat * side * pump;
        p[0] -= side * swing * 0.035;
        p[1] += swing * 0.055;
        p[2] -= swing * 0.1;
        p[4] += swing * 16;
      }
      // Rushing air shakes the arms; a taut line pulls the right one straight.
      const air = smooth(t, leap, leap + 0.4) * (1 - smooth(t, land, land + 0.1));
      const hum = (f: number, s: number) => (Math.sin(t * f + s) + Math.sin(t * f * 1.7 + s * 2)) * 0.5 * air;
      r[0] += hum(23, 1) * 0.0022; r[1] += hum(27, 2) * 0.003 + hum(3.1, 0) * 0.006;
      l[0] += hum(21, 4) * 0.005; l[1] += hum(25, 5) * 0.006 + hum(2.7, 1) * 0.012; l[5] += hum(5, 2) * 4;
      // The palm stays on the wall while Pim passes over it.
      const palm = eye.worldToLocal(WALL.clone());
      const near = flight(t).position.z - WALL.z;
      const press = smooth(-near, -1.5, -0.95) * (1 - smooth(-near, -0.22, 0.15));
      l[0] = THREE.MathUtils.lerp(l[0], palm.x, press);
      l[1] = THREE.MathUtils.lerp(l[1], Math.max(palm.y + 0.03, -0.34), press);
      l[2] = THREE.MathUtils.lerp(l[2], THREE.MathUtils.clamp(palm.z + 0.12, -0.66, -0.5), press);
      const shoulder = new THREE.Vector3(-0.3, -0.42, 0.1);
      l[3] = THREE.MathUtils.lerp(l[3], THREE.MathUtils.radToDeg(Math.atan2(shoulder.x - l[0], shoulder.z - l[2])), press);
      l[4] = THREE.MathUtils.lerp(l[4], THREE.MathUtils.radToDeg(Math.atan2(l[1] - shoulder.y, shoulder.z - l[2])), press);
      l[6] = THREE.MathUtils.lerp(l[6], l[4] + THREE.MathUtils.radToDeg(eye.rotation.x), press);
      l[7] = THREE.MathUtils.lerp(l[7], -0.06, press);
      // The line snatches the right arm when it catches.
      for (const { hit } of ANCHORS) {
        const pull = t > hit ? Math.exp(-(t - hit) * 9) * Math.sin(Math.min(1, (t - hit) * 8) * Math.PI * 0.5) * Math.cos((t - hit) * 26) : 0;
        r[1] += pull * 0.05; r[2] -= pull * 0.09; r[4] += pull * 9;
      }
      const impact = t > land ? Math.exp(-(t - land) * 7) * Math.sin((t - land) * 22) : 0;
      r[1] -= impact * 0.05; l[1] -= impact * 0.04;
      pose(rightRig, 1, r, t);
      pose(leftRig, -1, l, t);
      posePom(t);
      arms.updateMatrixWorld(true);
      pom.getWorldPosition(shared.uPom.value);
      const touch = sightline(leftRig.bones.get("hand")!.localToWorld(new THREE.Vector3(0, 0.07, 0)), eye, armsEye);
      const contact = eye.position.clone().addScaledVector(touch, (WALL.y - eye.position.y) / touch.y);
      shared.uPalm.value.set(contact.x, contact.y, contact.z, press);
      poseCable(t, eye, armsEye);
    },
  };
}
