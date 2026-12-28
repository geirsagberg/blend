import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { type Input, type Player, createPlayer, step } from "../../movement/player";
import { raycast } from "../../movement/solid";
import { WATER } from "../../world/level";
import { sandAt } from "./harbor";

/** Runs straight towards a spot on the map, until `done` or for so many seconds. */
function run(p: Player, [x, z]: number[], seconds: number, done = (_: Player) => false) {
  const heard: string[] = [];
  for (let i = 0; i < seconds * 120 && !done(p); i++) {
    step(p, { move: { x: 0, y: 1 }, yaw: Math.atan2(p.position.x - x, p.position.z - z), pitch: 0, jump: false, hook: false });
    heard.push(...p.events.map(({ kind }) => kind));
  }
  return heard;
}

test("Pim runs from the quay up the gangway to the deck of the ship, and down again", () => {
  const [foot, head, deck] = [[-86.6, -441], [-54.6, -481.4], [-53.9, -482.2]];
  for (const [x, z] of [[-88.5, -438], [-87.6, -437.2], [-90, -441.5]]) {
    const p = createPlayer(new Vector3(x, -22, z));
    const close = ([x, z]: number[]) => (p: Player) => Math.hypot(p.position.x - x, p.position.z - z) < 0.6;
    const heard = [...run(p, foot, 3, close(foot)), ...run(p, head, 12, close(head)), ...run(p, deck, 2, close(deck))];
    expect(p.position.y).toBeCloseTo(-4.8, 1);
    heard.push(...run(p, head, 3, close(head)), ...run(p, foot, 12, close(foot)));
    expect(p.position.y).toBeCloseTo(-22, 0);
    expect(heard).not.toContain("vault");
    expect(heard).not.toContain("respawn");
  }
});

test("Pim swings from underneath the gangway", () => {
  const p = createPlayer(new Vector3(-54, sandAt(-54, -462) + 0.1, -462));
  const yaw = Math.PI / 2 + 0.6;
  let highest = 0;
  for (let i = 0; i < 6 * 120; i++) {
    step(p, { move: { x: 0, y: 1 }, yaw, pitch: 0.5, jump: false, hook: i > 60 });
    if (p.rope?.taut) highest = Math.max(highest, p.velocity.length());
  }
  expect(highest).toBeGreaterThan(12);
});

test("Pim swings from underneath the ramp between the fruit house and the ship", () => {
  const p = createPlayer(new Vector3(-23.66, -22, -441.88));
  let hung = 0;
  for (let i = 0; i < 4 * 120; i++) {
    step(p, { move: { x: 0, y: 1 }, yaw: -1.096, pitch: 0.882, jump: false, hook: i > 10 });
    if (p.rope?.taut && !p.grounded) hung++;
  }
  expect(hung).toBeGreaterThan(120);
});

test("Pim runs up the ramp from the deck of the ship to the fruit house", () => {
  const p = createPlayer(new Vector3(-14, -4.8, -470));
  expect(run(p, [-14, -420], 6, (p) => p.position.z > -429)).not.toContain("vault");
  expect(p.position.y).toBeCloseTo(1.2, 1);
});

test("Pim wades out from the ship, falls into the deep sea and comes back to firm ground", () => {
  for (const [x, z] of [[-70, -505], [-40, -500], [-10, -490], [20, -475], [60, -475]]) {
    const p = createPlayer(new Vector3(x, sandAt(x, z) + 0.1, z));
    expect(run(p, [x, -900], 20, (p) => p.events.some(({ kind }) => kind === "respawn"))).toContain("respawn");
    expect(p.position.z).toBeGreaterThan(-565);
    expect(p.position.y).toBeGreaterThan(WATER - 1.4);
  }
});

test("The jib of the crane is solid all the way to its tip", () => {
  const [heel, tip] = [new Vector3(-23.17, 0.47, -472.2), new Vector3(-12.9, 9.8, -471)];
  for (let t = 0.05; t < 1; t += 0.05) {
    const above = heel.clone().lerp(tip, t).add(new Vector3(0, 4, 0));
    expect(raycast(above, new Vector3(0, -1, 0), 10)).toBeLessThan(4);
  }
});

