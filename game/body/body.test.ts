import { describe, expect, spyOn, test } from "bun:test";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createBot } from "../movement/bot";
import { orchardLine } from "../world/level";
import { createBody } from "./body";
import { Arm, FOREARM, REACH, Rig, UPPER, aim, bendLimb, pointAt, pose } from "./arms";
import { Head } from "../movement/camera";
import { HAND_HEIGHT, rungStep } from "../movement/ladder";
import { EYE, STEP, createPlayer, step } from "../movement/player";
import { leadsTo } from "../movement/wrap";
import { ladders, rungAt } from "../world/ladders";
import { FIRST_CAR, moveSolids, solids, velocityOn } from "../world/solids";
import { Body, gait } from "./legs";
import { sandAt } from "../places/harbor/harbor";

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

  test.each([10.5, 20, 34])("a boot stays below the hips at %d m/s", (pace) => {
    for (let phase = 0; phase < 1; phase += 0.005) expect(gait(phase, pace).y).toBeLessThan(0.83);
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

  test.each([[3.5, 0], [6, 0], [8, 0], [10.5, 0], [3.5, -1.5], [6, -1.5], [8, -1.5], [10.5, -1.5]])("straight ahead a shoe holds its spot from landing to push-off at %d m/s with the view at %d", (pace, pitch) => {
    const { root, body, p, head, eye } = bodyRig();
    p.grounded = true;
    p.pitch = pitch;
    p.velocity.set(0, 0, -pace);
    let land: THREE.Vector3 | null = null;
    let held = 0;
    for (let i = 0; i < 4 / STEP; i++) {
      p.stride += pace * STEP / (1.05 + pace * 0.145);
      p.position.addScaledVector(p.velocity, STEP);
      head.step(p, STEP);
      eye.position.copy(head.position);
      eye.rotation.set(pitch, 0, head.roll);
      eye.updateMatrixWorld();
      body.update(p, head, eye, STEP);
      if (i < 2 / STEP) continue;
      if (!gait((p.stride % 2) / 2, pace).down) {
        land = null;
        continue;
      }
      const toe = eye.localToWorld(root.getObjectByName("toe_r")!.position.clone());
      land ??= toe;
      expect(toe.distanceTo(land)).toBeLessThan(0.001);
      held++;
    }
    expect(held).toBeGreaterThan(20);
  });

  test("quick changes of direction keep the knees and shoes apart without snapping the hips", () => {
    const { root, body, p, head, eye } = bodyRig();
    p.position.set(3, 38, -84);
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

  // Joint limits from the CDC and AAOS, as threejs-game-rendering lists them. The peaks are its gait table to 6.4 m/s, and Clark 2020 for the thigh.
  test.each([[3.5, 39, 108], [4.5, 42, 119], [6.4, 53, 122], [8.5, 65, 122], [10.5, 77, 122]])("over a whole stride at %d m/s no joint snaps or leaves its range, and the leg folds as a runner's", (pace, thighPeak, kneePeak) => {
    const { root, body, p, head, eye } = bodyRig();
    p.grounded = true;
    p.velocity.set(0, 0, -pace);
    const at = (name: string) => eye.localToWorld(root.getObjectByName(name)!.position.clone());
    /** How far a bone leans from straight down, forward up, in degrees. */
    const leaning = (from: THREE.Vector3, to: THREE.Vector3) => THREE.MathUtils.radToDeg(Math.atan2(from.z - to.z, from.y - to.y));
    const poses = Array.from({ length: 3 / STEP }, () => {
      p.stride += (pace * STEP) / (1.05 + pace * 0.145);
      p.position.addScaledVector(p.velocity, STEP);
      head.step(p, STEP);
      eye.position.copy(head.position);
      eye.rotation.set(0, 0, head.roll);
      eye.updateMatrixWorld();
      body.update(p, head, eye, STEP);
      const [thigh, shin] = [leaning(at("thigh_r"), at("shin_r")), leaning(at("shin_r"), at("foot_r"))];
      const toes = v3(0, 0, -1).applyQuaternion(root.getObjectByName("foot_r")!.quaternion).applyQuaternion(eye.quaternion);
      const pelvis = v3(0, -1, 0).applyQuaternion(root.getObjectByName("hips")!.quaternion).applyQuaternion(eye.quaternion);
      return { hip: thigh - leaning(v3(0, 0, 0), pelvis), thigh, knee: thigh - shin, ankle: shin - THREE.MathUtils.radToDeg(Math.atan2(toes.y, -toes.z)) };
    }).slice(2 / STEP);
    const all = (joint: keyof (typeof poses)[number]) => poses.map((pose) => pose[joint]);
    for (const [joint, least, most] of [["hip", -20, 130], ["knee", 10, 138], ["ankle", -30, 55]] as const) {
      expect(Math.min(...all(joint))).toBeGreaterThan(least);
      expect(Math.max(...all(joint))).toBeLessThan(most);
    }
    expect(Math.min(...all("thigh"))).toBeLessThan(-9);
    expect(Math.abs(Math.max(...all("thigh")) - thighPeak)).toBeLessThan(5);
    expect(Math.abs(Math.max(...all("knee")) - kneePeak)).toBeLessThan(9);
    for (let i = 1; i < poses.length; i++) {
      for (const joint of ["thigh", "knee", "ankle"] as const) expect(Math.abs(poses[i][joint] - poses[i - 1][joint])).toBeLessThan(8 + 0.7 * pace);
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

/** Load the actual armatures without a browser or textures. */
async function playerModel() {
  const models = spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async (url) => new GLTFLoader().parseAsync(await Bun.file(url).arrayBuffer(), ""));
  const textures = spyOn(THREE.TextureLoader.prototype, "load").mockImplementation((_, ready) => {
    const texture = new THREE.Texture<HTMLImageElement>();
    ready?.(texture);
    return texture;
  });
  try {
    return await createBody();
  } finally {
    models.mockRestore();
    textures.mockRestore();
  }
}

describe("a run seen from above", () => {
  /** Runs straight ahead at a steady speed, and gives the joints in the world, a meter being a meter for the arms too, for every step of the last second. */
  async function running(pace: number, pitch: number) {
    const model = await playerModel();
    const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
    // High above the city, where the hands find no obstacle to reach for.
    const p = createPlayer(v3(0, 900, 0));
    p.grounded = true;
    p.pitch = pitch;
    p.velocity.set(0, 0, -pace);
    model.reset(p);
    const joints = (root: THREE.Object3D, ...names: string[]) => names.map((name) => eye.localToWorld(root.getObjectByName(name)!.getWorldPosition(v3(0, 0, 0))));
    return Array.from({ length: 3 / STEP }, () => {
      p.stride += (pace * STEP) / (1.05 + pace * 0.145);
      p.position.addScaledVector(p.velocity, STEP);
      head.step(p, STEP);
      eye.position.copy(head.position);
      eye.rotation.set(pitch, 0, head.roll, "YXZ");
      eye.updateMatrixWorld();
      model.update(p, head, [], eye, armsEye, STEP, null);
      const [hips] = joints(model.body, "hips");
      return {
        behind: hips.z - eye.position.z,
        aim: eye.rotation.toArray().slice(0, 3),
        hips: hips.sub(p.position),
        legs: ["r", "l"].map((side) => joints(model.body, `thigh_${side}`, `shin_${side}`)),
        arms: model.arms.children.map((arm) => joints(arm, "upper", "forearm", "hand")),
      };
    }).slice(2 / STEP);
  }

  test.each([-0.87, -1.1, -1.48])("the hips stay over the feet and each thigh swings behind them, looking down by %d", async (pitch) => {
    const [ahead, down] = [await running(10.5, 0), await running(10.5, pitch)];
    down.forEach(({ hips }, i) => expect(hips.distanceTo(ahead[i].hips)).toBeLessThan(0.01));
    for (const side of [0, 1]) {
      const swing = down.map(({ legs }) => {
        const [hip, knee] = legs[side];
        return THREE.MathUtils.radToDeg(Math.atan2(hip.z - knee.z, hip.y - knee.y));
      });
      expect(Math.min(...swing)).toBeWithin(-42, -30);
      expect(Math.max(...swing)).toBeWithin(72, 82);
    }
  });

  test.each([-0.87, -1.1, -1.48])("the eyes slide ahead of the hips and keep their aim, looking down by %d", async (pitch) => {
    const [ahead, down] = [await running(10.5, 0), await running(10.5, pitch)];
    down.forEach(({ behind, aim }, i) => {
      expect(behind).toBeWithin(ahead[i].behind + 0.04, 0.45);
      expect(aim).toEqual([pitch, 0, ahead[i].aim[2]]);
    });
  });

  test.each([-0.87, -1.1, -1.48])("each fist reaches 12 to 21 cm ahead of its shoulder on a bent elbow, looking down by %d", async (pitch) => {
    const down = await running(10.5, pitch);
    for (const side of [0, 1]) {
      expect(Math.max(...down.map(({ arms }) => arms[side][0].z - arms[side][2].z))).toBeWithin(0.12, 0.21);
      for (const { arms } of down) {
        const [shoulder, elbow, wrist] = arms[side];
        expect(wrist.distanceTo(shoulder)).toBeLessThan(0.55);
        expect(elbow.clone().sub(shoulder).angleTo(wrist.clone().sub(elbow))).toBeGreaterThan(0.6);
      }
    }
  });
});

/** How far the hand and wrist reach into Pom's hood and face, in meters. Below zero they are clear. */
function insidePom(arms: THREE.Object3D) {
  arms.updateMatrixWorld(true);
  const pom = arms.getObjectByName("pom")!;
  const toPom = pom.matrixWorld.clone().invert();
  const at = v3(0, 0, 0);
  let deepest = -Infinity;
  for (const name of ["glove_right", "skin_right"]) {
    arms.getObjectByName(name)!.traverse((mesh) => {
      if (!(mesh instanceof THREE.SkinnedMesh)) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i += 3) {
        mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld).applyMatrix4(toPom);
        // The face looks along +y and the crown points along -z. The hood is a dome behind it.
        const across = Math.hypot(at.x / 0.056, at.z / (at.z < 0 ? 0.062 : 0.077));
        if (across < 1 && at.y < 0.03) deepest = Math.max(deepest, at.y - 0.002 + 0.022 * Math.sqrt(1 - across ** 2));
      }
    });
  }
  return deepest * pom.getWorldScale(v3(0, 0, 0)).x;
}

test("Pom stays clear of the hand, the fingers and the eyes all along the route", async () => {
  const model = await playerModel();
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const play = createBot();
  const p = createPlayer();
  const pom = model.arms.getObjectByName("pom")!;
  for (let i = 0; p.time < 46; i++) {
    step(p, play(p));
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (i % 6) continue;
    expect(insidePom(model.arms)).toBeLessThan(0);
    expect(pom.getWorldPosition(v3(0, 0, 0)).length()).toBeGreaterThan(0.2);
  }
});

test("Pom faces Pim in the air, in a swing and after a landing, on a straight wrist", async () => {
  const model = await playerModel();
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const play = createBot();
  const p = createPlayer();
  const bone = (name: string) => model.arms.getObjectByName(name)!;
  const at = (name: string) => bone(name).getWorldPosition(v3(0, 0, 0));
  const moments = [15.3, 16.5, 17.5, 20.4, 22.5, 25.5];
  for (const moment of moments) {
    while (p.time < moment) {
      step(p, play(p));
      head.step(p, STEP);
      eye.position.copy(head.position);
      eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
      eye.fov = head.fov;
      eye.updateMatrixWorld();
      model.update(p, head, p.events, eye, armsEye, STEP, null);
    }
    model.arms.updateMatrixWorld(true);
    const face = v3(0, 0, 1).transformDirection(bone("pom_neck").matrixWorld);
    expect(THREE.MathUtils.radToDeg(face.angleTo(at("pom_face").negate()))).toBeLessThan(60);
    const fingers = v3(0, 1, 0).transformDirection(bone("hand").matrixWorld);
    expect(THREE.MathUtils.radToDeg(fingers.angleTo(at("hand").sub(at("forearm"))))).toBeLessThan(8);
  }
});

test.each(["swing", "orchard line"])("the line leaves Pom’s guide clear of the face and within arm’s reach on the %s", async (route) => {
  const model = await playerModel();
  const cable = model.line[0] as THREE.InstancedMesh;
  const eye = new THREE.PerspectiveCamera();
  const armsEye = new THREE.PerspectiveCamera();
  const head = new Head();
  const run = route === "orchard line";
  const play = createBot();
  const p = createPlayer(run ? orchardLine.ride.at(30, new THREE.Vector3()).add(v3(0, -9, 0)) : undefined);
  p.grounded = !run;
  const at = (name: string) => model.arms.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
  let taut = 0;
  let returning = 0;
  while (p.time < (run ? 3 : 17.3)) {
    const input = run ? { move: { x: 0, y: 1 }, yaw: 0, pitch: 0, jump: false, hook: true } : play(p);
    if (p.rope?.taut && !run) input.jump = true;
    step(p, input);
    head.step(p, STEP);
    if (!run && p.time < 14.3) continue;
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (!cable.visible) continue;
    if (p.rope?.taut) taut++;
    if (!p.rope) returning++;
    expect(at("hand").distanceTo(at("upper"))).toBeLessThan(0.55);
    const lens = Math.tan(armsEye.fov * Math.PI / 360) / Math.tan(eye.fov * Math.PI / 360);
    const segment = new THREE.Matrix4();
    const end = (y: number) => v3(0, y, 0).applyMatrix4(segment);
    const inArms = (y: number) => eye.worldToLocal(end(y)).multiply(v3(lens, lens, 1));
    cable.getMatrixAt(0, segment);
    const mouth = at("mouth");
    expect(inArms(-0.5).distanceTo(mouth)).toBeLessThan(0.0001);
    const bore = mouth.clone().sub(at("guide"));
    expect(inArms(0.5).sub(inArms(-0.5)).angleTo(bore)).toBeLessThan(0.03);
    const face = at("pom_face");
    let clearance = Infinity;
    const closest = new THREE.Vector3();
    for (let i = 0; i < cable.count; i++) {
      cable.getMatrixAt(i, segment);
      new THREE.Line3(inArms(-0.5), inArms(0.5)).closestPointToPoint(face, true, closest);
      clearance = Math.min(clearance, closest.distanceTo(face));
    }
    expect(clearance).toBeGreaterThan(0.055);
    if (p.rope?.taut) expect(end(0.5).distanceTo(p.rope.point)).toBeLessThan(0.001);
  }
  expect(taut).toBeGreaterThan(30);
  if (!run) expect(returning).toBeGreaterThan(10);
});

test("around a bend the drawn line has no gap from Pom to the hook, and both arms stay within reach with bent elbows", async () => {
  const model = await playerModel();
  const arms = model.arms.children.map((arm) => ["upper", "forearm", "hand"].map((name) => arm.getObjectByName(name)!));
  expect(arms.length).toBe(2);
  const cable = model.line[0] as THREE.InstancedMesh;
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const p = createPlayer(v3(-38, 0, -128));
  p.grounded = false;
  const segment = new THREE.Matrix4();
  let most = 0;
  while (p.time < 2.5) {
    step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump: false, hook: true });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (!p.rope?.bends.length || p.rope.age < p.rope.arrives) continue;
    most = Math.max(most, p.rope.bends.length);
    for (const arm of arms) {
      const [shoulder, elbow, wrist] = arm.map((bone) => bone.getWorldPosition(v3(0, 0, 0)));
      expect(wrist.distanceTo(shoulder)).toBeLessThan(0.55);
      expect(elbow.clone().sub(shoulder).angleTo(wrist.clone().sub(elbow))).toBeGreaterThan(0.1);
    }
    const pieces = Array.from({ length: cable.count }, (_, i) => {
      cable.getMatrixAt(i, segment);
      return [v3(0, -0.5, 0).applyMatrix4(segment), v3(0, 0.5, 0).applyMatrix4(segment)];
    });
    for (let i = 1; i < pieces.length; i++) expect(pieces[i][0].distanceTo(pieces[i - 1][1])).toBeLessThan(0.001);
    for (const spot of [...p.rope.bends.map(({ point }) => point), p.rope.point]) expect(Math.min(...pieces.map(([, end]) => end.distanceTo(spot)))).toBeLessThan(0.001);
  }
  expect(most).toBeGreaterThan(2);
});

test("Pim climbs with hands in front of the wall, and Pom turns smoothly to the throw", async () => {
  const model = await playerModel();
  const eye = new THREE.PerspectiveCamera();
  const armsEye = new THREE.PerspectiveCamera();
  const head = new Head();
  const play = createBot();
  const p = createPlayer();
  const hood = model.arms.getObjectByName("pom_neck")!;
  const before = new THREE.Quaternion();
  let climbing = 0;
  while (p.time < 13) {
    step(p, play(p));
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    const now = hood.getWorldQuaternion(new THREE.Quaternion());
    if (p.time > 12) expect(now.angleTo(before)).toBeLessThan(0.2);
    before.copy(now);
    const v = p.vault;
    if (!v || v.rise < 1.4) continue;
    climbing++;
    const lens = Math.tan((armsEye.fov * Math.PI) / 360) / Math.tan((eye.fov * Math.PI) / 360);
    for (const tip of ["index_3", "middle_3", "ring_3", "pinky_3"]) {
      model.arms.traverse((bone) => {
        if (!bone.name.startsWith(tip)) return;
        const at = eye.localToWorld(bone.getWorldPosition(new THREE.Vector3()).divide(v3(lens, lens, 1)));
        if (at.clone().sub(v.from).dot(v.direction) > v.edge) expect(at.y).toBeGreaterThan(v.from.y + v.rise - 0.04);
      });
    }
  }
  expect(climbing).toBeGreaterThan(30);
});

test("in a pull-up both hands hold the edge of the wall with bent elbows", async () => {
  const model = await playerModel();
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const [face, top] = [-425.06, -21.97];
  const p = createPlayer(v3(-69.91, sandAt(-69.91, face - 12) + 0.05, face - 12));
  let held = 0;
  for (let i = 0; i < 240; i++) {
    step(p, { move: { x: 0, y: 1 }, yaw: Math.PI, pitch: 0, jump: p.position.z > face - 3 && !p.vault, hook: false });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (!p.vault) continue;
    const lens = Math.tan((armsEye.fov * Math.PI) / 360) / Math.tan((eye.fov * Math.PI) / 360);
    const bones = (name: string) => {
      const found: THREE.Object3D[] = [];
      model.arms.traverse((bone) => bone.name === name && found.push(bone));
      return found.map((bone) => bone.getWorldPosition(v3(0, 0, 0)));
    };
    const [hands, elbows, shoulders] = [bones("hand"), bones("forearm"), bones("upper")];
    expect(hands).toHaveLength(2);
    hands.forEach((hand, k) => {
      expect(hand.distanceTo(shoulders[k])).toBeLessThan(0.55);
      const since = p.vault!.time - p.vault!.grip;
      if (since < 0 || since > 0.14) return;
      held++;
      // A straight arm is 0 degrees.
      const bend = elbows[k].clone().sub(shoulders[k]).angleTo(hand.clone().sub(elbows[k]));
      expect(THREE.MathUtils.radToDeg(bend)).toBeWithin(35, 145);
      const at = eye.localToWorld(hand.clone().divide(v3(lens, lens, 1)));
      expect(Math.abs(at.y - top)).toBeLessThan(0.12);
      expect(Math.abs(at.z - face)).toBeLessThan(0.16);
    });
  }
  expect(held).toBeGreaterThan(10);
});

/** Jumps at a ledge and climbs it, looking `aside` of it by so many radians. Draws `fps` pictures a second between the steps, as the game does. Gives both hands in every picture of the climb, in the world or as seen from the train car that they climb, and how deep they are in the stone. */
async function pullUp([x, y, z]: number[], wall: number, aside = 0, car = -1, time = 0, fps = 1 / STEP) {
  const model = await playerModel();
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const p = createPlayer(v3(x, y, z));
  p.grounded = false;
  p.sinceGround = 9;
  p.velocity.set(-3 * Math.sin(wall), 3.5, -3 * Math.cos(wall));
  if (car >= 0) {
    p.time = time;
    moveSolids(time, p.sky.aim);
    // As after a jump on the train.
    p.velocity.add(velocityOn(car, p.position, p.ground));
    p.sinceGround = 0.3;
  }
  /** Where a spot is as seen from the car, if there is one, `late` seconds before the last step. */
  const seen = (at: THREE.Vector3, late: number) => {
    if (car < 0) return at;
    moveSolids(p.time - late, p.sky.aim);
    at.sub(solids[car].center).applyQuaternion(solids[car].turn.clone().invert());
    moveSolids(p.time, p.sky.aim);
    return at;
  };
  model.reset(p);
  const hands = model.arms.children.slice(0, 2);
  const steps: { since: number; knuckles: THREE.Vector3[]; tips: THREE.Vector3[]; reach: number[]; depth: number }[] = [];
  head.step(p, STEP);
  const before = { position: head.position.clone(), roll: head.roll, fov: head.fov };
  let spare = 0;
  for (let i = 0; i < 1.2 * fps; i++) {
    const events: typeof p.events = [];
    for (spare += 1 / fps; spare >= STEP; spare -= STEP) {
      Object.assign(before, { position: head.position.clone(), roll: head.roll, fov: head.fov });
      step(p, { move: { x: Math.sin(aside), y: Math.cos(aside) }, yaw: wall + aside, pitch: 0, jump: false, hook: false });
      head.step(p, STEP);
      events.push(...p.events);
    }
    if (!p.vault) break;
    const v = p.vault;
    const t = spare / STEP;
    const late = STEP - spare;
    eye.position.lerpVectors(before.position, head.position, t);
    eye.rotation.set(p.pitch, p.yaw, THREE.MathUtils.lerp(before.roll, head.roll, t), "YXZ");
    eye.fov = THREE.MathUtils.lerp(before.fov, head.fov, t);
    eye.updateMatrixWorld();
    model.update(p, head, events, eye, armsEye, 1 / fps, null, late);
    model.arms.updateMatrixWorld(true);
    const lens = Math.tan((armsEye.fov * Math.PI) / 360) / Math.tan((eye.fov * Math.PI) / 360);
    const world = (at: THREE.Vector3) => eye.localToWorld(at.divide(v3(lens, lens, 1)));
    const bone = (arm: THREE.Object3D, name: string) => arm.getObjectByName(name)!.getWorldPosition(v3(0, 0, 0));
    const edge = v.from.clone().addScaledVector(v.direction, v.edge).setY(v.from.y + v.rise - 0.03);
    const inward = v3(-v.along.z, 0, v.along.x);
    if (inward.dot(v.direction) < 0) inward.negate();
    let depth = 0;
    for (const arm of hands) arm.traverse((mesh) => {
      if (!(mesh instanceof THREE.SkinnedMesh) || !/glove|skin/.test(mesh.name)) return;
      const { position } = mesh.geometry.attributes;
      for (let j = 0; j < position.count; j += 5) {
        const at = world(mesh.applyBoneTransform(j, v3(0, 0, 0).fromBufferAttribute(position, j)).applyMatrix4(mesh.matrixWorld)).sub(edge);
        depth = Math.max(depth, Math.min(at.dot(inward), -at.y));
      }
    });
    steps.push({
      since: v.time - v.grip,
      knuckles: hands.map((arm) => seen(world(bone(arm, "middle_1")), late)),
      tips: hands.map((arm) => seen(world(bone(arm, "middle_3")), late)),
      reach: hands.map((arm) => bone(arm, "hand").distanceTo(bone(arm, "upper"))),
      depth,
    });
  }
  return steps;
}

const pullUps = [
  ["a railing", [40.07, 12.6, -20.7], -Math.PI / 2, 0],
  ["a thin wall", [166.2, 11.77, -396.26], 2.793, 0],
  ["a high wall", [91.4, 0.4, -354.15], 0, 0],
  ["a high wall, looking aside", [91.4, 0.4, -354.15], 0, 0.9],
] as const;

test.each(pullUps)("both hands stay planted on %s while the elbows fold and straighten", async (_, at, wall, aside) => {
  const held = (await pullUp([...at], wall, aside)).filter(({ since }) => since > 0.06 && since < 0.2);
  expect(held.length).toBeGreaterThan(14);
  for (const { knuckles, tips, reach } of held) {
    for (const side of [0, 1]) {
      expect(knuckles[side].distanceTo(held[0].knuckles[side])).toBeLessThan(0.008);
      expect(tips[side].distanceTo(held[0].tips[side])).toBeLessThan(0.015);
      expect(reach[side]).toBeLessThan(0.55);
    }
  }
});

const rides = [1, -1].flatMap((side) => [6, 60].flatMap((time) => [60, 90, 120].map((fps) => [side, time, fps] as const)));
test.each(rides)("both hands stay where they are on side %d of a train that turns, %d s into the game, at %d pictures a second", async (side, time, fps) => {
  const car = FIRST_CAR + 1;
  moveSolids(time, createPlayer().sky.aim);
  const { center, half, turn } = solids[car];
  const out = v3(side, 0, 0).applyQuaternion(turn);
  const at = v3(side * (half.x + 0.45), half.y - 2.2, 0).applyQuaternion(turn).add(center);
  const held = (await pullUp(at.toArray(), Math.atan2(out.x, out.z), 0, car, time, fps)).filter(({ since }) => since > 0.06 && since < 0.2);
  expect(held.length).toBeGreaterThan(0.12 * fps);
  const slid = held.flatMap(({ knuckles }) => knuckles.map((at, hand) => at.distanceTo(held[0].knuckles[hand])));
  expect(Math.max(...slid)).toBeLessThan(0.008);
});

test.each(pullUps)("no finger goes into %s from the reach to letting go", async (_, at, wall, aside) => {
  const steps = (await pullUp([...at], wall, aside)).filter(({ since }) => since > -0.1);
  for (const { depth } of steps) expect(depth).toBeLessThan(0.003);
});

const ladderCases = [
  ["fire escape", ladders.find((l) => l.foot.distanceTo(v3(42.7, -21.95, -393.75)) < 0.1)!],
  ["leaning roof ladder", ladders.find((l) => l.lean > 0)!],
  ["orchard ladder", ladders.find((l) => l.spacing > 0.4)!],
] as const;

test.each(ladderCases)("Pim’s hands hold real rungs on the %s while climbing, pausing and backing down", async (_, ladder) => {
  const model = await playerModel();
  const eye = new THREE.PerspectiveCamera();
  const armsEye = new THREE.PerspectiveCamera();
  const head = new Head();
  const yaw = Math.atan2(ladder.out.x, ladder.out.z);
  const p = createPlayer(ladder.foot.clone().addScaledVector(ladder.out, 0.63).add(v3(0, -0.55, 0)));
  p.grounded = false;
  let contacts = 0;
  let paused: THREE.Vector3[] = [];
  const hands = model.arms.children.map((arm) => ["upper", "forearm", "hand", "middle_2"].map((name) => arm.getObjectByName(name)!));
  for (let i = 0; i < 135; i++) {
    const move = i < 74 ? 1 : i < 104 ? 0 : -1;
    step(p, { move: { x: 0, y: move }, yaw: yaw + (move === 0 ? 0.2 * Math.sin((i - 74) * 0.1) : 0), pitch: -0.27, jump: false, hook: false });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    expect(p.climb).not.toBeNull();
    if (i < 32) continue;
    if (i % 3 === 0) expect(insidePom(model.arms)).toBeLessThan(0);
    const current = hands.map((bones) => bones.map((bone) => bone.getWorldPosition(v3(0, 0, 0))));
    const planted = current.flatMap(([shoulder, elbow, wrist, knuckle], j) => {
      expect(wrist.distanceTo(shoulder)).toBeLessThan(0.55);
      expect(elbow.distanceTo(wrist)).toBeCloseTo(FOREARM, 4);
      const { from, to, reach } = rungStep(ladder, p.climb!.height + HAND_HEIGHT, j === 0 ? 1 : -1);
      if (reach > 0 && reach < 1) return [];
      const rung = rungAt(ladder, reach === 0 ? from : to, v3(0, 0, 0));
      const at = eye.localToWorld(knuckle);
      const gap = at.clone().sub(rung);
      expect(Math.hypot(gap.y, gap.dot(ladder.out))).toBeLessThan(0.075);
      return [at];
    });
    expect(planted.length).toBeGreaterThan(0);
    if (i === 74) paused = planted;
    if (i > 74 && i < 104) {
      expect(p.events.some((event) => event.kind === "grip")).toBe(false);
      expect(planted).toHaveLength(paused.length);
      planted.forEach((at, j) => expect(at.distanceTo(paused[j])).toBeLessThan(0.025));
    }
    contacts += p.events.filter((event) => event.kind === "grip").length;
  }
  expect(contacts).toBeGreaterThan(2);
});

test.each(ladderCases)("Pim stays in reach of a rung on the %s until stepping over the top", async (_, ladder) => {
  const model = await playerModel();
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const yaw = Math.atan2(ladder.out.x, ladder.out.z);
  const across = v3(ladder.out.z, 0, -ladder.out.x);
  const start = ladder.land.y - 2.1;
  const p = createPlayer(ladder.foot.clone().addScaledVector(ladder.out, 0.63 - ladder.lean * (start - ladder.foot.y)).setY(start));
  p.grounded = false;
  const ends = model.arms.children.map((arm) => ["upper", "forearm", "hand", "middle_2"].map((name) => arm.getObjectByName(name)!));
  let pause = 0;
  let transferred = false;
  for (let i = 0; i < 240; i++) {
    const wait = p.climb && p.climb.height >= ladder.land.y - 0.64 && pause < 36;
    if (wait) pause++;
    step(p, { move: { x: 0, y: wait ? 0 : 1 }, yaw, pitch: -0.4, jump: false, hook: false });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);

    const lens = Math.tan(THREE.MathUtils.degToRad(armsEye.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(eye.fov / 2));
    const toWorld = (at: THREE.Vector3) => eye.localToWorld(at.clone().divide(v3(lens, lens, 1)));
    let gap = Infinity;
    for (const bones of ends) {
      const [shoulder, elbow, wrist, knuckle] = bones.map((bone) => bone.getWorldPosition(v3(0, 0, 0)));
      expect(wrist.distanceTo(shoulder)).toBeLessThan(UPPER + FOREARM - 0.004);
      expect(elbow.distanceTo(shoulder)).toBeCloseTo(UPPER, 4);
      expect(elbow.distanceTo(wrist)).toBeCloseTo(FOREARM, 4);
      const at = toWorld(knuckle);
      const rung = THREE.MathUtils.clamp(Math.round((at.y - ladder.foot.y) / ladder.spacing), 0, ladder.rungCount - 1);
      const offset = at.sub(rungAt(ladder, rung, v3(0, 0, 0)));
      if (Math.abs(offset.dot(across)) < 0.2) gap = Math.min(gap, Math.hypot(offset.y, offset.dot(ladder.out)));
    }
    if (p.climb && pause > 0 && p.climb.over <= 0) expect(gap).toBeLessThan(0.075);
    if (p.climb && p.climb.over > 0) transferred = true;
    if (transferred && p.grounded) break;
  }
  expect(pause).toBe(36);
  expect(transferred).toBe(true);
  expect(p.grounded).toBe(true);
  expect(p.position.distanceTo(ladder.land)).toBeLessThan(0.05);
});

/** How many degrees the hand bends sideways from the forearm. */
function towardsThumb(arm: THREE.Object3D) {
  const at = (name: string) => arm.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
  const forearm = at("hand").sub(at("forearm"));
  const fingers = v3(0, 1, 0).applyQuaternion(arm.getObjectByName("hand")!.getWorldQuaternion(new THREE.Quaternion()));
  const thumb = at("index_1").sub(at("pinky_1")).projectOnPlane(fingers).normalize();
  return THREE.MathUtils.radToDeg(Math.atan2(-forearm.dot(thumb), forearm.dot(fingers)));
}

test.each([["right", 1], ["left", -1]] as const)("the %s wrist stops bending sideways where a real wrist does", async (_, side) => {
  const bend = async (across: number) => {
    const model = (await playerModel()).arms.children[side > 0 ? 0 : 1];
    const arm = new Arm(new Rig(model), side, pose([0, 0, -0.45], [side * across, 0, -1], [0, 1, 0], 0));
    for (let i = 0; i < 60; i++) arm.solve(v3(0, 0, 0), new THREE.Quaternion(), 0, 1 / 60);
    return towardsThumb(model);
  };
  // The knuckles do not lie quite level across the hand.
  expect(Math.abs((await bend(-2)) - 20)).toBeLessThan(3);
  expect(Math.abs((await bend(2)) + 30)).toBeLessThan(3);
});

test("Pim’s wrists hardly bend sideways in a swing", async () => {
  const model = await playerModel();
  const eye = new THREE.PerspectiveCamera();
  const head = new Head();
  const play = createBot();
  const p = createPlayer();
  let swinging = 0;
  while (p.time < 16.5) {
    step(p, play(p));
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, new THREE.PerspectiveCamera(), STEP, null);
    if (!p.rope?.taut) continue;
    swinging++;
    for (const arm of model.arms.children) {
      expect(towardsThumb(arm)).toBeLessThan(22);
      expect(towardsThumb(arm)).toBeGreaterThan(-32);
    }
  }
  expect(swinging).toBeGreaterThan(30);
});

test("a taut line with nothing to bend around is drawn straight, also while the hand reaches towards the hook", async () => {
  const model = await playerModel();
  const cable = model.line[0] as THREE.InstancedMesh;
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const p = createPlayer(v3(0, 30, -109));
  p.grounded = false;
  p.velocity.set(0, -14, -10);
  const [segment, on] = [new THREE.Matrix4(), v3(0, 0, 0)];
  let [caught, reached, most, settled] = [Infinity, 0, 0, 0];
  while (p.time < 1.6) {
    step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0, jump: false, hook: true });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (!p.rope?.taut || p.rope.bends.length) continue;
    caught = Math.min(caught, p.time);
    // The line snaps straight in the first tenth of a second.
    if (p.time - caught < 0.1) continue;
    const ends = Array.from({ length: cable.count }, (_, i) => {
      cable.getMatrixAt(i, segment);
      return v3(0, -0.5, 0).applyMatrix4(segment);
    });
    const straight = new THREE.Line3(ends[0], p.rope.point);
    // The hand is closer to the hook than the eye that the line's length is measured from.
    if (p.rope.length - ends[0].distanceTo(p.rope.point) > 0.2) reached++;
    const droop = Math.max(...ends.map((end) => straight.closestPointToPoint(end, true, on).distanceTo(end)));
    most = Math.max(most, droop);
    if (p.time - caught > 0.6) settled = Math.max(settled, droop);
  }
  expect(reached).toBeGreaterThan(5);
  expect(most).toBeLessThan(0.08);
  // Once the thrum has died away, it lies straight.
  expect(settled).toBeLessThan(0.02);
});

