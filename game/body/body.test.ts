import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { Arm, FOREARM, Rig, UPPER, aim, bendLimb, pointAt, pose } from "./arms";
import { Head } from "../movement/camera";
import { EYE, STEP, createPlayer, step } from "../movement/player";
import { Body, gait } from "./legs";

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

test("following a new pose leaves the pose an arm started from as it was", () => {
  const rest = pose([0.2, -0.7, -0.2], [0, -0.8, -0.6], [0.7, 0.3, -0.6], 0.5);
  const before = JSON.stringify(rest);
  const arm = new Arm(new Rig(new THREE.Group()), 1, rest);
  for (let i = 0; i < 60; i++) arm.chase(pose([0, 0, -0.5], [1, 0, 0], [0, 1, 0], 0), 20, 0, 1 / 60);
  expect(JSON.stringify(rest)).toBe(before);
});

test.each([10, 20, 30])("a hand settles without swinging past its pose at %d frames per second", (rate) => {
  const arm = new Arm(new Rig(new THREE.Group()), 1, pose([0, 0, 0], [0, 0, -1], [0, 1, 0], 0));
  const reached = Array.from({ length: rate }, () => {
    arm.chase(pose([0.4, 0, 0], [0, 0, -1], [0, 1, 0], 0), 34, 0, 1 / rate);
    return arm.now.wrist.x;
  });
  expect(Math.max(...reached)).toBeLessThan(0.42);
  expect(reached.at(-1)).toBeCloseTo(0.4);
});

test("a hand on the line never spins, even as the line passes through the way its back faces", () => {
  const rest = aim(v3(0, 0.76, -0.65), v3(0.18, 0.12, 1));
  let last: THREE.Quaternion | null = null;
  for (let angle = -0.5; angle < 2.6; angle += 0.02) {
    const turn = pointAt(rest, v3(0, Math.sin(angle), -Math.cos(angle)));
    if (last) expect(turn.angleTo(last)).toBeLessThan(0.03);
    last = turn;
  }
});

test("a wrist stays within reach of its shoulder, with a bend in the elbow", () => {
  const [shoulder, wrist] = [v3(0, 0, 0), v3(0.3, -0.4, -2)];
  const elbow = bendLimb(shoulder, wrist, v3(1, -1, 0), UPPER, FOREARM);
  expect(wrist.length()).toBeLessThan(0.55);
  expect(elbow.distanceTo(shoulder)).toBeCloseTo(UPPER);
  expect(elbow.distanceTo(wrist)).toBeCloseTo(FOREARM);
});

function bodyRig() {
  const root = new THREE.Group();
  const bones = ["chest", "waist", "hips", ...["thigh", "groin", "shin", "knee", "foot", "toe"].flatMap((bone) => [`${bone}_r`, `${bone}_l`])];
  for (const name of bones) root.add(Object.assign(new THREE.Object3D(), { name }));
  const [body, p, head, eye] = [new Body(new Rig(root)), createPlayer(), new Head(), new THREE.PerspectiveCamera()];
  return { root, body, p, head, eye };
}

