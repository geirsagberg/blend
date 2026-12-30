import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { GROUND, STAIR, STEAM, STREET, beams, orchardLine } from "../world/level";
import { props } from "../world/houses";
import { FIRST_CAR, HILL, near, solids } from "../world/solids";
import { createBot } from "./bot";
import { Head } from "./camera";
import { EYE, type Event, FEEL, type Input, type Player, STEP, createPlayer, step } from "./player";
import { overlap } from "./overlap";
import { raycast } from "./solid";

const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
const press = (input: Partial<Input>): Input => ({ ...still, ...input });
const forward = { x: 0, y: 1 };

/** The platform of the station in the lower city, with an open edge on its right and at its end. */
const platform = solids.find(({ surface, half }) => surface === "stop" && half.y > 5)!;

/** Plays until the time is up or `until` is met, and returns every event on the way. */
function play(p: Player, seconds: number, input: Input | ((p: Player) => Input), until?: (p: Player) => boolean) {
  const events: Event[] = [];
  for (let i = 0; i < seconds / STEP; i++) {
    step(p, typeof input === "function" ? input(p) : input);
    events.push(...p.events);
    if (until?.(p)) break;
  }
  return events;
}
const pace = (p: Player) => Math.hypot(p.velocity.x - p.ground.x, p.velocity.z - p.ground.z);
const airborne = (x: number, y: number, z: number, velocity = new Vector3()) => {
  const p = createPlayer();
  p.position.set(x, y, z);
  p.velocity.copy(velocity);
  p.grounded = false;
  p.sinceGround = 9;
  return p;
};

test("the whole route can be played: vault, dive through the steam, land on the train and ride home", () => {
  const p = createPlayer();
  const bot = createBot();
  const events = play(p, 23, bot);
  expect(events.some((e) => e.kind === "vault" && !e.high)).toBe(true);
  expect(events.some((e) => e.kind === "vault" && e.high)).toBe(true);
  expect(events.filter((e) => e.kind === "hook")).toHaveLength(2);
  expect(p.position.y).toBeLessThan(STEAM);
  expect(p.car).toBeGreaterThanOrEqual(FIRST_CAR);
  const roofs: string[] = [];
  const ride = play(p, 40, bot, (p) => {
    if (p.grounded && p.car < 0) roofs.push(p.surface);
    return p.grounded && p.car < 0 && p.position.y < 40.1;
  });
  expect(ride.some((e) => e.kind === "respawn")).toBe(false);
  expect(p.position.y).toBeCloseTo(40, 1);
  // From the train Pim climbs onto the roof of the rope walk, and from there into the lane.
  expect(roofs).toContain("corrugated");
});

test("the same input always gives the same run", () => {
  const run = () => {
    const p = createPlayer();
    play(p, 23, createBot());
    return p.position.toArray();
  };
  expect(run()).toEqual(run());
});

test("a sprint builds quickly and stops within a few steps", () => {
  const p = createPlayer();
  play(p, 1.2, press({ move: forward }));
  expect(pace(p)).toBeGreaterThan(FEEL.runSpeed * 0.95);
  const from = p.position.z;
  play(p, 1, still);
  expect(pace(p)).toBe(0);
  expect(from - p.position.z).toBeLessThan(3);
});

test("a vault keeps the speed of the run", () => {
  const p = createPlayer();
  play(p, 2.4, press({ move: forward }));
  const before = pace(p);
  play(p, 2, press({ move: forward, jump: true }), (p) => p.events.some((e) => e.kind === "land"));
  expect(p.position.z).toBeLessThan(2);
  expect(pace(p)).toBeGreaterThan(before * 0.95);
});

test("a wall stops Pim unless the jump key is pressed", () => {
  const p = createPlayer();
  expect(play(p, 4, press({ move: forward })).some((e) => e.kind === "vault")).toBe(false);
  expect(p.position.z).toBeGreaterThan(3.7);
});

