// Pim as Pim sees them, posed in camera space (x right, y up, -z ahead) from the state of the movement.
import * as THREE from "three";
import type { Head } from "../movement/camera";
import { HAND_HEIGHT, ladderStance, rungStep } from "../movement/ladder";
import { EYE, type Player, lookDirection } from "../movement/player";
import { leadsTo } from "../movement/wrap";
import { obstacleAhead } from "../movement/solid";
import { paint, repaint, shared } from "../look/paint";
import { ladders, rungAt } from "../world/ladders";
import { loadModel } from "../world/models";
import { Arm, type Grasp, KNUCKLES, type Pose, REACH, Rig, aim, mix, pointAt, pose } from "./arms";
import { ledgeOf } from "./ledge";
import { Body } from "./legs";
import { CALM, type Mood, Pom } from "./pom";

const { clamp, smoothstep } = THREE.MathUtils;
const PIECES = 40;
/** Seconds between the times Pom comes up during a ride. */
const REST = 8;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Poses are written for a level look, with the shoulders here.
const SHOULDERS = v3(0, -0.245, 0.09);
const RIGHT = {
  low: pose([0.225, -0.72, -0.07], [0.02, -0.92, -0.4], [0.85, 0.2, -0.45], 0.26),
  air: pose([0.28, -0.18, -0.38], [0.2, 0.38, -0.9], [-0.1, 0.85, 0.5], 0.1, 1),
  ready: pose([0.22, -0.16, -0.41], [0.08, 0.38, -0.9], [-0.1, 0.85, 0.5], 0.1, 1),
  brace: pose([0.24, -0.2, -0.39], [0, 0.25, -0.95], [-0.1, 0.85, 0.5], 0.1, 1),
  /** Out to the side for balance, clear of the feet that Pim looks at. */
  balance: pose([0.44, -0.5, -0.12], [0.5, -0.5, -0.7], [0.5, 0.85, 0.1], 0.3),
  show: pose([0.15, -0.17, -0.38], [-0.35, 0.6, -0.7], [-0.05, 0.7, 0.7], 0.2, 1),
};
const LEFT = {
  low: pose([-0.225, -0.72, -0.07], [-0.02, -0.92, -0.4], [-0.85, 0.2, -0.45], 0.26),
  air: pose([-0.35, -0.17, -0.41], [-0.28, 0.34, -0.9], [-0.25, 0.9, 0.3], 0.1),
  trail: pose([-0.36, -0.25, -0.36], [-0.26, 0.1, -0.95], [-0.3, 0.9, 0.25], 0.2),
  reach: pose([-0.22, -0.16, -0.45], [-0.12, 0.25, -0.95], [-0.2, 0.95, 0.25], 0.08),
  balance: pose([-0.45, -0.46, -0.12], [-0.6, -0.4, -0.7], [-0.5, 0.85, 0.1], 0.15),
  brace: pose([-0.23, -0.27, -0.4], [0.1, -0.05, -1], [-0.1, 0.95, 0.3], 0.1),
};

/** How the arm holds a taut line, and how it throws one. Both turn with the line. */
const HANG = aim(v3(0, 0.42, -0.8), v3(-0.1, 0.8, 0.6));
const CAST = aim(v3(0, 0.5, -0.85), v3(-0.1, 0.85, 0.5));

/** A running fist in the middle of its swing. It pitches with the swing, and never rolls. */
const FIST = { right: aim(v3(-0.12, 0.62, -0.7), v3(0.62, 0.3, 0.7)), left: aim(v3(0.12, 0.62, -0.7), v3(-0.85, 0.25, 0.45)) };

/** Fists drive back and forth from the shoulder, up in front of the chest and back past the hip. Each comes into view only at the front of its swing.
 * They stay lower when Pim looks `down`, and at a run seen from above, `close`, they swing past the ribs as short as a real runner's. */
