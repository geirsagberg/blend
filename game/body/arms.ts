// Pim's arms. A shoulder, an elbow and a wrist, solved so the hand arrives where it is needed and never further than it can reach.
import * as THREE from "three";
import { STEP } from "../movement/player";

export const UPPER = 0.29;
export const FOREARM = 0.25;
export const REACH = (UPPER + FOREARM) * 0.985;
const { clamp, degToRad, lerp } = THREE.MathUtils;
/** How far the right hand bends back before it touches Pom, in radians. */
const BACKWARDS = 0.35;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** Rotation that points -z along `forward` with +y as close to `up` as it can be. */
export function aim(forward: THREE.Vector3, up: THREE.Vector3, out = new THREE.Quaternion()) {
  const z = forward.clone().normalize().negate();
  const x = up.clone().cross(z).normalize();
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
}

/** Where a two-bone limb bends. `pole` is the side the joint leans to. Shortens `end` to what the limb can reach. */
export function bendLimb(root: THREE.Vector3, end: THREE.Vector3, pole: THREE.Vector3, first: number, second: number, reach = (first + second) * 0.985) {
  const line = end.clone().sub(root);
  const span = clamp(line.length(), Math.abs(first - second) + 0.03, reach);
  line.normalize();
  end.copy(root).addScaledVector(line, span);
  const along = (first ** 2 - second ** 2 + span ** 2) / (2 * span);
  const out = Math.sqrt(Math.max(0, first ** 2 - along ** 2));
  const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  return root.clone().addScaledVector(line, along).addScaledVector(side, out);
}

/** A skinned model whose bones are placed directly. Models rest along -z with +y up. */
export class Rig {
  readonly bones = new Map<string, THREE.Object3D>();
  private rest = new Map<string, THREE.Quaternion>();
  private bind = new Map<string, THREE.Quaternion>();

  constructor(readonly root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    root.traverse((node) => {
      this.bones.set(node.name, node);
      this.rest.set(node.name, node.quaternion.clone());
      this.bind.set(node.name, node.getWorldQuaternion(new THREE.Quaternion()));
    });
  }
  find(name: string) {
    const bone = this.bones.get(name);
    if (!bone) throw new Error(`No bone called ${name}`);
    return bone;
  }
  place(name: string, position: THREE.Vector3, turn: THREE.Quaternion) {
    const bone = this.find(name);
    const parent = bone.parent!;
    parent.updateWorldMatrix(true, false);
    bone.position.copy(parent.worldToLocal(position.clone()));
    bone.quaternion.copy(parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn).multiply(this.bind.get(name)!));
    bone.updateWorldMatrix(false, false);
  }
  /** Rotates a bone about an axis given in its own rest frame. */
  bend(name: string, ...turns: [THREE.Vector3, number][]) {
    const bone = this.find(name);
    bone.quaternion.copy(this.rest.get(name)!);
    for (const [axis, angle] of turns) bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
  }
}

/** What a hand is doing: where the wrist is, how the hand is turned (-z along the fingers, +y out of its back), and how closed it is.
 * `straight` keeps the wrist in line with the forearm and the elbow low, so that the elbow turns the cuff, and Pom on it, towards Pim. */
export type Pose = { wrist: THREE.Vector3; turn: THREE.Quaternion; curl: number; straight: number };
export const pose = (wrist: number[], point: number[], back: number[], curl: number, straight = 0): Pose => ({
  wrist: new THREE.Vector3(...wrist),
  turn: aim(new THREE.Vector3(...point), new THREE.Vector3(...back)),
  curl,
  straight,
});
export const mix = (a: Pose, b: Pose, t: number): Pose => ({ wrist: a.wrist.clone().lerp(b.wrist, t), turn: a.turn.clone().slerp(b.turn, t), curl: lerp(a.curl, b.curl, t), straight: lerp(a.straight, b.straight, t) });

/** Turns a hand the shortest way so that it points along `direction`. Unlike `aim`, it never spins, wherever the hand points. */
export function pointAt(turn: THREE.Quaternion, direction: THREE.Vector3) {
  const now = new THREE.Vector3(0, 0, -1).applyQuaternion(turn);
  return new THREE.Quaternion().setFromUnitVectors(now, direction.clone().normalize()).multiply(turn);
}

// Degrees to bring each finger alongside its neighbours and fold its first two joints.
const FINGERS = [
  ["index", -16, 78, 102],
  ["middle", -5, 75, 102],
  ["ring", 3, 78, 96],
  ["pinky", 20, 89, 105],
] as const;

export class Arm {
  /** The pose on screen, which chases the wanted pose with a little weight. */
  now: Pose;
  private speed = new THREE.Vector3();
  private hand: THREE.Quaternion;

  constructor(readonly rig: Rig, readonly side: 1 | -1, start: Pose) {
    this.now = mix(start, start, 0);
    this.hand = start.turn.clone();
  }