test("Pim walks and runs straight up onto a curb, and the eyes rise smoothly", () => {
  for (const pace of [0.3, 1]) {
    const p = createPlayer(new Vector3(-15, GROUND, -38));
    const head = new Head();
    head.step(p, STEP);
    let last = head.position.y, jolt = 0;
    const events = play(p, 3, press({ move: { x: 0, y: pace } }), () => {
      head.step(p, STEP);
      jolt = Math.max(jolt, Math.abs(head.position.y - last));
      last = head.position.y;
      return p.surface === "pavement";
    });
    expect(p.surface).toBe("pavement");
    expect(p.position.y).toBeCloseTo(GROUND + 0.14, 2);
    expect(events.some(({ kind }) => kind === "vault")).toBe(false);
    expect(events.filter(({ kind }) => kind === "curb")).toHaveLength(1);
    expect(jolt).toBeLessThan(0.03);
  }
});

test("Pim stands still when they push against a door with a step in front of it", () => {
  const doors = props.filter(({ name }) => name.startsWith("entry-")).slice(0, 60);
  for (const { place } of doors) {
    const out = new Vector3(0, 0, 1).transformDirection(place);
    const p = createPlayer(new Vector3(0, 0.05, 1.3).applyMatrix4(place));
    const push = press({ move: forward, yaw: Math.atan2(out.x, out.z) });
    play(p, 1, push);
    expect(play(p, 0.5, push).filter(({ kind }) => kind === "curb").length).toBeLessThan(2);
  }
});

test("the jump key vaults a wall however late it is pressed", () => {
  for (const z of [5.4, 5, 4.6]) {
    const p = createPlayer();
    const events = play(p, 3, (p) => press({ move: forward, jump: p.position.z < z }), (p) => p.position.z < 2);
    expect(events.map((e) => e.kind).filter((kind) => kind === "vault" || kind === "jump")).toEqual(["vault"]);
  }
});

test("a jump pressed just before landing or just after an edge still counts", () => {
  const early = airborne(0, 40.35, 10, new Vector3(0, -4, 0));
  play(early, STEP, press({ jump: true }));
  expect(play(early, 0.2, still).some((e) => e.kind === "jump")).toBe(true);

  // Off the crown, down over the steps of the seating.
  const late = createPlayer(new Vector3(0, 41, -52));
  play(late, 6, press({ move: forward }), (p) => !p.grounded);
  play(late, 0.08, press({ move: forward }));
  expect(play(late, STEP * 2, press({ move: forward, jump: true })).some((e) => e.kind === "jump")).toBe(true);
});

test("the line turns a fall into forward speed and never stretches", () => {
  const p = airborne(0, 30, -109, new Vector3(0, -14, -10));
  let longest = 0;
  play(p, 1.3, press({ hook: true, move: forward }), (p) => {
    if (p.rope?.taut) longest = Math.max(longest, p.position.clone().setY(p.position.y + 1.64).distanceTo(p.rope.point) - p.rope.length);
    return false;
  });
  expect(p.rope).not.toBeNull();
  expect(-p.velocity.z).toBeGreaterThan(20);
  expect(longest).toBeLessThan(0.05);
});

test("holding C lets out line at the rate that Space reels it in, and widens the swing", () => {
  const swing = (keys: Partial<Input>) => {
    const p = airborne(0, 30, -109, new Vector3(0, -14, -10));
    play(p, 0.8, press({ hook: true, move: forward }));
    const from = p.rope!.length;
    play(p, 1.5, press({ hook: true, move: forward, ...keys }));
    return { longer: p.rope!.length - from, far: -109 - p.position.z };
  };
  const [plain, out, both] = [swing({}), swing({ crouch: true }), swing({ crouch: true, jump: true })];
  expect(out.longer).toBeCloseTo(FEEL.reelIn * 1.5, 1);
  expect(out.far).toBeGreaterThan(plain.far + 5);
  // Both at once do nothing.
  expect(both).toEqual(plain);
  // Nor does C on the orchard line, from the catch on.
  const [without, along] = [false, true].map((crouch) => {
    const at = orchardLine.ride.at(30, new Vector3());
    const p = airborne(at.x, at.y - 9, at.z);
    play(p, 2, (p) => press({ hook: true, crouch: crouch && !!p.rope }));
    expect(p.rope!.run).not.toBeNull();
    return p.position;
  });
  expect(along).toEqual(without);
});