test("each stretch of a bent line hums by itself, and a released line comes off its bends at once and flies straight from the hand", async () => {
  const model = await playerModel();
  const cable = model.line[0] as THREE.InstancedMesh;
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const p = createPlayer(v3(-9, 0, 37));
  p.grounded = false;
  const segment = new THREE.Matrix4();
  /** How far the drawn line is from a course of straight stretches, in each of them. */
  const away = (course: THREE.Vector3[]) => {
    const most = course.slice(1).map(() => 0);
    for (let i = 1; i < cable.count; i++) {
      cable.getMatrixAt(i, segment);
      const spot = v3(0, -0.5, 0).applyMatrix4(segment);
      const far = most.map((_, k) => new THREE.Line3(course[k], course[k + 1]).closestPointToPoint(spot, true, v3(0, 0, 0)).distanceTo(spot));
      const near = far.indexOf(Math.min(...far));
      most[near] = Math.max(most[near], far[near]);
    }
    return most;
  };
  const start = () => {
    cable.getMatrixAt(0, segment);
    return v3(0, -0.5, 0).applyMatrix4(segment);
  };
  let hums = 0, bends: THREE.Vector3[] = [], way = v3(0, 0, 0), flown = 0;
  while (p.time < 2.4) {
    const hook = p.time < 2;
    step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump: false, hook });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (p.rope?.bends.length) {
      bends = p.rope.bends.map(({ point }) => point.clone()).toReversed();
      const course = [start(), ...bends, p.rope.point];
      way = course[1].clone().sub(course[0]).normalize();
      if (away(course).filter((far) => far > 0.005).length > 1) hums++;
    } else if (!p.rope && cable.visible && ++flown > 0.13 / STEP) {
      expect(away([start(), start().addScaledVector(way, 60)])[0]).toBeLessThan(0.3);
    }
  }
  expect(hums).toBeGreaterThan(5);
  expect(flown).toBeGreaterThan(0.25 / STEP);
});