  /** `haste` is how eagerly the arm follows, and `pinned` holds it fast to something solid. */
  chase(want: Pose, haste: number, pinned: number, dt: number) {
    const { now } = this;
    // Small steps keep the hand from swinging past its pose when frames are slow.
    const steps = Math.ceil(dt / STEP);
    for (let i = 0; i < steps; i++) {
      this.speed.addScaledVector(want.wrist.clone().sub(now.wrist).multiplyScalar(haste * haste).addScaledVector(this.speed, -haste * 1.55), dt / steps);
      now.wrist.addScaledVector(this.speed, dt / steps);
    }
    now.wrist.lerp(want.wrist, pinned);
    if (pinned > 0.9) this.speed.set(0, 0, 0);
    const k = Math.max(pinned, 1 - Math.exp(-haste * 0.8 * dt));
    now.turn.slerp(want.turn, k);
    const grip = Math.max(pinned, 1 - Math.exp(-haste * 1.1 * dt));
    now.curl = lerp(now.curl, want.curl, grip);
    now.straight = lerp(now.straight, want.straight, grip);
  }

  /** `chest` is the rotation of the chest that the arm hangs from. */
  solve(shoulder: THREE.Vector3, chest: THREE.Quaternion, wind: number, dt: number) {
    const { rig, side, now } = this;
    const wrist = now.wrist.clone();
    // The elbow hangs down and out. It swings outwards as the hand rises, and back past the ribs as the hand comes down to the hip.
    const lift = clamp(wrist.clone().sub(shoulder).applyQuaternion(chest.clone().invert()).y / 0.4, -0.5, 1);
    const pole = new THREE.Vector3(side * (0.62 + lift * 0.35), -0.9 + lift * 0.25, 0.28 + 1.6 * Math.max(0, -lift)).lerp(new THREE.Vector3(side * 0.35, -1, 0.1), now.straight).applyQuaternion(chest);
    const elbow = bendLimb(shoulder, wrist, pole, UPPER, FOREARM, REACH);
    const forearm = wrist.clone().sub(elbow).normalize();
    // Aim for at most 70 degrees of wrist bend, or 5 in a straight wrist.
    const most = lerp(1.2, 0.09, now.straight);
    const target = now.turn;
    const point = new THREE.Vector3(0, 0, -1).applyQuaternion(target);
    const angle = point.angleTo(forearm);
    const bent = angle > most ? pointAt(target, point.lerp(forearm, 1 - most / angle)) : target.clone();
    // A wrist hardly bends sideways: 20 degrees towards the thumb and 30 towards the little finger.
    const across = forearm.clone().applyQuaternion(bent.clone().invert());
    const sideways = side * Math.atan2(across.x, -across.z);
    bent.multiply(new THREE.Quaternion().setFromAxisAngle(Y, side * (clamp(sideways, degToRad(-30), degToRad(20)) - sideways)));
    // Limit the solved hand, since even a fixed palm changes angle as the elbow passes over it.
    const turn = this.hand.rotateTowards(bent, 11.5 * dt);
    // The right hand hardly bends back, where Pom sits on the cuff.
    const over = forearm.clone().applyQuaternion(turn.clone().invert());
    if (side > 0) turn.multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.min(0, Math.atan2(over.y, -over.z) + BACKWARDS)));
    const back = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
    const outside = elbow.clone().sub(shoulder.clone().lerp(wrist, 0.5)).normalize();
    // The forearm shares the hand's twist with the elbow, like the two bones inside it. The right one takes all of it, so that Pom stays behind the hand.
    const twist = back.clone().addScaledVector(forearm, -back.dot(forearm)).normalize();
    const hinge = outside.clone().addScaledVector(forearm, -outside.dot(forearm)).normalize();
    const shared = twist.clone().addScaledVector(hinge, side > 0 ? 0 : 0.45).normalize();
    const upper = aim(elbow.clone().sub(shoulder), hinge.clone().addScaledVector(twist, 0.35));
    const lower = aim(forearm, shared);
    rig.place("upper", shoulder, upper);
    // Half way between the two bones, so the sleeve keeps its bulk when the elbow folds.
    rig.place("elbow", elbow, upper.clone().slerp(lower, 0.5));
    rig.place("forearm", elbow, lower);
    rig.place("hand", wrist, turn);

    // Close the fan before the fingers fold. The little finger leads in a loose hand.
    const c = clamp(now.curl / 0.9, 0, 1);
    const flex = c * (1 - c);
    const spread = (1 - c) * (0.74 + wind * 0.26);
    FINGERS.forEach(([finger, splay, base, middle], i) => {
      const curl = c + flex * (i - 1.5) * 0.18;
      const gather = splay * (1 - spread);
      rig.bend(`${finger}_1`, [Z, degToRad(side * gather)], [X, degToRad(-base * curl)]);
      rig.bend(`${finger}_2`, [X, degToRad(-middle * curl)]);
      rig.bend(`${finger}_3`, [X, degToRad(-52 * curl)]);
    });
    // Swing the thumb clear of the curling fingertips before closing it across them.
    const opposition = c ** 3;
    rig.bend("thumb_1", [Z, degToRad(-side * 32 * opposition)], [X, degToRad(12 - 43 * c - 84 * flex)]);
    rig.bend("thumb_2", [Z, degToRad(-side * 26 * opposition)]);
    rig.bend("thumb_3", [Z, degToRad(-side * 35 * opposition)]);
  }
}