test("Pim never moves outward faster than the line pays out while they hold C, and swings on faster instead", () => {
  const p = airborne(0, 30, -109, new Vector3(0, -14, -10));
  play(p, 0.8, press({ hook: true, move: forward }));
  expect(p.rope!.taut).toBe(true);
  const out = () => p.position.clone().setY(p.position.y + EYE).sub(p.rope!.point).normalize();
  // Straight out at 20 m/s, and 5 m/s along the swing.
  const { y, z } = out();
  p.velocity.copy(out()).multiplyScalar(20).add(new Vector3(0, z, -y).setLength(5));
  play(p, STEP, press({ hook: true, crouch: true }));
  let fastest = p.velocity.dot(out());
  const along = Math.sqrt(p.velocity.lengthSq() - fastest ** 2);
  play(p, 0.5, press({ hook: true, crouch: true }), () => {
    fastest = Math.max(fastest, p.velocity.dot(out()));
    return false;
  });
  expect(fastest).toBeLessThan(FEEL.reelIn + 0.01);
  expect(along).toBeGreaterThan(7);
});

test("a fast throw at a beam ahead goes taut without a jerk, on a line that stays straight", () => {
  const p = airborne(24.8, -2.5, -221, new Vector3(-1, 5.5, -18));
  let [before, lost, taut, bends] = [p.velocity.length(), 0, 0, 0];
  play(p, 2, press({ hook: true, move: forward }), (p) => {
    if (p.events.some(({ kind }) => kind === "taut")) lost = Math.max(lost, before - p.velocity.length());
    if (p.rope?.taut) taut++;
    bends = Math.max(bends, p.rope?.bends.length ?? 0);
    before = p.velocity.length();
    return false;
  });
  expect(taut).toBeGreaterThan(60);
  expect(lost).toBeLessThan(1);
  // Nothing is in the way.
  expect(bends).toBe(0);
});

test("a line carries Pim up beside a round chimney without catching on its crown", () => {
  const p = airborne(87.7, -3, -194.8);
  play(p, 1.5, press({ hook: true, move: forward, yaw: (19 * Math.PI) / 24, pitch: 1.1 }));
  expect(p.rope).not.toBeNull();
  expect(p.position.y).toBeGreaterThan(-3);
});

test("holding the hook early waits for the beam that gives a real arc", () => {
  for (const early of [0, 0.4, 0.8]) {
    const p = airborne(10, 18 + early * 3, -200 + early * 24, new Vector3(0, -14 + early * 18, -24));
    play(p, 1.5, press({ hook: true, move: forward }), (p) => !!p.rope);
    expect(p.rope!.point.z).toBeLessThan(p.position.z - 20);
  }
});

test("pulling back lets go of a ledge halfway through a climb", () => {
  const p = createPlayer();
  play(p, 8, createBot(), (p) => !!p.vault && !p.vault.over && p.vault.time > 0.1);
  play(p, 0.1, press({ move: { x: 0, y: -1 } }));
  expect(p.vault).toBeNull();
  expect(p.position.y).toBeLessThan(40.5);
});

