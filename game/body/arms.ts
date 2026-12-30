// Pim's arms. A shoulder, an elbow and a wrist, solved so the hand arrives where it is needed and never further than it can reach.
import * as THREE from "three";
import { STEP } from "../movement/player";
import { type Edge, clearance } from "./ledge";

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
  restOf(name: string) {
    return this.rest.get(name)!;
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

/** Where the knuckles are from the wrist. */
export const KNUCKLES = new THREE.Vector3(0, 0, -0.088);
/** A hand on a ledge: the knuckles stay at a spot over the edge as far as they are `held`, and the fingers `close` on the stone. Given in the space of the arms. */
export type Grasp = { edge: Edge; knuckles: THREE.Vector3; held: number; close: number };

/** The three bones of a digit: how long each is, how thick it is half way and at its end, and how far it opens and closes, in degrees. */
const FINGER = [
  { long: 0.04, middle: 0.0105, end: 0.0085, open: -45, closed: 88 },
  { long: 0.024, middle: 0.008, end: 0.0065, open: -8, closed: 95 },
  { long: 0.017, middle: 0.0062, end: 0.0058, open: -8, closed: 45 },
];
const THUMB = [
  { long: 0.046, middle: 0.0165, end: 0.0105, open: -60, closed: -12 },
  { long: 0.024, middle: 0.0095, end: 0.0085, open: 0, closed: 0 },
  { long: 0.02, middle: 0.0085, end: 0.0075, open: 0, closed: 0 },
];

export class Arm {
  /** The pose on screen, which chases the wanted pose with a little weight. */
  now: Pose;
  /** How deep the open fingers would go into the ledge, in meters. Then the hand has to let go. */
  strain = 0;
  private speed = new THREE.Vector3();
  private hand: THREE.Quaternion;

  constructor(readonly rig: Rig, readonly side: 1 | -1, start: Pose) {
    this.now = mix(start, start, 0);
    this.hand = start.turn.clone();
  }

  /** `haste` is how eagerly the arm follows, and `pinned` holds it fast to something solid. */
  chase(want: Pose, haste: number, pinned: number, dt: number) {
    const { now } = this;
    const before = now.wrist.clone();
    // Small steps keep the hand from swinging past its pose when frames are slow.
    const steps = Math.ceil(dt / STEP);
    for (let i = 0; i < steps; i++) {
      this.speed.addScaledVector(want.wrist.clone().sub(now.wrist).multiplyScalar(haste * haste).addScaledVector(this.speed, -haste * 1.55), dt / steps);
      now.wrist.addScaledVector(this.speed, dt / steps);
    }
    now.wrist.lerp(want.wrist, pinned);
    // A hand that lets go keeps the way it moved through the view.
    if (pinned > 0.9) this.speed.subVectors(now.wrist, before).divideScalar(dt);
    const k = Math.max(pinned, 1 - Math.exp(-haste * 0.8 * dt));
    now.turn.slerp(want.turn, k);
    const grip = Math.max(pinned, 1 - Math.exp(-haste * 1.1 * dt));
    now.curl = lerp(now.curl, want.curl, grip);
    now.straight = lerp(now.straight, want.straight, grip);
  }

  /** `chest` is the rotation of the chest that the arm hangs from. */
  solve(shoulder: THREE.Vector3, chest: THREE.Quaternion, wind: number, dt: number, grasp: Grasp | null = null) {
    const { now } = this;
    const wrist = now.wrist.clone();
    let limb = this.reach(shoulder, chest, wrist, dt);
    // The wrist goes around the knuckles that hold the ledge, as far as the arm lets the hand turn.
    if (grasp?.held) {
      for (let i = 0; i < 4; i++) {
        wrist.copy(now.wrist).lerp(KNUCKLES.clone().applyQuaternion(limb.turn).negate().add(grasp.knuckles), grasp.held);
        limb = this.reach(shoulder, chest, wrist, dt);
      }
      now.wrist.copy(wrist);
    }
    this.pose(shoulder, wrist, limb, wind, grasp);
    // A hand on its way off the ledge rises until its fingers are clear of the stone.
    if (grasp && !grasp.held) for (let i = 0; i < 6 && this.strain > 0.0005; i++) {
      now.wrist.addScaledVector(grasp.edge.up, this.strain + 0.002);
      limb = this.reach(shoulder, chest, wrist.copy(now.wrist), dt);
      this.pose(shoulder, wrist, limb, wind, grasp);
    }
    this.hand.copy(limb.turn);
  }

  /** Places the bones. */
  private pose(shoulder: THREE.Vector3, wrist: THREE.Vector3, limb: ReturnType<Arm["reach"]>, wind: number, grasp: Grasp | null) {
    const { rig, side, now } = this;
    this.strain = 0;
    const { elbow, forearm, turn } = limb;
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
    // The knuckles need room for the palm under them.
    if (grasp && !grasp.held) this.strain = Math.max(0, 0.016 - clearance(grasp.edge, KNUCKLES.clone().applyQuaternion(turn).add(wrist)));

    // Close the fan before the fingers fold. The little finger leads in a loose hand.
    const c = clamp(now.curl / 0.9, 0, 1);
    const flex = c * (1 - c);
    const spread = (1 - c) * (0.74 + wind * 0.26);
    FINGERS.forEach(([finger, splay, base, middle], i) => {
      const curl = c + flex * (i - 1.5) * 0.18;
      const gather = side * splay * (1 - spread);
      const [first, second, third] = this.close(finger, FINGER, [gather, 0, 0], [base * curl, middle * curl, 52 * curl], grasp);
      rig.bend(`${finger}_1`, [Z, degToRad(gather)], [X, degToRad(-first)]);
      rig.bend(`${finger}_2`, [X, degToRad(-second)]);
      rig.bend(`${finger}_3`, [X, degToRad(-third)]);
    });
    // Swing the thumb clear of the curling fingertips before closing it across them.
    const opposition = c ** 3;
    const across = [-side * 32 * opposition, -side * 26 * opposition, -side * 35 * opposition];
    const [thumb] = this.close("thumb", THUMB, across, [-12 + 43 * c + 84 * flex, 0, 0], grasp);
    rig.bend("thumb_1", [Z, degToRad(across[0])], [X, degToRad(-thumb)]);
    rig.bend("thumb_2", [Z, degToRad(across[1])]);
    rig.bend("thumb_3", [Z, degToRad(across[2])]);
  }

  /** Where the elbow is and how the hand turns with the wrist at a spot. Shortens `wrist` to what the arm can reach. */
  private reach(shoulder: THREE.Vector3, chest: THREE.Quaternion, wrist: THREE.Vector3, dt: number) {
    const { side, now } = this;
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
    const turn = this.hand.clone().rotateTowards(bent, 11.5 * dt);
    // The right hand hardly bends back, where Pom sits on the cuff.
    const over = forearm.clone().applyQuaternion(turn.clone().invert());
    if (side > 0) turn.multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.min(0, Math.atan2(over.y, -over.z) + BACKWARDS)));
    return { elbow, forearm, turn };
  }

  /** How far the joints of a digit fold, in degrees: as wanted, or by a ledge until the skin meets the stone. `aside` turns each joint sideways first. */
  private close(name: string, bones: typeof FINGER, aside: number[], want: number[], grasp: Grasp | null) {
    if (!grasp) return want;
    const { rig } = this;
    const at = rig.find(`${name}_1`).getWorldPosition(new THREE.Vector3());
    const turn = rig.find("hand").getWorldQuaternion(new THREE.Quaternion());
    const folded = bones.map((bone) => bone.open);
    /** The gap between the stone and the bones from `first` on, with these joints. */
    const gap = (first: number) => {
      const [from, way] = [at.clone(), turn.clone()];
      let least = Infinity;
      for (let i = first; i < bones.length; i++) {
        const { long, middle, end } = bones[i];
        way.multiply(rig.restOf(`${name}_${i + 1}`)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, degToRad(aside[i]))).multiply(new THREE.Quaternion().setFromAxisAngle(X, degToRad(-folded[i])));
        const along = new THREE.Vector3(0, long / 2, 0).applyQuaternion(way);
        least = Math.min(least, clearance(grasp.edge, from.add(along)) - middle);
        least = Math.min(least, clearance(grasp.edge, from.add(along)) - end);
        if (i === first) next.at.copy(from), next.turn.copy(way);
      }
      return least;
    };
    const next = { at: at.clone(), turn: turn.clone() };
    bones.forEach(({ open, closed }, i) => {
      const wish = Math.max(open, lerp(want[i], Math.max(closed, want[i]), grasp.close));
      let clear = open;
      // Fold a little at a time, and halve the step that would go into the stone.
      for (let step = 8; step > 0.4 && clear < wish; ) {
        folded[i] = Math.min(wish, clear + step);
        if (gap(i) >= 0) clear = folded[i];
        else step /= 2;
      }
      folded[i] = clear;
      this.strain = Math.max(this.strain, -gap(i));
      at.copy(next.at);
      turn.copy(next.turn);
    });
    return folded;
  }
}