describe("running", () => {
  test.each([2, 6, 10.5])("a foot on the ground stays where it landed at %d m/s", (pace) => {
    const cycle = 2 * (1.05 + pace * 0.145);
    const spots = Array.from({ length: 400 }, (_, i) => i / 400).flatMap((phase) => {
      const { z, y, down } = gait(phase, pace);
      return down ? [{ spot: z + phase * cycle, y }] : [];
    });
    expect(spots.length).toBeGreaterThan(20);
    for (const { spot, y } of spots) {
      expect(spot).toBeCloseTo(spots[0].spot);
      expect(y).toBe(0);
    }
  });

  test("a backward step lands toe first, settles and recovers close to the ground", () => {
    const cycle = Array.from({ length: 200 }, (_, i) => gait(i / 200, 10.5, 1, 0, -1));
    const stance = cycle.filter((foot) => foot.down);
    expect(stance[0].z).toBeLessThan(-0.2);
    expect(stance[0].tip).toBeGreaterThan(0.3);
    expect(stance.at(-1)!.tip).toBe(0);
    expect(Math.max(...cycle.map((foot) => foot.y))).toBeLessThan(0.16);
  });

  test.each([2, 6, 10.5])("backward, sideways and diagonal steps plant on the beat at %d m/s", (pace) => {
    for (const [x, z] of [[0, -1], [1, 0], [-1, 0], [-0.6, -0.8], [0.8, 0.6]]) {
      const { root, body, p, head, eye } = bodyRig();
      p.grounded = true;
      p.pitch = -1.5;
      p.velocity.set(x * pace, 0, -z * pace);
      const land = new THREE.Vector3();
      for (let i = 0; i < 2 / STEP; i++) {
        p.stride += pace * STEP / (1.05 + pace * 0.145);
        p.position.addScaledVector(p.velocity, STEP);
        head.step(p, STEP);
        eye.position.copy(head.position);
        eye.rotation.set(p.pitch, 0, head.roll);
        eye.updateMatrixWorld();
        body.update(p, head, eye, STEP);
        const beat = Math.floor(p.stride);
        if (beat < 1) continue;
        const distance = (p.stride - beat) * (1.05 + pace * 0.145);
        if (distance > 0.19) continue;
        const toe = eye.localToWorld(root.getObjectByName(beat % 2 ? "toe_l" : "toe_r")!.position.clone());
        if (distance < pace * STEP) land.copy(toe);
        expect(toe.y - p.position.y).toBeCloseTo(0.012, 4);
        expect(toe.distanceTo(land)).toBeLessThan(0.0001);
      }
    }
  });

  test("quick changes of direction keep the knees and shoes apart without snapping the hips", () => {
    const { root, body, p, head, eye } = bodyRig();
    p.position.set(3, 38, -80);
    const bone = (name: string) => root.getObjectByName(name)!;
    const hips = bone("hips").quaternion;
    const feet = [bone("toe_r"), bone("toe_l")];
    for (const [x, y, frames] of [[0, 1, 120], [-1, 0, 120], [0, -1, 120], [1, 0, 120], [-1, 0, 22], [1, 0, 22], [-1, 0, 22]]) {
      for (let i = 0; i < frames; i++) {
        const last = hips.clone();
        const before = feet.map((foot) => foot.position.clone());
        step(p, { move: { x, y }, pitch: -1.5, yaw: 0, jump: false, hook: false });
        head.step(p, STEP);
        eye.position.copy(head.position);
        eye.rotation.set(p.pitch, 0, head.roll);
        eye.updateMatrixWorld();
        body.update(p, head, eye, STEP);
        if (p.time < 0.3) continue;
        expect(p.grounded).toBe(true);
        for (const joint of ["knee", "foot", "toe"]) expect(bone(joint + "_r").position.x - bone(joint + "_l").position.x).toBeGreaterThan(0.09);
        expect(hips.angleTo(last)).toBeLessThan(0.08);
        feet.forEach((foot, j) => expect(foot.position.distanceTo(before[j])).toBeLessThan(0.12));
      }
    }
  });

  test("feet lift, swing and land without a jump", () => {
    for (let i = 0; i < 1000; i++) {
      const [a, b] = [gait(i / 1000, 10), gait(((i + 1) % 1000) / 1000, 10)];
      expect(Math.hypot(a.z - b.z, a.y - b.y)).toBeLessThan(0.02);
      expect(b.y).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("turning on the spot", () => {
  /** Where the toes are in the world, frame by frame, while the view turns. */
  function turning(yawAt: (time: number) => number) {
    const { root, body, p, head, eye } = bodyRig();
    p.grounded = true;
    head.position.copy(p.position).y += EYE;
    eye.position.copy(head.position);
    eye.rotation.order = "YXZ";
    return Array.from({ length: 180 }, (_, i) => {
      p.yaw = yawAt(i / 60);
      eye.rotation.set(-1.5, p.yaw, 0);
      eye.updateMatrixWorld();
      body.update(p, head, eye, 1 / 60);
      const toe = (side: string) => root.getObjectByName(`toe_${side}`)!.position.clone();
      return { right: eye.localToWorld(toe("r")), left: eye.localToWorld(toe("l")), across: toe("r").x - toe("l").x };
    });
  }

  test("feet stay planted through a small turn", () => {
    const frames = turning((time) => 0.3 * Math.min(1, time)).slice(30);
    for (const { right, left } of frames) {
      expect(right.distanceTo(frames[0].right)).toBeLessThan(0.01);
      expect(left.distanceTo(frames[0].left)).toBeLessThan(0.01);
    }
  });

  test.each([1, 4, 10])("feet never cross at %d radians per second", (speed) => {
    for (const { across } of turning((time) => speed * time)) expect(across).toBeGreaterThan(0.08);
  });
});