/** Pim jumps at a wall in front of them and climbs it, with the strafe key held all the way up. */
function shuffleUp(start: [number, number, number], yaw: number, strafe: number) {
  const p = airborne(...start, new Vector3(-Math.sin(yaw) * 3, 3, -Math.cos(yaw) * 3));
  const [path, input] = [[] as Vector3[], press({ move: { x: strafe, y: 0.3 }, yaw })];
  play(p, STEP, press({ move: forward, yaw }));
  expect(p.vault!.rise).toBeGreaterThan(FEEL.vaultHeight);
  play(p, 2, input, () => {
    path.push(p.position.clone());
    return !p.vault;
  });
  return { p, path };
}

test("Pim gets up a ledge near the height where a vault becomes a climb without a jump in their position", () => {
  const { center, half } = platform;
  for (const height of [1.3, 1.36, 1.38, 1.39, 1.399, 1.41, 1.45, 1.6]) {
    const p = airborne(center.x + half.x + 1.6, center.y + half.y - height, center.z, new Vector3(-10, 0, 0));
    const last = p.position.clone();
    let [vaulted, furthest] = [false, 0];
    play(p, 0.8, press({ move: forward, yaw: Math.PI / 2 }), () => {
      vaulted ||= !!p.vault;
      furthest = Math.max(furthest, p.position.distanceTo(last));
      last.copy(p.position);
      return vaulted && !p.vault;
    });
    expect([height, vaulted]).toEqual([height, true]);
    expect(furthest).toBeLessThan(0.3);
  }
});

test("a shuffle along a ledge stops at the wall beside it", () => {
  // The balconies of the stepped house: the wall of the next one stands at the end of each.
  const wall = 156 + raycast(new Vector3(156, 9.4, -57.4), new Vector3(1, 0, 0), 5);
  expect(wall).toBeLessThan(160);
  const { path } = shuffleUp([wall - 0.6, 5.99, -58.05], Math.PI, -1);
  const furthest = Math.max(...path.map(({ x }) => x));
  expect(furthest).toBeLessThan(wall - 0.3);
  expect(furthest).toBeGreaterThan(wall - 0.4);
});

test("a shuffle along a ledge stops at its end, and Pim stands on it afterwards", () => {
  const { center, half } = platform;
  const from = (z: number) => shuffleUp([center.x + half.x + 0.45, center.y + half.y - 2.4, z], Math.PI / 2, 1);
  const { p, path } = from(center.z - half.z + 0.6);
  expect(Math.min(...path.map(({ z }) => z))).toBeGreaterThan(center.z - half.z);
  play(p, 0.8, still);
  expect(p.grounded).toBe(true);
  expect(p.position.y).toBeCloseTo(center.y + half.y, 1);
  // With room beside them they get along well.
  const roomy = center.z - half.z + 3.5;
  expect(roomy - from(roomy).p.position.z).toBeGreaterThan(1);
});

test("a shuffle into a solid leaves out the move sideways, or Pim lets go", () => {
  const spots: [[number, number, number], number, number][] = [[[113.65, -20.3, -258.9], -1.571, -1], [[354.7, 8.42, -642.7], -0.984, 1]];
  for (const [start, yaw, strafe] of spots) {
    const { path } = shuffleUp(start, yaw, strafe);
    const inside = path.filter((spot) => near(spot.x, spot.z, spot.x, spot.z, 0.34).some((index) => {
      const { center, half } = solids[index];
      if (index > HILL || center.y + half.y < start[1] + 2.6) return false;
      return [0.34, 0.92, 1.5].some((height) => overlap(solids[index], spot.clone().setY(spot.y + height), 0.34, new Vector3()) >= 0.34);
    }));
    expect(inside).toEqual([]);
  }
});

test("Pim who steps up a ledge beside a wall is still stopped by the stairs behind it", () => {
  // A low ledge up at the hillside homes, with a wall along its right side and the side of a stair 30 cm behind it.
  const p = createPlayer(new Vector3(167.34, 11.76, -60.47));
  const events = play(p, 0.25, press({ move: forward, yaw: -0.6 }));
  expect(events.some((e) => e.kind === "curb")).toBe(true);
  expect(p.position.y).toBeCloseTo(12.1);
  expect(p.position.z).toBeCloseTo(-61.01);
});