test("a bent line that leads behind Pim draws the right hand around the side and back, without a jerk and with a bent elbow", async () => {
  const model = await playerModel();
  const [shoulder, elbow, hand] = ["upper", "forearm", "hand"].map((name) => model.arms.children[0].getObjectByName(name)!);
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const p = createPlayer(v3(5, 0, 31));
  p.grounded = false;
  let last: THREE.Vector3 | null = null, back = -1;
  while (p.time < 2.8) {
    // Pim looks away from the line.
    step(p, { move: { x: 0, y: 1 }, yaw: Math.PI * THREE.MathUtils.smoothstep(p.time, 1.2, 2), pitch: 0.1, jump: false, hook: true });
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (!p.rope?.bends.length) continue;
    model.arms.updateMatrixWorld(true);
    const [wrist, bend] = [hand, elbow].map((bone) => bone.getWorldPosition(v3(0, 0, 0)).sub(shoulder.getWorldPosition(v3(0, 0, 0))));
    if (last) expect(wrist.distanceTo(last)).toBeLessThan(0.035);
    expect(wrist.length()).toBeGreaterThan(0.3);
    expect(wrist.length()).toBeLessThanOrEqual(REACH + 1e-6);
    expect(bend.angleTo(wrist.clone().sub(bend))).toBeGreaterThan(0.1);
    last = wrist;
    const behind = eye.worldToLocal(leadsTo(p.rope).clone()).normalize().z;
    if (behind > 0.7) back = Math.max(back, wrist.z);
  }
  expect(back).toBeGreaterThan(0.05);
});
