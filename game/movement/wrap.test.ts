import { expect, test } from "bun:test";
import { Line3, Vector3 } from "three";
import { EYE, STEP, createPlayer, step } from "./player";
import { type Wrapped, bend, leadsTo } from "./wrap";

type Beam = { from: number; to: number; y: number; z: number };
/** A steel bar over the stage with both ends free, and a beam under the first deck that is made of pieces end to end. They run along x. */
const BAR: Beam = { from: -22.2, to: -17.8, y: 50.45, z: -112 }, PIECES: Beam = { from: -47.7, to: -32.3, y: 29.9, z: -34 };
/** Hangs from above the beam at `x`, on its near side, and swings under it to the far side. */
function around(beam: Beam, x: number) {
  const at = (x: number, y: number, z: number) => new Vector3(x, beam.y + y, beam.z + z);
  const line: Wrapped = { point: at(x, 5, 1), bends: [], laid: 0, held: [], hand: at(x, -4, 1.2) };
  const swing = (to: Vector3, each = () => {}) => {
    const from = line.hand.clone();
    for (let i = 1; i <= 90; i++) {
      bend(line, from.clone().lerp(to, i / 90));
      each();
    }
  };
  swing(at(x, -1, -6));
  expect(line.bends.length).toBeGreaterThan(0);
  return { line, swing, at };
}

test("a line bent around a beam comes free when Pim swings past either end of it", () => {
  for (const [end, out] of [[BAR.from, -1], [BAR.to, 1]]) {
    const { line, swing, at } = around(BAR, end - out);
    swing(at(end + out * 5, -1, -6));
    expect(line.bends).toEqual([]);
    expect(line.laid).toBe(0);
  }
});

test("a bend slides along its edge to where the line is shortest", () => {
  const { line, swing, at } = around(PIECES, PIECES.to - 3);
  swing(at(PIECES.to - 6, -1, -6));
  const way = (off = 0) => [line.point, ...line.bends.map(({ point, edge }) => point.clone().addScaledVector(edge, off)), line.hand].reduce((sum, spot, i, all) => sum + (i ? spot.distanceTo(all[i - 1]) : 0), 0);
  expect(line.bends[0].point.x).toBeLessThan(PIECES.to - 3.1);
  for (const off of [-0.05, 0.05]) expect(way(off)).toBeGreaterThan(way());
});

/** How far the spot that the line hangs from is from where the line was a step before. */
function jumps(line: Wrapped, swing: (each: () => void) => void) {
  const spots = () => [line.point.clone(), ...line.bends.map(({ point }) => point.clone()), line.hand.clone()];
  let last = spots(), most = 0;
  swing(() => {
    const now = spots();
    most = Math.max(most, Math.min(...last.slice(1).map((end, i) => new Line3(last[i], end).closestPointToPoint(now.at(-2)!, true, new Vector3()).distanceTo(now.at(-2)!))));
    last = now;
  });
  return most;
}

test("a line glides off the end of a beam and over the joints between its pieces, without a jump", () => {
  for (const [end, out] of [[BAR.from, -1], [BAR.to, 1]]) {
    const { line, swing, at } = around(BAR, end - out);
    expect(jumps(line, (each) => swing(at(end + out * 5, -1, -6), each))).toBeLessThan(0.16);
  }
  const { line, swing, at } = around(PIECES, PIECES.to - 1);
  for (let x = PIECES.to - 2; x > PIECES.from + 1; x--) expect(jumps(line, (each) => swing(at(x, -1, -6), each))).toBeLessThan(0.16);
});

test("a line stays around a beam while Pim swings along it, also past the joints between its pieces", () => {
  const { line, swing, at } = around(PIECES, PIECES.to - 1);
  for (let x = PIECES.to - 2; x > PIECES.from + 1; x--) {
    swing(at(x, -1, -6));
    expect(line.bends.length).toBeGreaterThan(0);
  }
});

test("a line stays around a beam when Pim swings up so high that the straight line would pass over it", () => {
  const { line, swing, at } = around(BAR, BAR.to - 1);
  swing(at(BAR.to - 1, 6, -8));
  expect(line.bends.length).toBeGreaterThan(0);
});

