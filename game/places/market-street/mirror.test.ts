import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { direction } from "../../look/air";
import { WEATHERS } from "../../look/weather";
import { EYE, STEP, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { FLOAT_SHAPES, SUN_MIRROR, WINCHES, createBuoys, floats, poseFloat } from "../../world/floats";
import { STREET } from "../../world/level";
import { matrixAt } from "../../world/place";
import { SHAFT, MIRROR as index, aimShaft } from "./market-street";

const { at, turn } = floats[index];
const sun = direction(WEATHERS.storm.sun.around, WEATHERS.storm.sun.up);

test("The mirror over Market Street throws the storm's sun down the beam", () => {
  const down = SHAFT.foot.clone().sub(SUN_MIRROR).normalize();
  expect(down.angleTo(SHAFT.foot.clone().sub(SHAFT.top))).toBeLessThan(0.01);
  const place = matrixAt({ x: at.x, y: at.y, z: at.z, turn });
  const glass = FLOAT_SHAPES["float-mirror"].map((shape) => shape(place)).find(({ center }) => center.distanceTo(SUN_MIRROR) < 0.01)!;
  const out = new Vector3(0, 0, 1).applyQuaternion(glass.turn);
  expect(sun.clone().negate().reflect(out).angleTo(down)).toBeLessThan(0.02);
});

test("Nothing stands between the sun and the mirror, or between the mirror and the paving", () => {
  for (const way of [sun, SHAFT.foot.clone().sub(SUN_MIRROR).normalize()]) {
    // Start clear of the glass itself.
    const from = SUN_MIRROR.clone().addScaledVector(way, 1.5);
    expect(raycast(from, way, 40)).toBeGreaterThanOrEqual(40);
  }
});

test("The beam swings with the mirror, and comes back when it hangs at rest", () => {
  const pose = { position: new Vector3(), turn: new Quaternion() };
  const beam = { top: new Vector3(), foot: new Vector3() };
  const rest = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn);
  aimShaft({ position: at, turn: rest }, beam);
  expect(beam.foot.distanceTo(SHAFT.foot)).toBeLessThan(0.01);
  expect(beam.top.distanceTo(SHAFT.top)).toBeLessThan(0.5);
  const buoy = createBuoys()[index];
  buoy.lean.set(0.1, 0, 0).applyQuaternion(rest);
  poseFloat(index, buoy, 0, pose.position, pose.turn);
  aimShaft(pose, beam);
  expect(beam.foot.y).toBeCloseTo(STREET);
  // Tipped up or down, a mirror turns light by twice as much.
  const tilted = beam.foot.clone().sub(beam.top).angleTo(SHAFT.foot.clone().sub(SHAFT.top));
  expect(tilted).toBeGreaterThan(0.17);
  expect(tilted).toBeLessThan(0.23);
});

test("The mirror's ropes pull evenly on both sides of its yoke", () => {
  expect(WINCHES.reduce((sum, { pivot }) => sum + pivot, 0)).toBe(0);
  const pull = new Vector3();
  for (const { foot } of WINCHES) pull.add(at.clone().sub(foot).normalize());
  expect(Math.hypot(pull.x, pull.z)).toBeLessThan(0.3);
});

test("Every winch of the mirror stands on level ground, with room for a crew around it", () => {
  for (const { foot } of WINCHES)
    for (let i = 0; i < 16; i++) {
      const way = new Vector3(Math.cos((i / 16) * Math.PI * 2), 0, Math.sin((i / 16) * Math.PI * 2));
      const beside = foot.clone().addScaledVector(way, 1.2);
      for (const high of [0.3, 1, 1.8]) expect(raycast(beside.clone().setY(foot.y + high), way, 0.8)).toBeGreaterThanOrEqual(0.8);
      expect(Math.abs(raycast(beside.setY(foot.y + 1), new Vector3(0, -1, 0), 3) - 1)).toBeLessThan(0.05);
    }
});

for (const [where, x, z] of [["beside the railway bridge", 2.35, -143.39], ["the lane under the mirror", -5, -128]] as const)
  test(`Pom catches the mirror's bar from ${where}, and lifts Pim off the street`, () => {
    const p = createPlayer(new Vector3(x, STREET, z));
    const to = at.clone().sub(p.position.clone().setY(STREET + EYE));
    const input = { move: { x: 0, y: 0 }, yaw: Math.atan2(-to.x, -to.z), pitch: Math.asin(to.y / to.length()), jump: false, hook: false };
    step(p, input);
    input.hook = true;
    let highest = STREET;
    for (let t = 0; t < 4; t += STEP) {
      step(p, input);
      expect(p.events.map(({ kind }) => kind)).not.toContain("respawn");
      highest = Math.max(highest, p.position.y);
    }
    expect(p.rope?.float?.index).toBe(index);
    expect(highest).toBeGreaterThan(STREET + 3);
  });
