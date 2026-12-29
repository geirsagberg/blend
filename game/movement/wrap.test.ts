import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { STEP, createPlayer, step } from "./player";
import { type Wrapped, bend } from "./wrap";

type Beam = { from: number; to: number; y: number; z: number };
/** A steel bar over the stage with both ends free, and a beam under the first deck that is made of pieces end to end. They run along x. */
const BAR: Beam = { from: -22.2, to: -17.8, y: 50.45, z: -112 }, PIECES: Beam = { from: -47.7, to: -32.3, y: 29.9, z: -34 };
/** Hangs from above the beam at `x`, on its near side, and swings under it to the far side. */
function around(beam: Beam, x: number) {
  const at = (x: number, y: number, z: number) => new Vector3(x, beam.y + y, beam.z + z);
  const line: Wrapped = { point: at(x, 5, 1), bends: [], laid: 0, held: [], hand: at(x, -4, 1.2) };
  const swing = (to: Vector3) => {
    const from = line.hand.clone();
    for (let i = 1; i <= 90; i++) bend(line, from.clone().lerp(to, i / 90));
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

test.each([["holds on", false], ["reels in", true]])("Pim who %s keeps two meters of line free past a bend", (_, jump) => {
  let bent = 0;
  // Close under the arches below two of the decks, where the edges are near the hand.
  for (const [x, y, z] of [[-37, 0, -119], [-37, 3, -119], [61, 3, 39], [61, 0, 39]]) {
    const p = createPlayer(new Vector3(x, y, z));
    p.grounded = false;
    let laid = 0;
    while (p.time < 3) {
      step(p, { move: { x: 0, y: 1 }, yaw: 0, pitch: 0.3, jump, hook: true });
      const { rope } = p;
      // A line that has just met an edge pays out in the next step.
      if (rope?.laid && rope.laid === laid) {
        bent++;
        expect(rope.length - laid).toBeGreaterThan(1.999);
      }
      laid = rope?.laid ?? 0;
    }
  }
  expect(bent * STEP).toBeGreaterThan(3);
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