test("a climb beside a railing slides along it, or stays on this side of it, whatever the angle", () => {
  // The edge of the roof over the stairs in the orchards, where a railing begins.
  const rail = solids.find(({ surface, center }) => surface === "steel" && center.distanceTo(new Vector3(-51.5, 44.15, 25.8)) < 0.1)!;
  const [edge, top] = [-53.7, rail.center.y - rail.half.y];
  for (const beside of [0.44, 0.7, 1]) {
    for (const slant of [0, 0.3, 0.5, 0.7, 1]) {
      const heading = new Vector3(1, 0, slant).normalize();
      const p = airborne(edge - 0.45, top - 2.4, rail.center.z - beside, heading.clone().multiplyScalar(3).setY(3));
      const input = press({ move: forward, yaw: Math.atan2(-heading.x, -heading.z) });
      step(p, input);
      // Straight at the end of the railing from close by, there is no room to land.
      if (!p.vault && slant > beside) continue;
      expect(p.vault!.rise).toBeGreaterThan(FEEL.vaultHeight);
      play(p, 2, input, (p) => {
        // Hanging, Pim may be 5 cm closer than they stand.
        for (const height of [0.34, 0.92, 1.5]) expect(overlap(rail, p.position.clone().setY(p.position.y + height), 0.28, new Vector3())).toBe(0);
        expect(p.position.z).toBeLessThan(rail.center.z);
        return !p.vault;
      });
      expect(p.position.y).toBeCloseTo(top, 1);
      expect(p.grounded).toBe(true);
    }
  }
});

test("where a railing leaves no room at the edge, a climb goes over the railing", () => {
  // The side of the crown on the First Deck.
  const { center, half } = solids.find(({ surface, center, half }) => surface === "deck_flags" && half.x === 13 && center.y + half.y === 41)!;
  const [edge, top] = [center.x - half.x, center.y + half.y];
  const rail = solids.find((box) => box.center.distanceTo(new Vector3(edge + 0.15, top + 0.55, -52.5)) < 0.1)!;
  const p = airborne(edge - 0.45, top - 2.4, center.z, new Vector3(3, 3, 0));
  const input = press({ move: forward, yaw: -Math.PI / 2 });
  play(p, 1.5, input, (p) => {
    if (Math.abs(p.position.x - rail.center.x) < 0.15) expect(p.position.y).toBeGreaterThan(rail.center.y + rail.half.y - 0.15);
    return p.grounded && p.position.x > rail.center.x + 0.4;
  });
  expect(p.position.x).toBeGreaterThan(rail.center.x + 0.4);
  expect(p.position.y).toBeCloseTo(top, 1);
});

test("Pim only stands at the end of a climb if something is under them", () => {
  const { center, half } = platform;
  const p = airborne(center.x + half.x + 0.45, center.y + half.y - 2.4, center.z - half.z + 3.5, new Vector3(-3, 3, 0));
  play(p, STEP, press({ move: forward, yaw: Math.PI / 2 }));
  p.vault!.from.y += 3;
  play(p, 2, press({ move: forward, yaw: Math.PI / 2 }), (p) => !p.vault);
  expect(p.grounded).toBe(false);
});

test("the hands take the edge once in a climb, and never when it is called off before that", () => {
  const climb = (until: number) => {
    const { center, half } = platform;
    const p = airborne(center.x + half.x + 0.45, center.y + half.y - 2.4, center.z - half.z + 3.5, new Vector3(-3, 3, 0));
    const taken: boolean[] = [];
    const events = play(p, 1, (p) => press({ move: { x: 0, y: p.vault && p.vault.time > p.vault.grip * until ? -1 : 1 }, yaw: Math.PI / 2 }), (p) => {
      if (p.events.some(({ kind }) => kind === "grip")) taken.push(p.vault!.time >= p.vault!.grip && p.vault!.time < p.vault!.grip + STEP);
      return !p.vault;
    });
    expect(events.some(({ kind }) => kind === "vault")).toBe(true);
    return taken;
  };
  expect(climb(9)).toEqual([true]);
  for (const share of [0.1, 0.5, 0.9]) expect(climb(share)).toEqual([]);
});