test("Pom catches the hoists on every side of the fruit house, and Pim swings from them", () => {
  for (const [from, hoist] of [[new Vector3(-41.54, -27.3, -434.21), new Vector3(-31.28, -0.12, -424.25)], [new Vector3(-20, -24, -398), new Vector3(-19.5, -13.42, -412.68)], [new Vector3(8, -22, -430), new Vector3(-4.82, -0.12, -417.7)]]) {
    const p = createPlayer(from.clone());
    const way = hoist.clone().sub(from);
    let hung = 0;
    for (let i = 0; i < 3 * 120; i++) {
      step(p, { move: { x: 0, y: 1 }, yaw: Math.atan2(-way.x, -way.z), pitch: Math.atan2(way.y, Math.hypot(way.x, way.z)), jump: false, hook: i > 10 });
      if (p.rope) expect(p.rope.point.distanceTo(hoist)).toBeLessThan(0.3);
      if (p.rope?.taut && !p.grounded) hung++;
    }
    expect(hung).toBeGreaterThan(60);
  }
});

/** The sea wall below the city, seen from the sand. */
const WALL = { x: -69.91, face: -425.06, top: -21.97 };
/** Runs at the sea wall from so far out and jumps so close to it. During the pull-up `then` may take over, and after it Pim lets the keys go. Returns every step from the grip on. */
function climbWall(out: number, near: number, then: (p: Player) => Partial<Input> = () => ({})) {
  const p = createPlayer(new Vector3(WALL.x, sandAt(WALL.x, WALL.face - out) + 0.05, WALL.face - out));
  const steps: { velocity: Vector3; vault: boolean; position: Vector3 }[] = [];
  const heard: string[] = [];
  for (let i = 0; i < 3 * 120 && !(steps.length && !p.vault && p.grounded); i++) {
    const close = WALL.face - p.position.z < near;
    const done = steps.length > 0 && !p.vault;
    step(p, { move: { x: 0, y: done ? 0 : 1 }, yaw: Math.PI, pitch: 0, jump: close && !p.vault && !done, hook: false, ...(p.vault ? then(p) : {}) });
    heard.push(...p.events.map(({ kind }) => kind));
    if (p.vault || steps.length) steps.push({ velocity: p.velocity.clone(), vault: !!p.vault, position: p.position.clone() });
  }
  return { p, steps, heard };
}

test("Pim jumps from the sand and pulls up onto the sea wall, running or from standing", () => {
  for (const [out, near] of [[14, 5], [14, 3], [14, 1.5], [0.9, 2]]) {
    const { p, heard } = climbWall(out, near);
    expect(heard).toContain("vault");
    expect(p.position.y).toBeCloseTo(WALL.top, 1);
    expect(p.position.z).toBeGreaterThan(WALL.face);
  }
});

test("a pull-up never stops at the edge, and gives the run back", () => {
  const { p, steps } = climbWall(14, 3);
  expect(Math.min(...steps.map(({ velocity }) => velocity.length()))).toBeGreaterThan(2);
  expect(p.velocity.z).toBeGreaterThan(8);
});

test("pulling back or jumping takes Pim off the wall in that very step", () => {
  for (const share of [0.2, 0.5, 0.7]) {
    for (const input of [{ move: { x: 0, y: -1 } }, { jump: true }]) {
      let calls = 0;
      const { p, heard, steps } = climbWall(14, 3, (p) => {
        if (p.vault!.time <= p.vault!.length * share) return {};
        calls++;
        return input;
      });
      expect(calls).toBe(1);
      const away = steps[steps.findIndex(({ vault }) => !vault)];
      expect(away.velocity.z).toBeLessThan(-1);
      expect(heard.filter((kind) => kind === "jump")).toHaveLength(input.jump ? 2 : 1);
      expect(p.position.z).toBeLessThan(WALL.face);
      expect(p.position.y).toBeLessThan(WALL.top - 3);
    }
  }
});

test("a jump at the end of a pull-up carries Pim on over the wall", () => {
  const { p, heard, steps } = climbWall(14, 3, (p) => ({ jump: p.vault!.time > p.vault!.length * 0.9 }));
  expect(heard.filter((kind) => kind === "jump")).toHaveLength(2);
  expect(Math.max(...steps.map(({ position }) => position.y))).toBeGreaterThan(WALL.top + 1);
  expect(p.position.z).toBeGreaterThan(WALL.face);
});