test.each([["holds on turns in an even curve past a bend, with", false], ["reels in past a bend keeps", true]])("Pim who %s at least two meters of line free", (_, jump) => {
  let bent = 0;
  const before = new Vector3();
  // Close under the arches below two of the decks, where the edges are near the hand.
  for (const [x, y, z] of [[-37, 0, -119], [-37, 3, -119], [61, 3, 39], [61, 0, 39]]) {
    const p = createPlayer(new Vector3(x, y, z));
    p.grounded = false;
    while (p.time < 3) {
      before.copy(p.velocity);
      step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump, hook: true });
      const { rope } = p;
      // The line keeps Pim's speed, so a loss of it means that they hit something.
      if (!jump && rope?.bends.length && p.velocity.length() > before.length() - 0.2) expect(p.velocity.distanceTo(before)).toBeLessThan((p.velocity.lengthSq() * STEP) / 2 + 0.5);
      if (rope?.bends.length) {
        bent++;
        expect(rope.length - rope.laid).toBeGreaterThan(1.999);
      }
    }
  }
  expect(bent * STEP).toBeGreaterThan(2);
});

test("Pim who falls down the well and throws at the middle ring swings around the lowest one without losing their speed", () => {
  // From side to side, so that the line also lies on the joint between two pieces of the ring.
  for (const x of [-1, -0.5, -0.125, 0, 0.125, 0.5, 1]) {
    const p = createPlayer(new Vector3(x, 17, -12));
    p.grounded = false;
    p.velocity.set(0, -39, 0);
    let bent = 0, slowest = Infinity, back = 0;
    while (p.time < 0.8) {
      step(p, { move: { x: 0, y: 0 }, yaw: 0, pitch: 0.6, jump: false, hook: true });
      if (!p.rope?.bends.length) {
        expect(bent, `${x} stays around the ring`).toBe(0);
        continue;
      }
      bent++;
      slowest = Math.min(slowest, p.velocity.length());
      back = Math.max(back, p.velocity.z);
    }
    expect(bent * STEP).toBeGreaterThan(0.4);
    // Climbing alone takes some speed.
    expect(slowest, `${x}`).toBeGreaterThan(24);
    expect(back, `${x} comes back in`).toBeGreaterThan(20);
  }
});

/** Pim under the arches of a deck, on a line that is bent around one of them. */
function bentSwing(until: number) {
  const p = createPlayer(new Vector3(-37, 0, -119));
  p.grounded = false;
  const go = (jump: boolean) => step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump, hook: true });
  while (p.time < until) go(false);
  expect(p.rope!.bends.length).toBeGreaterThan(0);
  return { p, go, hand: () => p.position.clone().setY(p.position.y + EYE) };
}

test("Pim who reels in while they swing out fast past a bend gets no line back", () => {
  for (const until of [0.4, 0.6, 0.8, 1]) {
    const { p, go, hand } = bentSwing(until);
    p.velocity.copy(hand()).sub(leadsTo(p.rope!)).setLength(25);
    go(false);
    expect(p.rope!.turning).toBe(true);
    for (let i = 0; i < 0.2 / STEP; i++) {
      const { length } = p.rope!;
      go(true);
      // A new bend close to the hand still leaves two meters free.
      expect(p.rope!.length).toBeLessThanOrEqual(Math.max(length, p.rope!.laid + 2) + 1e-9);
    }
  }
});

/** Pim thrown at a hold while they fly past below it. `side` is where they steer. */
function thrown(at: number[], yaw: number, side: number, reelsFrom: number) {
  const p = createPlayer(new Vector3(...at));
  p.grounded = false;
  p.velocity.set(-Math.sin(yaw) * 14, -4, -Math.cos(yaw) * 14);
  return { p, go: () => step(p, { move: { x: side, y: p.time < 1.67 ? 1 : 0 }, yaw, pitch: 0.4, jump: p.time > reelsFrom, hook: p.time > 0.02 }) };
}