test.each([
  ["the lead roofs over the First Deck", [-26.45, 43.539, 53.1], [0.8, 0.6]],
  ["a zinc roof by Market Street", [14.64, -10.85, -181.25], [-0.8, 0.6]],
  ["a slate roof by the station", [98.9, -10.8, -406.45], [0.6, 0.8]],
] as const)("Pim gets up beside %s, where an eave leaves no room to hang low", (_, at, [x, z]) => {
  const p = airborne(at[0], at[1], at[2], new Vector3(3 * x, 3, 3 * z));
  const input = press({ move: forward, yaw: Math.atan2(-x, -z) });
  step(p, input);
  expect(p.vault!.tight).toBe(true);
  const ledge = p.vault!.from.y + p.vault!.rise;
  play(p, 2, input, (p) => !p.vault);
  expect(p.grounded).toBe(true);
  expect(p.position.y).toBeCloseTo(ledge, 1);
});

test("a climb takes under a second and leaves Pim running", () => {
  const { center, half } = platform;
  for (const [below, seconds] of [[1.6, 0.583], [2.4, 0.825]]) {
    const p = airborne(center.x + half.x + 0.45, center.y + half.y - below, center.z - half.z + 3.5, new Vector3(-3, 3, 0));
    const input = press({ move: forward, yaw: Math.PI / 2 });
    step(p, input);
    expect(p.vault!.rise).toBeGreaterThan(FEEL.vaultHeight);
    const start = p.time;
    play(p, 2, input, (p) => !p.vault);
    expect(p.time - start).toBeCloseTo(seconds, 2);
    expect(pace(p)).toBeCloseTo(4.2, 1);
  }
});

test("the eyes sink a little when the hands take a ledge, and not at the rungs of a ladder", () => {
  /** How far the eyes are off after a grip, with Pim held still. */
  const dip = (climbing: boolean) => {
    const [p, head] = [createPlayer(), new Head()];
    p.vault = climbing ? { rise: 2, time: 0, grip: 0.3, length: 0.8, over: false } as Player["vault"] : null;
    head.step(p, STEP);
    const before = head.position.y;
    p.events = [{ kind: "grip" }];
    head.step(p, STEP);
    p.events = [];
    for (let i = 0; i < 6; i++) head.step(p, STEP);
    return before - head.position.y;
  };
  expect(dip(true)).toBeWithin(0.02, 0.08);
  expect(dip(false)).toBeCloseTo(0, 3);
});

test("letting go on the way up throws Pim onward without losing speed", () => {
  const p = airborne(0, 30, -109, new Vector3(0, -14, -10));
  play(p, 3, press({ hook: true, move: forward }), (p) => p.velocity.y > 8);
  const before = p.velocity.length();
  play(p, STEP, press({ move: forward }));
  expect(p.velocity.length()).toBeGreaterThan(before);
});

test("steering in the air never costs speed", () => {
  const p = airborne(0, 60, -150, new Vector3(0, 0, -24));
  play(p, 0.6, press({ move: { x: 1, y: 0.4 } }));
  expect(Math.hypot(p.velocity.x, p.velocity.z)).toBeCloseTo(24, 1);
  expect(p.velocity.x).toBeGreaterThan(5);
});