function pump(side: 1 | -1, drive: number, effort: number, down: number, close: number): Pose {
  const s = side * drive;
  const front = Math.max(0, s);
  const back = Math.max(0, -s) * effort;
  const wide = v3(side * (0.22 + 0.04 * down - 0.07 * front), -0.38 - 0.15 * down + (s > 0 ? 0.2 : 0.17) * s * effort + 0.04 * down * back, -0.2 + 0.03 * down - (s > 0 ? 0.24 : 0.27) * s * effort);
  const short = v3(side * (0.25 - 0.06 * front), -0.56 + 0.05 * s * effort, 0.03 - 0.19 * s * effort);
  return {
    wrist: wide.lerp(short, close),
    turn: pointAt(side > 0 ? FIST.right : FIST.left, v3(side * (-0.12 - 0.2 * front), 0.62 * (1 - back) + 0.25 * s, -0.7)),
    curl: 0.86 + 0.06 * front,
    straight: 0,
  };
}

export async function createBody() {
  const arms = new THREE.Scene();
  const body = new THREE.Scene();
  const [rightModel, leftModel, bodyModel, hookModel] = await Promise.all(["pim-right-with-pom", "pim-left", "pim-body", "grapple"].map(async (name) => (await loadModel(name)).scene));
  for (const model of [rightModel, leftModel]) arms.add(repaint(model, { held: true, grain: 34 }));
  body.add(repaint(bodyModel, { held: true, grain: 14 }));
  let right = new Arm(new Rig(rightModel), 1, RIGHT.low);
  let left = new Arm(new Rig(leftModel), -1, LEFT.low);
  const bodyRig = new Rig(bodyModel);
  let trunk = new Body(bodyRig);
  const pom = new Pom(right.rig);

  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), paint("cable", { line: true }), PIECES);
  const hook = repaint(hookModel, { line: true });
  cable.frustumCulled = false;
  for (const part of [cable, hook]) part.traverse((node) => node.layers.set(1));

  /** `caught` is how long ago the line first went taut, and `taut` how long ago it last did. `sag` is how loose it hangs, in meters, `behind` how far it has drawn the hand back, and `way` is where it led from the hand when Pim let go. */
  let line: { point: THREE.Vector3; bends: THREE.Vector3[]; arrives: number; age: number; caught: number; taut: number; sag: number; behind: number; gone: number; way: THREE.Vector3 } | null = null;
  let sinceLanding = 9;
  let impact = 0;
  let still = 0;
  /** Seconds since Pom's wheel knocked over a pylon. */
  let knock = 9;
  const lag = { yaw: 0, pitch: 0, lastYaw: 0, lastPitch: 0 };
  /** The climb that the hands are in, which way its wall is, and how far it has turned the chest there, from 0 to 1. */
  let climbed: Player["vault"] = null;
  const wall = new THREE.Quaternion();
  let hanging = 0;
  /** For the right and the left hand: where in view the climb found it, how far its shoulder was above the edge then, and when it let go. */
  const freshHand = () => ({ from: null as { knuckles: THREE.Vector3; turn: THREE.Quaternion; above: number } | null, left: NaN });
  let hands = [freshHand(), freshHand()];

  /** `late` is how many seconds the picture is behind the last step of the movement. */
  function update(p: Player, head: Head, events: Player["events"], eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera, dt: number, opening: THREE.Vector3 | null, late = 0) {
    const { time } = p;
    const pace = Math.hypot(p.velocity.x - p.ground.x, p.velocity.z - p.ground.z);
    const speed = p.velocity.length();
    const falling = p.velocity.y;
    for (const event of events) {
      if (event.kind === "land") [sinceLanding, impact] = [0, event.impact];
      if (event.kind === "hook") line = { point: event.point.clone(), bends: [], arrives: event.arrives, age: 0, caught: 0, taut: 0, sag: 0, behind: 0, gone: 0, way: v3(0, 0, 0) };
      if (event.kind === "taut" && line) line.taut = 0;
      if (event.kind === "pylon") knock = 0;
      if (event.kind === "respawn") line = null;
    }
    sinceLanding += dt;
    knock += dt;
    still = p.grounded && pace < 0.5 ? still + dt : 0;
    const calm = still % REST;

    const ledge = ledgeOf(p, late);
    const shoulders = trunk.update(p, head, eye, dt, ledge);
    const { down } = shoulders;
    const ladder = p.climb ? ladders[p.climb.ladder] : null;
    const stance = p.climb ? ladderStance(p.climb) : 0;
    const pullUp = ledge && p.vault;
    if (pullUp && pullUp !== climbed) hands = [freshHand(), freshHand()];
    climbed = pullUp;
    hanging = pullUp ? Math.max(hanging, smoothstep(pullUp.time, 0, pullUp.grip * 0.8)) : hanging * Math.exp(-dt * 9);
    // The chest tips a third of the way with the view, and less when Pim looks at their own feet, so the arms leave the view when Pim looks up.
    const tipped = p.pitch > 0 ? p.pitch * 0.38 : (Math.exp(p.pitch * 1.27) - 1) * 0.3;
    const chest = new THREE.Quaternion().setFromEuler(new THREE.Euler(tipped - p.pitch, 0, -head.roll * 0.6));
    if (ladder) {
      const facing = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), Math.atan2(ladder.out.x, ladder.out.z));
      chest.slerp(eye.quaternion.clone().invert().multiply(facing), stance);
    }
    if (ledge) wall.setFromAxisAngle(v3(0, 1, 0), Math.atan2(ledge.out.x, ledge.out.z));
    chest.slerp(eye.quaternion.clone().invert().multiply(wall), hanging);
    // Arms trail a quick look by a few degrees.
    const turned = Math.atan2(Math.sin(p.yaw - lag.lastYaw), Math.cos(p.yaw - lag.lastYaw));
    const k = Math.exp(-dt * 11);
    lag.yaw = clamp((lag.yaw + turned) * k, -0.1, 0.1);
    lag.pitch = clamp((lag.pitch + p.pitch - lag.lastPitch) * k, -0.08, 0.08);
    [lag.lastYaw, lag.lastPitch] = [p.yaw, p.pitch];
    const trailing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-lag.pitch, -lag.yaw, 0)).multiply(chest);
    // Soft knees lower the shoulders, but not the hands that Pim sees when looking ahead.
    const middle = shoulders.right.clone().lerp(shoulders.left, 0.5).addScaledVector(v3(0, 1, 0).applyQuaternion(chest), shoulders.drop * (1 - down));
    const posed = (q: Pose): Pose => ({ wrist: q.wrist.clone().sub(SHOULDERS).applyQuaternion(trailing).add(middle), turn: chest.clone().multiply(q.turn), curl: q.curl, straight: q.straight });

    // Looking down, arms and body share one lens, so the sleeves meet the jacket.
    armsEye.fov = THREE.MathUtils.lerp(58, eye.fov, Math.max(down, stance, hanging));
    armsEye.updateProjectionMatrix();
    // The arms have a narrower lens than the world. This maps a point in view between the two.
    const lens = Math.tan(THREE.MathUtils.degToRad(armsEye.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(eye.fov / 2));
    const toArms = (world: THREE.Vector3) => {
      const v = eye.worldToLocal(world.clone());
      return v3(v.x * lens, v.y * lens, v.z);
    };
    const viewUp = v3(0, 1, 0).applyQuaternion(eye.quaternion.clone().invert());

    let r: Pose;
    let l: Pose;
    let haste = 16;
    let pinned = 0;
    let both = false;
    let shake = 0;
    let grasps: [Grasp | null, Grasp | null] = [null, null];
    /** How fast each hand is held to its spot, if they differ. */
    let pins: [number, number] | null = null;
    if (p.climb && ladder) {
      const up = v3(0, 1, 0);
      const across = v3(ladder.out.z, 0, -ladder.out.x);
      const finger = up.clone().multiplyScalar(0.45).addScaledVector(ladder.out, -0.9).normalize();
      const turn = aim(finger.clone().transformDirection(eye.matrixWorldInverse), viewUp);
      const grip = (side: number, shoulder: THREE.Vector3): Pose => {
        const { from, to, reach } = rungStep(ladder, p.climb!.height + HAND_HEIGHT, side);
        const open = Math.sin(reach * Math.PI);
        const palm = rungAt(ladder, from, v3(0, 0, 0)).lerp(rungAt(ladder, to, v3(0, 0, 0)), reach);
        palm.addScaledVector(across, side * 0.13).addScaledVector(ladder.out, 0.018 + 0.12 * open).addScaledVector(up, 0.042);
        const wrist = toArms(palm.addScaledVector(finger, -0.09));
        const rest = shoulder.clone().add(v3(side * 0.13, -0.41, 0.04).applyQuaternion(chest));
        const holding = stance * (1 - smoothstep(shoulder.distanceTo(wrist), REACH - 0.06, REACH + 0.01));
        const loose = side > 0 ? RIGHT.low : LEFT.low;
        return mix({ wrist: rest, turn: chest.clone().multiply(loose.turn), curl: loose.curl, straight: 0 }, { wrist, turn, curl: 0.65 - 0.49 * open, straight: 0 }, holding);
      };
      r = grip(1, shoulders.right);
      l = grip(-1, shoulders.left);
      both = true;
      pinned = stance;
      haste = 34;
    } else if (pullUp && ledge) {
      const v = pullUp;
      const edge = { at: toArms(ledge.at), up: v3(0, 1, 0), out: ledge.out.clone() };
      // Directions out of a face stretch the other way from the spots on it.
      for (const way of [edge.up, edge.out]) way.transformDirection(eye.matrixWorldInverse).divide(v3(lens, lens, 1)).normalize();
      const grab = (side: 1 | -1, shoulder: THREE.Vector3): { want: Pose; pin: number; grasp: Grasp } => {
        const [arm, hand] = side > 0 ? [right, hands[0]] : [left, hands[1]];
        const beside = ledge.at.clone().addScaledVector(ledge.across, side * 0.2);
        /** A hand with its knuckles at a spot by the wall, `off` it and `over` the edge. At a pitch of 90 degrees the fingers point up. */
        const place = (off: number, over: number, pitch: number, curl: number) => {
          const knuckles = toArms(beside.clone().addScaledVector(ledge.out, off).addScaledVector(ledge.up, over));
          const ahead = ledge.out.clone().negate().addScaledVector(ledge.across, -side * 0.15).normalize();
          const fingers = ahead.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(ledge.up, Math.sin(pitch));
          const back = ledge.up.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(ahead, -Math.sin(pitch));
          const turn = aim(fingers.transformDirection(eye.matrixWorldInverse), back.transformDirection(eye.matrixWorldInverse));
          return { knuckles, pose: { wrist: knuckles.clone().sub(KNUCKLES.clone().applyQuaternion(turn)), turn, curl, straight: 0 } satisfies Pose };
        };
        const above = eye.localToWorld(shoulder.clone()).y - ledge.at.y;
        hand.from ??= { above, turn: arm.now.turn.clone(), knuckles: KNUCKLES.clone().applyQuaternion(arm.now.turn).add(arm.now.wrist) };
        // The hand hangs from the edge with its palm to the face. It rolls over the knuckles as the chest comes up, and pushes down.
        const { knuckles, pose } = place(0.02, 0.016, THREE.MathUtils.lerp(1.2, -0.4, smoothstep(above, -0.25, 0.3)), 0.1);
        const close = smoothstep(v.time, v.grip - 0.04, v.grip + 0.06);
        if (v.time < v.grip) {
          // On the way up each palm in turn pushes off one spot on the wall, if there is time for it, and then reaches for the edge.
          const [meets, leaves] = v.grip > 0.25 ? (side > 0 ? [0.5, 0.72] : [0.28, 0.5]) : [0, 0];
          const push = place(0.034, Math.min(-0.2, THREE.MathUtils.lerp(hand.from.above, -0.3, meets) + 0.32), 1.5, 0.06);
          const { from } = hand;
          const share = v.time / v.grip;
          const [out, on] = [meets && smoothstep(share, 0, meets), smoothstep(share, leaves, 1)];
          const spot = from.knuckles.clone();
          // A hand that was already past the face comes back out of it.
          spot.addScaledVector(edge.out, Math.max(0, 0.034 - spot.clone().sub(edge.at).dot(edge.out)) * smoothstep(v.time, 0, 0.06));
          spot.lerp(push.knuckles, out).lerp(knuckles, on);
          const turn = from.turn.clone().slerp(push.pose.turn, out).slerp(pose.turn, on);
          spot.addScaledVector(edge.out, (meets ? 0.03 : 0.015) * Math.sin(Math.PI * on));
          return { want: { ...pose, wrist: spot.clone().sub(KNUCKLES.clone().applyQuaternion(turn)), turn }, pin: 1, grasp: { edge, knuckles: spot, held: 1, close } };
        }
        if (Number.isNaN(hand.left) && v.time > v.grip + 0.08 && (shoulder.distanceTo(pose.wrist) > REACH - 0.004 || arm.strain > 0.001)) hand.left = v.time;
        if (Number.isNaN(hand.left)) return { want: pose, pin: 1, grasp: { edge, knuckles, held: 1, close } };
        return { want: posed(side > 0 ? RIGHT.low : LEFT.low), pin: 0, grasp: { edge, knuckles, held: 0, close: 1 - smoothstep(v.time - hand.left, 0, 0.08) } };
      };
      const [a, b] = [grab(1, shoulders.right), grab(-1, shoulders.left)];
      [r, l] = [a.want, b.want];
      grasps = [a.grasp, b.grasp];
      pins = [a.pin, b.pin];
      haste = 24;
    } else if (p.vault) {
      const v = p.vault;
      const across = v3(-v.direction.z, 0, v.direction.x);
      const edge = v.from.clone().addScaledVector(v.direction, v.edge + 0.1);
      edge.y = v.from.y + v.rise - 0.03;
      const point = v.direction.clone().addScaledVector(across, 0.25).transformDirection(eye.matrixWorldInverse);
      point.multiply(v3(lens, lens, 1)).normalize();
      // The heel of the palm is thicker than the fingertips.
      const wrist = toArms(edge.clone().addScaledVector(across, -0.2)).addScaledVector(viewUp, 0.035).addScaledVector(point, -0.075);
      l = { wrist, turn: aim(point.addScaledVector(viewUp, -0.11), viewUp), curl: 0, straight: 0 };
      // The free hand makes room for the legs.
      r = posed(mix(RIGHT.air, RIGHT.balance, down));
      r.wrist.x += 0.08 * down;
      // The hand holds the ledge for as long as the arm reaches it, and pushes down on it as Pim comes up.
      const shoulder = eye.localToWorld(shoulders.left.clone());
      const away = shoulders.left.distanceTo(l.wrist);
      const passed = shoulder.sub(edge).dot(v.direction);
      const hold = (1 - smoothstep(away, REACH, REACH + 0.22)) * (1 - smoothstep(passed, 0.075, 0.22));
      pinned = hold;
      haste = 26;
      // Until it gets there, the hand reaches for the spot where it will land.
      if (passed < 0) l.wrist.sub(shoulders.left).clampLength(0, REACH).add(shoulders.left);
      else if (hold < 0.01) l = posed(mix(LEFT.air, LEFT.balance, down));
      const contact = edge.clone().addScaledVector(across, -0.2);
      shared.uPalm.value.set(contact.x, contact.y, contact.z, hold);
    } else if (p.rope && line) {
      const to = eye.worldToLocal(leadsTo(p.rope).clone()).normalize();
      const pull = to.clone().applyQuaternion(chest.clone().invert());
      const casting = 1 - smoothstep(line.age, 0.08, 0.41);
      const shoulder = shoulders.right;
      const cast: Pose = {
        wrist: shoulder.clone().addScaledVector(to.clone().add(v3(0.12, -0.045, -0.4)).normalize(), 0.52),
        turn: pointAt(chest.clone().multiply(CAST), to),
        curl: 0.09,
        straight: 1,
      };
      // Pom takes the load, so the hand stays in line with the arm. The elbow gives as the anchor passes overhead.
      const grip = v3(0.045, 0.114, -0.46).addScaledVector(pull, 0.064);
      if (line.taut > 0) grip.addScaledVector(pull, 0.05 * Math.exp(-line.taut * 13));
      if (p.rope.run) grip.addScaledVector(v3(0.35, -1, 0.7), 0.05 * Math.exp(-knock * 7) * Math.sin(Math.min(knock, 0.6) * 24));
      // A bent line that leads behind Pim draws the hand around the side and back, as far as an arm goes. One that crosses behind the head draws it up instead.
      const behind = p.rope.bends.length ? smoothstep(pull.angleTo(v3(0, 0.6, -0.8)), 1.4, 2.4) : 0;
      const k = (line.behind = THREE.MathUtils.lerp(line.behind, behind, 1 - Math.exp(-dt * 6)));
      const aside = v3(0.94, 0.33, -0.1);
      const back = v3(Math.max(pull.x, 0.25), Math.max(pull.y, -pull.x, -0.35), Math.min(pull.z, 0.25)).normalize();
      const drawn = (from: THREE.Vector3) => from.normalize().lerp(aside, k).lerp(aside.clone().lerp(back, k), k).normalize();
      const long = grip.length();
      drawn(grip).multiplyScalar(long);
      const hang: Pose = {
        wrist: grip.applyQuaternion(chest).add(shoulder),
        turn: chest.clone().multiply(pointAt(HANG, drawn(v3(0, 0.3, -0.75).addScaledVector(pull, 0.22)))),
        curl: 0.14 - 0.06 * smoothstep(speed, 14, 40),
        straight: 1,
      };
      r = mix(hang, cast, casting);
      r.wrist.lerp(shoulder.clone().add(v3(0.37, 0.19, 0.32)), smoothstep(down, 0.32, 1));
      const side = clamp(v3(1, 0, 0).applyQuaternion(eye.quaternion).dot(p.velocity) / 14, -1, 1);
      l = posed(mix(mix(LEFT.trail, LEFT.air, smoothstep(falling, -12, 14)), LEFT.balance, down));
      l.wrist.x -= side * 0.07;
      haste = 18 + 16 * casting ** 3;
      shake = smoothstep(speed, 18, 42);
    } else if (!p.grounded) {
      const drop = smoothstep(-falling, 2, 22);
      const near = smoothstep(-falling, 9, 16);
      r = posed(mix(mix(RIGHT.air, RIGHT.ready, p.target || opening ? 1 : 0.25), RIGHT.balance, down));
      l = posed(mix(mix(mix(LEFT.air, LEFT.trail, 0.4 * (1 - drop)), LEFT.reach, near * 0.45), LEFT.balance, down));
      l.wrist.y += drop * 0.05;
      // Nothing holds still in the air.
      l.wrist.add(v3(0.02 * Math.sin(time * 3.1), 0.03 * Math.sin(time * 3.7), 0.025 * Math.sin(time * 2.6)));
      r.wrist.add(v3(0.01 * Math.sin(time * 2.9 + 2), 0.02 * Math.sin(time * 3.3 + 2), 0.015 * Math.sin(time * 2.3)));
      shake = smoothstep(speed, 14, 40);
      haste = line ? 9 : 13;
    } else {
      // The arms counter the knees. Shorten the pump in a shuffle and reverse it in a backpedal.
      const swing = p.stride * Math.PI;
      const drive = Math.sin(swing) * shoulders.ahead + Math.cos(swing) * 0.55 * shoulders.lateral;
      const effort = smoothstep(pace, 2, 9);
      const close = smoothstep(-p.pitch, 0.35, 0.9) * effort;
      const braced = smoothstep(impact, 7, 13) * (1 - smoothstep(sinceLanding, 0.1, 0.42));
      // On the train Pom comes up for a grin, goes down again, and later comes back to look at what lies ahead.
      const show = p.car >= 0 ? smoothstep(calm, 0.7, 1.1) * (1 - smoothstep(calm, 3.4, 4)) : 0;
      r = posed(mix(mix(mix(RIGHT.low, pump(1, drive, effort, down, close), smoothstep(pace, 1, 4)), RIGHT.show, show), RIGHT.brace, braced));
      l = posed(mix(mix(LEFT.low, pump(-1, drive, effort, down, close), smoothstep(pace, 1, 4)), LEFT.brace, braced));
      haste = braced > 0.1 ? 26 : show > 0 ? 9 : 24;
      // The hands go out before the obstacle arrives.
      const height = pace > 4 ? obstacleAhead(p.position, v3(p.velocity.x, 0, p.velocity.z).normalize(), 0.6 + pace * 0.34) : 0;
      if (height > 0.4 && height < 2.45) {
        l = posed(LEFT.reach);
        if (height > 1.4) r = posed(RIGHT.brace);
        haste = 20;
      }
    }
    // Rushing air shakes the hands, the left one most.
    const hum = (f: number, s: number) => (Math.sin(time * f + s) + Math.sin(time * f * 1.7 + s * 2)) * 0.5 * shake;
    r.wrist.add(v3(hum(23, 1) * 0.0025, hum(27, 2) * 0.0035, 0));
    l.wrist.add(v3(hum(21, 4) * 0.007, hum(25, 5) * 0.008 + Math.sin(time * 2.7) * 0.012 * shake, 0));

    right.chase(r, haste, pins?.[0] ?? (both ? pinned : 0), dt);
    left.chase(l, haste, pins?.[1] ?? pinned, dt);
    right.solve(shoulders.right, chest, shake, dt, grasps[0]);
    left.solve(shoulders.left, chest, shake, dt, grasps[1]);

    // ---------------------------------------------------------------- Pom
    if (line && p.rope) {
      line.point.copy(p.rope.point);
      line.bends = p.rope.bends.map(({ point }) => point);
    }
    pom.guide(line ? toArms(line.bends.at(-1) ?? line.point) : null, dt);
    arms.updateMatrixWorld(true);
    const at = right.rig.find("pom").getWorldPosition(new THREE.Vector3());
    shared.uPom.value.copy(at);
    let look = { x: 0, y: 0 };
    let mood: Mood = CALM;
    const glance = (world: THREE.Vector3, strength = 1) => {
      const v = eye.worldToLocal(world.clone()).normalize();
      const from = at.clone().normalize();
      return { x: clamp((v.x - from.x) * 2.2, -1, 1) * strength, y: clamp((v.y - from.y) * 2.2, -1, 1) * strength };
    };
    const below = p.position.clone().addScaledVector(lookDirection(p.yaw, 0), 12).add(v3(0, -20, 0));
    if (p.rope) {
      const joy = smoothstep(speed, 18, 34);
      look = line && line.age < 0.35 ? glance(p.rope.point) : Math.sin(time * 1.9) > 0.1 ? { x: 0.1, y: 0.1 } : glance(below, 0.8);
      mood = { raise: 0.4 + joy * 0.4, angry: line && line.age < 0.3 ? 1 : 0, grin: 0.35 + joy * 0.65, smirk: 0, whoa: 0 };
    } else if (ladder) {
      look = glance(ladder.land, 0.6);
    } else if (!p.grounded && opening) {
      // Pom sees the way through first.
      look = glance(opening, 1.5);
      mood = { raise: 1, angry: 0, grin: 0.5, smirk: 0, whoa: 0.35 };
    } else if (!p.grounded && p.target) {
      look = glance(p.target.point);
      mood = { raise: 0, angry: 0.9, grin: 0.1, smirk: 0.7, whoa: 0 };
    } else if (!p.grounded) {
      const fear = smoothstep(-falling, 9, 24);
      look = glance(below, 0.5 + fear * 0.5);
      mood = { raise: 0.3 + fear * 0.7, angry: 0, grin: 0.4 * (1 - fear), smirk: 0, whoa: fear };
    } else if (still > 0.7 && p.car >= 0) mood = { raise: 0.5, angry: 0, grin: 1, smirk: 0.4, whoa: 0 };
    else if (p.target) look = glance(p.target.point, 0.8);
    if (p.car >= 0 && still > REST) look = glance(p.position.clone().addScaledVector(p.ground, 3).add(v3(0, 4, 0)), 1.4);
    pom.wink = p.car >= 0 ? smoothstep(still, 1.75, 1.82) * (1 - smoothstep(still, 2.05, 2.14)) : 0;
    pom.update(look, mood, time, dt);
    shared.uLure.value += ((p.target || p.rope ? 1 : 0) - shared.uLure.value) * Math.min(1, dt * 9);
    const lure = p.rope ?? p.target;
    if (lure) shared.uCatch.value.set(lure.point.x, lure.point.z);

    poseLine(p, eye, lens, time, dt);
  }

  /** The line leaves the guide, flies out with a wobble and snaps straight, and each stretch between two bends sags and hums by itself. When Pim lets go, it comes off its bends, flies straight on from the hand and whips back. */
  function poseLine(p: Player, eye: THREE.PerspectiveCamera, lens: number, time: number, dt: number) {
    cable.visible = hook.visible = !!line;
    if (!line) return;
    line.age += dt;
    if (p.rope?.taut) line.taut += dt;
    if (p.rope && line.taut) line.caught += dt;
    if (!p.rope) line.gone += dt;
    const back = line.bends.length ? 0.3 : 0.18;
    if (line.gone >= back) {
      line = null;
      cable.visible = hook.visible = false;
      return;
    }
    const throat = right.rig.find("mouth").getWorldPosition(new THREE.Vector3());
    const start = eye.localToWorld(v3(throat.x / lens, throat.y / lens, throat.z));
    // From the hand past the bends to the hook, and how far along that each of them is.
    const course = [start, ...line.bends.toReversed(), line.point];
    const reach = [0];
    for (let i = 1; i < course.length; i++) reach.push(reach[i - 1] + course[i].distanceTo(course[i - 1]));
    if (p.rope) line.way.subVectors(course[1], start).normalize();
    // The line's length runs from the eye, as the swing measures it. A hand reaching towards the hook leaves the line as taut as before.
    const slack = p.rope && line.caught ? p.rope.length - p.position.clone().setY(p.position.y + EYE).distanceTo(course[1]) - (reach.at(-1)! - reach[1]) : 0;
    line.sag += (clamp(slack, 0, 0.6) - line.sag) * (1 - Math.exp(-dt * 10));
    const { caught, taut, sag, way } = line;
    const out = smoothstep(line.age, 0, line.arrives) * (1 - smoothstep(line.gone, 0, back));
    const loose = (1 - smoothstep(caught, 0, 0.1)) * (p.rope ? 1 : 0.6);
    const free = line.bends.length ? smoothstep(line.gone, 0, 0.12) : 0;
    const span = reach.at(-1)! * out;
    const piece = (s: number) => {
      const far = s * span;
      const i = Math.max(1, reach.findIndex((end) => end >= Math.min(far, reach.at(-1)! - 1e-6)));
      // One stretch, or what has flown out of it.
      const long = Math.min(reach[i], span) - reach[i - 1], u = (far - reach[i - 1]) / Math.max(1e-6, long);
      const along = course[i].clone().sub(course[i - 1]).normalize();
      // Any side will do, even when the line hangs straight down.
      const across = along.clone().cross(v3(0.13, 1, 0.31)).normalize();
      const lift = across.clone().cross(along).normalize();
      const wave = Math.sin(u * Math.PI) * smoothstep(far, 0.04, 0.45);
      const swell = wave * (1 - s * 0.6) * loose * long * 0.035;
      const thrum = taut > 0 ? wave * Math.exp(-taut * 7) * Math.min(0.12, long * 0.02) * Math.sin(time * 130) : 0;
      const at = course[i - 1].clone().addScaledVector(along, far - reach[i - 1]);
      at.addScaledVector(across, Math.sin(s * 9 - time * 60) * swell + thrum).addScaledVector(lift, Math.cos(s * 7 - time * 55) * swell);
      // The stretches share the slack by their length, and each hangs by the root of its share.
      at.y -= wave * long * Math.min(0.06, Math.sqrt((0.375 * sag) / reach.at(-1)!)) * Math.hypot(along.x, along.z);
      return at.lerp(start.clone().addScaledVector(way, far), free);
    };
    const stops = Array.from({ length: PIECES + 1 }, (_, i) => (i / PIECES) ** 2);
    // A piece ends at every bend, so that none cuts the corner.
    const corners = reach.slice(1, -1).map((far) => far / span).filter((s) => s < 1);
    for (const s of corners) {
      const rest = stops.slice(1, -1).filter((stop) => !corners.includes(stop));
      stops[stops.indexOf(rest.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a)))] = s;
    }
    stops.sort((a, b) => a - b);
    const spots = stops.map(piece);
    for (let i = 0; i < PIECES; i++) {
      // Shorter pieces near the hand, and never thinner than a drawn line.
      const [a, b] = [spots[i], spots[i + 1]];
      const width = Math.max(0.0045, a.distanceTo(eye.position) * 0.0013);
      const turn = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
      cable.setMatrixAt(i, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), turn, v3(width, a.distanceTo(b), width)));
    }
    cable.instanceMatrix.needsUpdate = true;
    const tip = spots[PIECES];
    hook.position.copy(tip);
    hook.quaternion.setFromUnitVectors(v3(0, 0, -1), line.point.clone().sub(line.bends[0] ?? start).normalize().lerp(way, free).normalize());
    hook.scale.setScalar(clamp(tip.distanceTo(eye.position) * 0.11, 0.7, 3));
  }

  function reset(p: Player) {
    right = new Arm(right.rig, 1, RIGHT.low);
    left = new Arm(left.rig, -1, LEFT.low);
    trunk = new Body(bodyRig, p.yaw);
    pom.reset();
    line = null;
    sinceLanding = knock = 9;
    climbed = null;
    hanging = 0;
    impact = still = lag.yaw = lag.pitch = 0;
    lag.lastYaw = p.yaw;
    lag.lastPitch = p.pitch;
    shared.uLure.value = 0;
  }

  return { arms, body, line: [cable, hook], update, reset };
}
