import { expect, test } from "bun:test";
import { Quaternion, Vector3 } from "three";
import { TURN, WEATHERS, type WeatherName, aimedAt, settledOn, sunOf } from "../../look/weather";
import { press } from "../../movement/forecast";
import { type Input, STEP, createPlayer, step } from "../../movement/player";
import { replay } from "../../replay";
import { createRecorder } from "../../report";
import { city } from "../../world/city";
import type { Box } from "../../world/level";
import { solids } from "../../world/solids";
import { DECK } from "./kit";
import { TURNING, frameOf, hanging, hubs, onGlass, standing, turnOf } from "./mirrors";

const NAMES = Object.keys(WEATHERS) as WeatherName[];
const CHANGES = NAMES.flatMap((from) => NAMES.filter((to) => sunOf(from).distanceTo(sunOf(to)) > 0.01).map((to) => ({ from, to })));
const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
/** Runs at a spot from where Pim stands. */
const toward = ({ x, z }: Vector3, p: { position: Vector3 }): Input => ({ ...still, move: { x: 0, y: 1 }, yaw: Math.atan2(p.position.x - x, p.position.z - z) });

test("every mirror sends the light it is pointed at to the middle of its own mirror in the chandelier, all through a change", () => {
  for (const change of CHANGES) for (const since of [0, 1, 2.2, 3.7, TURN]) hubs.forEach((_, i) => {
    const aim = { ...change, since }, { middle, out } = standing(i, aim), sun = aimedAt(aim);
    const sent = sun.clone().negate().addScaledVector(out, 2 * sun.dot(out));
    expect(sent.angleTo(hanging[i].middle.clone().sub(middle))).toBeLessThan(1e-5);
  });
});

test("no mirror jumps on its way from one sun to the next, and on the route none turns faster than 20 degrees a second", () => {
  const [last, turn] = [new Quaternion(), new Quaternion()];
  const route = new Set<WeatherName>(["afternoon", "storm", "dusk"]);
  for (const change of CHANGES) hubs.forEach((_, i) => {
    const most = ((route.has(change.from) && route.has(change.to) ? 20 : 60) * Math.PI) / 180 / 60;
    turnOf(i, settledOn(change.from), last);
    for (let since = 0; since < TURN + 0.05; since += 1 / 60) {
      expect(turnOf(i, { ...change, since }, turn).angleTo(last)).toBeLessThan(most);
      last.copy(turn);
    }
  });
});

test("the mirrors turn clear of the railing, the arches, the workshop and each other", () => {
  const { glass } = TURNING, rim: Vector3[] = [];
  for (let k = -1; k < 1; k += 0.125) for (const [a, b] of [[k, -1], [-k, 1], [1, k], [-1, -k]]) for (const off of [0, -0.21]) rim.push(onGlass(glass, a * 1.04, b * 1.03, off));
  const own = (box: Box, hub: Vector3) => Math.hypot(box.center.x - hub.x, box.center.z - hub.z) < 0.9 && box.center.y < hub.y;
  const close = hubs.map((hub) => [...city.built.values()].flat().filter((box) => box.center.distanceTo(hub) - box.half.length() < 2.7 && !own(box, hub)));
  const [turn, back, spot] = [new Quaternion(), new Quaternion(), new Vector3()];
  let room = Infinity;
  for (const change of CHANGES) for (let since = 0; since <= TURN; since += TURN / 10) {
    const rims = hubs.map((hub, i) => (turnOf(i, { ...change, since }, turn), rim.map((p) => p.clone().applyQuaternion(turn).add(hub))));
    rims.forEach((points, i) => {
      for (const { center, half, turn } of close[i]) {
        back.copy(turn).invert();
        for (const p of points) {
          spot.copy(p).sub(center).applyQuaternion(back);
          room = Math.min(room, Math.hypot(Math.max(0, Math.abs(spot.x) - half.x), Math.max(0, Math.abs(spot.y) - half.y), Math.max(0, Math.abs(spot.z) - half.z)));
        }
      }
      rims.forEach((others, j) => {
        if (j > i && hubs[i].distanceTo(hubs[j]) < 5.6) for (const p of points) for (const o of others) room = Math.min(room, p.distanceTo(o));
      });
    });
  }
  expect(room).toBeGreaterThan(0.1);
});