test("Pim stands still on a moving train, through its curves and climbs", () => {
  const p = createPlayer();
  p.position.copy(solids[FIRST_CAR + 1].center).add(new Vector3(0, solids[FIRST_CAR].half.y + 0.02, 0));
  p.grounded = false;
  // Pim starts at rest, so the roof slides past until their feet catch it.
  play(p, 2, still);
  const { car } = p;
  expect(car).toBeGreaterThanOrEqual(FIRST_CAR);
  const local = () => p.position.clone().sub(solids[car].center).applyQuaternion(solids[car].turn.clone().invert());
  const from = local();
  play(p, 45, still);
  expect(p.car).toBe(car);
  expect(local().distanceTo(from)).toBeLessThan(0.3);
});

test("a fall out of the city returns Pim to firm footing", () => {
  const p = airborne(30, 30, 60);
  const events = play(p, 5, still, (p) => p.events.some((e) => e.kind === "respawn"));
  expect(events.at(-1)?.kind).toBe("respawn");
  play(p, 0.5, still);
  expect(p.grounded).toBe(true);
});

test("Pim can run up the stair to the platform and back down without leaving the ground", () => {
  const { x, top, head, foot } = STAIR;
  const p = airborne(x, STREET + 0.1, foot + 4);
  play(p, 0.3, still);
  const events = play(p, 8, press({ move: forward }), (p) => p.position.z < head - 1);
  expect(p.position.y).toBeCloseTo(top, 1);
  events.push(...play(p, 8, press({ move: forward, yaw: Math.PI }), (p) => p.position.z > foot + 1));
  expect(p.position.y).toBeCloseTo(STREET, 1);
  expect(events.filter((e) => e.kind !== "step")).toEqual([]);
});

test("Pim can swing from the underside of the railway", () => {
  const p = airborne(19, STREET + 0.1, -200);
  play(p, 3, press({ move: forward, hook: true }), (p) => !!p.rope && p.position.z < p.rope.point.z - 2);
  expect(Math.abs(p.rope!.point.x - 19)).toBeLessThan(1.5);
  expect(p.rope!.point.y).toBeLessThan(-11);
  expect(p.position.y).toBeGreaterThan(STREET);
});

test("Pom catches the curved truss by the baths, both from a fall beside it and from a jump on the street below, and Pim swings", () => {
  const fall = airborne(92.6, -6.5, -331.3, new Vector3(9.6, -0.4, 4.3));
  const jump = airborne(99.68, STREET + 0.1, -324.84, new Vector3(0, FEEL.jump, 0));
  for (const [p, input] of [[fall, { yaw: -8.62, pitch: 1.01 }], [jump, { yaw: -8.971, pitch: 1.428 }]] as const) {
    play(p, 0.1, press({ ...input, hook: true }));
    const { x, y, z } = p.rope!.point;
    expect([x > 91 && x < 113, y > 9 && y < 11, z > -334 && z < -314]).toEqual([true, true, true]);
    let fastest = 0;
    play(p, 1.5, press({ ...input, move: forward, hook: true }), () => ((fastest = Math.max(fastest, pace(p))), false));
    expect(p.rope).not.toBeNull();
    expect(p.grounded).toBe(false);
    expect(fastest).toBeGreaterThan(FEEL.runSpeed);
  }
});

test("Pom runs along the orchard line both ways, faster than any swing, and lets go over firm ground", () => {
  const { ride } = orchardLine;
  for (const [along, yaw] of [[30, 0], [ride.length - 30, Math.PI]]) {
    const at = ride.at(along, new Vector3());
    const p = airborne(at.x, at.y - 9, at.z);
    let fastest = 0;
    let farthest = 0;
    const events = play(p, 14, press({ move: forward, yaw, hook: true }), (p) => {
      fastest = Math.max(fastest, p.velocity.length());
      if (p.rope?.taut && p.rope.age > 1) farthest = Math.max(farthest, p.rope.length);
      return p.grounded;
    });
    expect(events.filter((e) => e.kind === "hook")).toHaveLength(1);
    expect(fastest).toBeGreaterThan(55);
    expect(farthest).toBeLessThan(4);
    expect(ride.at(yaw ? 0 : ride.length, at).distanceTo(p.position)).toBeLessThan(18);
    expect(events.some((e) => e.kind === "respawn")).toBe(false);
  }
});

