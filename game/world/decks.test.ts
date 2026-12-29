import { expect, test } from "bun:test";
import { type Matrix4, Vector3 } from "three";
import { overlap } from "../movement/overlap";
import { type Input, STEP, createPlayer, step } from "../movement/player";
import { raycast } from "../movement/solid";
import { city } from "./city";
import { DECKS, THICK } from "./decks";
import { type Box, mainBays } from "./level";
import { plantings } from "./plantings";
import { FIRST_CAR, solids } from "./solids";

const arched = DECKS.filter(({ workshops }) => workshops);
const inside = ({ center, half, turn }: Box, at: Vector3, room = 0) => {
  const { x, y, z } = at.clone().sub(center).applyQuaternion(turn.clone().invert());
  return Math.abs(x) < half.x + room && Math.abs(y) < half.y + room && Math.abs(z) < half.z + room;
};
const under = (deck: (typeof DECKS)[number], { x, y, z }: Vector3) => Math.abs(x - deck.x) < deck.wide / 2 + 0.1 && Math.abs(z - deck.z) < deck.deep / 2 + 0.1 && y < deck.top - THICK;

/** Where Pim swings from `start` with the line held, looking and moving along `yaw`. */
function swing(start: Vector3, yaw: number, speed = 0) {
  const p = createPlayer(start.clone()), ahead = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), normal = new Vector3();
  p.grounded = false;
  p.velocity.copy(ahead).multiplyScalar(speed);
  const clear = !solids.some((box) => [0.34, 0.92, 1.5].some((y) => overlap(box, start.clone().setY(start.y + y), 0.34, normal) > 0));
  const input: Input = { move: { x: 0, y: 1 }, yaw, pitch: 0.3, jump: false, hook: true };
  let caught: Vector3 | undefined, from = start, taut = false;
  for (let t = 0; t < 1.5; t += STEP) {
    step(p, input);
    if (!caught && p.rope) [caught, from] = [p.rope.point.clone(), p.position.clone()];
    taut ||= !!p.rope?.taut;
  }
  return { clear, caught, taut, travel: p.position.distanceTo(from), position: p.position, ahead: p.velocity.dot(ahead) };
}

test("Pom finds a hold under every deck on arches from both long sides and from below, and Pim swings far on it", () => {
  for (const deck of arched) {
    const swings = ([dx, y, dz]: number[]) => {
      const { clear, caught, taut, travel } = swing(new Vector3(deck.x + dx, y, deck.z + dz), Math.abs(dx) > 9 ? Math.atan2(dx, 0) : Math.PI);
      expect(clear, `${[deck.x, deck.z]} starts clear at ${[dx, y, dz]}`).toBe(true);
      return !!caught && under(deck, caught) && taut && travel > 10;
    };
    expect([[-24, 3, 3], [24, 3, 3]].map(swings), `${[deck.x, deck.z]} from the sides`).toEqual([true, true]);
    // From under the lower arches, where no brace bends the line.
    expect(swings([-3, 0, -6]), `${[deck.x, deck.z]} from below`).toBe(true);
  }
});

test("from the middle of the lower arches Pom still finds a hold under every deck, though the line can bend around an arch and end the swing sooner", () => {
  for (const deck of arched) {
    const reached = [0, 3].map((y) => {
      const { clear, caught, taut, travel } = swing(new Vector3(deck.x + 3, y, deck.z - 1), 0);
      return clear && !!caught && under(deck, caught) && taut ? travel : 0;
    });
    expect(Math.max(...reached), `${[deck.x, deck.z]}`).toBeGreaterThan(6);
  }
});

test("Pim swings through under the old deck and out to sea without losing speed on its braces", () => {
  const { x, z, deep } = DECKS.find(({ braced }) => braced)!;
  for (const dx of [-6, 0, 6]) {
    const { clear, position, ahead } = swing(new Vector3(x + dx, 12, z + 13), 0, 15);
    expect(clear).toBe(true);
    expect(position.z).toBeLessThan(z - deep / 2 - 5);
    expect(ahead).toBeGreaterThan(28);
  }
});

test("the holds under the decks lie against something solid", () => {
  const loose = city.holds.filter(({ point }) => arched.some((deck) => under(deck, point) && point.y > 0))
    .filter(({ point }) => !solids.slice(FIRST_CAR).concat(city.solid).some((box) => inside(box, point, 0.2))).map(({ point }) => point.toArray().map(Math.round).join());
  expect(loose).toEqual([]);
});

test("the trusses of the power line end in a pier of each deck they reach", () => {
  const piers = city.solid.filter(({ surface, half }) => surface === "boards" && half.y > 10);
  // An end that no other piece of truss goes on from is where the truss ends.
  const ends = city.spots.get("beam-bay")!.flatMap((place) => [-2, 2].map((x) => new Vector3(x, 0, 0).applyMatrix4(place)));
  const loose = ends.filter((end) => ends.filter((other) => other.distanceTo(end) < 0.1).length === 1);
  for (const [x, z] of [[-40, -34], [52, -26], [-40, -118]]) {
    const deck = DECKS.find((deck) => deck.x === x && deck.z === z)!;
    const here = loose.filter((end) => end.y > 15 && under(deck, end));
    expect(here.length, `trusses that reach ${[x, z]}`).toBe(1);
    // The truss rests 1.1 m above the line it is laid out along.
    expect(piers.some((pier) => inside(pier, here[0].clone().setY(here[0].y + 1.1)))).toBe(true);
  }
});

test("trains and whoever stands on their roofs pass under the decks without touching them", () => {
  const near = city.solid.filter(({ surface, center }) => surface === "boards" && DECKS.some((deck) => Math.abs(center.x - deck.x) < deck.wide / 2 && Math.abs(center.z - deck.z) < deck.deep / 2) && center.y > -4);
  const normal = new Vector3(), at = new Vector3();
  expect(near.length).toBeGreaterThan(0);
  for (const bay of mainBays) for (const along of [0, 0.5]) for (const up of [1.5, 3, 5]) {
    at.copy(bay.at).lerp(bay.next, along);
    at.y += up;
    expect(near.some((box) => overlap(box, at, 2, normal) > 0)).toBe(false);
  }
});

test("nothing stands in the open bays where the trusses come in", () => {
  // Across the bay beside the pier, at the height where Pim hangs from the truss.
  for (const [x, z, wide] of [[52, -31.7, 24], [-40, -107.7, 22]]) for (const y of [9, 12, 15, 18]) expect(raycast(new Vector3(x - wide / 2 - 2, y, z), new Vector3(1, 0, 0), wide + 4)).toBeGreaterThan(wide + 3.9);
});

test("every tree that stops Pim in the gardens under the sails can be seen", () => {
  const onDecks = (places: Matrix4[]) => places.filter(({ elements: [, , , , , , , , , , , , x, y, z] }) => DECKS.some((deck) => Math.abs(x - deck.x) < deck.wide / 2 && Math.abs(z - deck.z) < deck.deep / 2 && y === deck.top));
  const laid = onDecks(city.spots.get("tree")!);
  expect(laid.length).toBeGreaterThan(30);
  expect(laid.filter((tree) => !plantings.get("tree")!.includes(tree))).toEqual([]);
});