test("the iron that Pim feels stands where the glass is drawn", () => {
  const p = createPlayer(new Vector3(0, DECK, 20), "dusk");
  step(p, still);
  hubs.forEach((_, i) => {
    const [back] = frameOf(standing(i, p.sky.aim), 0.12).backs;
    expect(solids.some(({ center, surface }) => surface === "steel" && center.distanceTo(back.center) < 1e-6)).toBe(true);
  });
});

/** Drops Pim onto the middle of a mirror, and says how high the feet are when something stops them. */
function landing(i: number, name: WeatherName, over: Vector3) {
  const p = createPlayer(over.clone().setY(DECK + 6.5), name);
  p.grounded = false;
  while (p.time < 2 && (p.velocity.y < -1 || p.time < 0.2)) step(p, still);
  return p.position.y;
}

test("Pim lands on a mirror where it stands in this weather, and falls past where it stood in another", () => {
  const [i, a, b] = [4, "clear", "sunset"] as const;
  // The head of the glass in one weather, where there is only air in the other.
  for (const [here, there] of [[a, b], [b, a]] as const) {
    const [on, off] = [here, there].map((name) => standing(i, settledOn(name)));
    const spots = [-0.8, -0.4, 0, 0.4, 0.8].flatMap((x) => [-0.85, 0.85].map((y) => onGlass(on, x, y)));
    const away = (p: Vector3) => {
      const y = off.middle.y - ((p.x - off.middle.x) * off.out.x + (p.z - off.middle.z) * off.out.z) / off.out.y;
      const from = new Vector3(p.x, y, p.z).sub(off.middle);
      return Math.max(Math.abs(from.dot(off.across)) - off.low, Math.abs(from.dot(off.up)) - off.half);
    };
    const spot = spots.sort((p, q) => away(q) - away(p))[0];
    expect(away(spot)).toBeGreaterThan(0.45);
    expect(landing(i, here, spot)).toBeGreaterThan(DECK + 1);
    expect(landing(i, there, spot)).toBeCloseTo(DECK, 1);
  }
});

test("a replay through a weather change and a weather key follows Pim exactly, also on a mirror that turns under them", () => {
  const glass = standing(4, settledOn("afternoon")).middle, p = createPlayer(glass.clone().setY(glass.y + 0.6));
  p.grounded = false;
  const recorder = createRecorder();
  let carried = 0;
  for (let i = 0; i < 14 / STEP; i++) {
    if (i === 60) for (const key of ["storm", "harvest", "dusk"] as const) press(p.sky, key), recorder.press(key);
    if (i === 6 / STEP) press(p.sky, "route"), recorder.press("route");
    const input = i > 7 / STEP ? toward(new Vector3(0, DECK, -60), p) : still;
    recorder.note(p, input);
    step(p, input);
    if (p.car >= 0 && p.ground.length() > 0.05) carried++;
  }
  expect(carried).toBeGreaterThan(60);
  expect(p.sky.to).toBe("storm");
  const again = replay(JSON.parse(JSON.stringify(recorder.recording())));
  expect(again.position).toEqual(p.position);
  expect(again.velocity).toEqual(p.velocity);
  expect(again.sky).toEqual(p.sky);
});

test("a recording from before the weather was in it keeps the weather of its report", () => {
  const { sky: _, ...start } = createPlayer();
  const again = replay({ start: start as ReturnType<typeof createPlayer>, inputs: [[120, 0, 0, 0, 0, false, false]] }, undefined, "ebb");
  expect(again.sky).toMatchObject({ kept: true, from: "ebb", to: "ebb" });
});

test("the mirrors and the First Deck each load on their own", () => {
  for (const file of ["mirrors", "first-deck"]) {
    const { exitCode, stderr } = Bun.spawnSync([process.execPath, "-e", `await import(${JSON.stringify(`${import.meta.dir}/${file}`)})`]);
    expect(stderr.toString()).toBe("");
    expect(exitCode).toBe(0);
  }
});