test("the orchard line runs faster while forward is held, wherever Pim looks, and slows when back is held", () => {
  const { ride } = orchardLine;
  const at = ride.at(30, new Vector3());
  const p = airborne(at.x, at.y - 9, at.z);
  const speedAfter = (seconds: number, y: number, yaw = 0) => {
    play(p, seconds, press({ move: { x: 0, y }, yaw, hook: true }));
    return p.rope!.run!.speed;
  };
  const pace = speedAfter(3, 0);
  expect(speedAfter(1, 1, Math.PI / 2)).toBeGreaterThan(pace * 1.5);
  expect(speedAfter(2.2, 0)).toBeCloseTo(pace, 1);
  expect(speedAfter(1, -1)).toBeLessThan(pace / 2);
});

test("Pim can stand on a footbridge between the houses", () => {
  const { a, b } = beams.find((beam) => beam.bridge)!;
  const p = airborne((a.x + b.x) / 2, a.y + 5, (a.z + b.z) / 2);
  play(p, 2, still);
  expect(p.grounded).toBe(true);
  expect(p.position.y).toBeCloseTo(a.y + 2.05, 1);
});

/** The crate in the lane of the First Deck whose middle is at `x` and `z`. */
const crate = (x: number, z: number) => solids.find(({ surface, center }) => surface === "stall_wood" && Math.hypot(center.x - x, center.z - z) < 0.1 && center.y < 41)!;

test("Pim vaults onto a crate they stand against when a taller stack is right behind it", () => {
  const { center, half } = crate(5.8, 13.7);
  const p = createPlayer(new Vector3(center.x, 40, center.z + half.z + 0.38));
  play(p, 0.5, still);
  const events = play(p, 2, press({ move: forward, jump: true }), (p) => p.grounded && p.position.y > 40.5);
  expect(events.map(({ kind }) => kind).filter((kind) => kind === "vault" || kind === "jump")).toEqual(["vault"]);
  expect(p.position.y).toBeCloseTo(center.y + half.y, 1);
});

test("Pim vaults onto a crate that stands against a wall, and stays in front of the wall", () => {
  const { center, half } = crate(-3.4, 0.4);
  const p = createPlayer(new Vector3(0, 40, center.z + 0.1));
  let farthest = p.position.x;
  const events = play(p, 2, (p) => press({ move: forward, yaw: Math.PI / 2, jump: p.position.x < -1.9 }), (p) => {
    farthest = Math.min(farthest, p.position.x);
    return p.grounded && p.position.y > 40.5;
  });
  expect(events.map(({ kind }) => kind).filter((kind) => kind === "vault" || kind === "jump")).toEqual(["vault"]);
  expect(p.position.y).toBeCloseTo(center.y + half.y, 1);
  expect(farthest).toBeGreaterThan(-4.4);
});

test("Pim does not go through the wall of a shop over its awning", () => {
  for (const y of [41.1, 41.4, 41.7]) for (const z of [32, 28.6, 25.2]) {
    const p = airborne(-2.4, y, z, new Vector3(-7, 1, 0));
    play(p, 1.5, press({ move: forward, yaw: Math.PI / 2, jump: true }), (p) => {
      // The rooms of the shops lie between their back walls and their fronts, under roofs at 43.7 and higher.
      expect(p.position.y < 43 && p.position.x < -4.42 && p.position.x > -11).toBe(false);
      return false;
    });
  }
});

test("Pim does not vault again and again up the same steep hillside", () => {
  const p = createPlayer(new Vector3(212, 12.7, -508));
  const events = play(p, 2.5, press({ move: forward, yaw: Math.atan2(-0.526, -0.065) }));
  expect(events.filter((e) => e.kind === "vault").length).toBeLessThan(2);
});