test("Pim who reels in gets no line back for the way around new corners", () => {
  const { p, go } = thrown([61.983, 10.01, -33.296], 1.6549, 0, 1.254);
  let corners = 0;
  while (p.time < 2) {
    const { length = Infinity, bends = [] } = p.rope ?? {}, count = bends.length, reels = p.time > 1.254;
    go();
    if (!reels) continue;
    if (p.rope!.bends.length > count) corners++;
    expect(p.rope!.length).toBeLessThanOrEqual(Math.max(length, p.rope!.laid + 2) + 1e-9);
  }
  expect(corners).toBeGreaterThan(1);
});

test("Pom pays out no more line at a bend than it means to, also after the way around a new corner", () => {
  let corners = 0;
  for (const [x, y, z] of [[-37, 0, -119], [-37, 3, -119], [61, 3, 39], [61, 0, 39]]) {
    const p = createPlayer(new Vector3(x, y, z));
    p.grounded = false;
    while (p.time < 3) {
      const last = p.rope?.bends.at(-1);
      step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump: false, hook: true });
      const { rope } = p;
      if (!rope?.spare || rope.bends.at(-1) === last) continue;
      corners++;
      expect(rope.length + rope.spare).toBeLessThanOrEqual(rope.target + 1e-9);
    }
  }
  expect(corners).toBeGreaterThan(3);
});

test("a bend right at Pim’s hand leaves their speed and place sound", () => {
  const [ahead, { p, go }] = [bentSwing(0.8), bentSwing(0.8)];
  for (const swing of [ahead.p, p]) {
    swing.velocity.set(0, 0, 0);
    swing.rope!.length = swing.rope!.target = swing.rope!.laid + 12;
  }
  ahead.go(false);
  // Where the hand will be after this step.
  p.rope!.bends.at(-1)!.point.copy(ahead.hand());
  go(false);
  expect(p.position.distanceTo(ahead.p.position)).toBe(0);
  for (let i = 0; i < 10; i++) go(false);
  expect([...p.position.toArray(), ...p.velocity.toArray()].every(Number.isFinite)).toBe(true);
});

test("Pom takes in line after a bend without a jerk in Pim’s path", () => {
  let gathered = 0;
  for (const [x, y, z] of [[-37, 0, -119], [61, 0, 39]]) {
    const p = createPlayer(new Vector3(x, y, z));
    p.grounded = false;
    const [last, way, before] = [new Vector3(), new Vector3(), new Vector3()];
    let kept = 0;
    while (p.time < 3) {
      const from = p.position.clone(), { length, gather, bends } = p.rope ?? { length: 0, gather: null, bends: [] }, turning = p.rope?.turning, count = bends.length;
      before.copy(p.velocity);
      step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump: false, hook: true });
      last.copy(way);
      way.copy(p.position).sub(from).divideScalar(STEP);
      // Something that Pim hits may stop them short, and a bend that comes or goes stops Pom.
      kept = p.velocity.length() > before.length() - 0.2 && p.rope?.bends.length === count ? kept + 1 : 0;
      if (!p.rope || !bends.length || kept < 3) continue;
      if (!turning && gather !== null && p.rope.length < length) gathered++;
      expect(way.distanceTo(last)).toBeLessThan(3);
    }
  }
  expect(gathered).toBeGreaterThan(10);
});

test("Pim who reels in against a wall or a roof gathers no speed while it holds them", () => {
  for (const [x, y, z, yaw, side] of [[-96.2, -21.4, -98.1, 4.33, 1], [309.2, -20.4, -638.4, 5.26, 1], [102.6, -0.2, -266.3, 0.97, 0]]) {
    const p = createPlayer(new Vector3(x, y, z));
    p.grounded = false;
    p.velocity.set(-Math.sin(yaw) * 14, -4, -Math.cos(yaw) * 14);
    let bent = 0;
    while (p.time < 5) {
      step(p, { move: { x: side, y: p.time < 1.67 ? 1 : 0 }, yaw, pitch: 0.4, jump: p.time > 1.25, hook: p.time > 0.02 });
      if (p.rope?.bends.length) bent++;
      expect(p.velocity.length()).toBeLessThan(40);
    }
    expect(bent * STEP).toBeGreaterThan(0.5);
  }
});
