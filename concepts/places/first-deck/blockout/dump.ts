// Writes the city as plain data: every solid box, the land of the hills and the railway. Usage: bun dump.ts <out.json>
import { Vector3 } from "three";
import { city } from "../../../../game/world/city";
import { GROUND, QUAY, STEAM, TRACK_LENGTH, TRAIN_SPEED, WATER, alongTrack, beams, branch, route } from "../../../../game/world/level";
import { height, ofPlace, xs, zs } from "../../../../game/world/land";
import { FIRST_CAR, HILL, moveSolids, solids } from "../../../../game/world/solids";

const started = performance.now();
const round = (n: number) => Math.round(n * 1000) / 1000;
const list = (v: { toArray(): unknown }) => (v.toArray() as number[]).map(round);

// The moment at which the middle car of a train passes the First Deck.
let [moment, best] = [0, Infinity];
for (let time = 0; time < (TRACK_LENGTH * 4) / TRAIN_SPEED; time += 0.1) {
  moveSolids(time);
  for (let i = FIRST_CAR + 2; i < solids.length; i += 5) {
    const { x, y, z } = solids[i].center;
    const gap = Math.hypot(x - 17.5, y - 38, z + 10);
    if (gap < best) [moment, best] = [time, gap];
  }
}
moveSolids(moment);

const kind = (i: number) => (i < route.length ? "route" : i < HILL ? "city" : i < FIRST_CAR ? "mover" : "train");
const boxes = solids.flatMap(({ center, half, turn, surface }, i) =>
  i === HILL ? [] : [{ kind: kind(i), surface, center: list(center), half: list(half), turn: [turn.x, turn.y, turn.z, turn.w].map((n) => Math.round(n * 1e5) / 1e5) }]);
const line = (length: number, at: (d: number, out: Vector3) => Vector3) =>
  Array.from({ length: Math.ceil(length / 2) + 1 }, (_, i) => list(at(Math.min(length, i * 2), new Vector3())));
// Plants and solar fans have little or no solid part, so their models are listed with a matrix each, column by column.
const SOFT = /^(tree|far-tree|solar-fan|orchards-fan|station-fan|hill-(oak-.|wood-.|pine|cypress|blossom)|weir-oak|hillside-homes-(olive|citrus)|orchards-hedge|bush)$/;
const models = Object.fromEntries([...city.spots].filter(([name]) => SOFT.test(name)).map(([name, places]) => [name, places.map(({ elements }) => elements.map(round))]));
const data = {
  units: "meters, y up, the sea at -z; turn is a quaternion x, y, z, w", moment: round(moment),
  levels: { ground: GROUND, steam: STEAM, water: WATER, quay: QUAY }, boxes, models,
  track: line(TRACK_LENGTH, alongTrack), branch: line(branch.length, branch.at),
  beams: beams.map(({ a, b, bridge }) => ({ a: list(a), b: list(b), bridge })),
  // Rows of heights along z, each with one height per x. Squares where a place makes its own ground are null.
  land: { xs: xs.map(round), zs: zs.map(round), height: height.map((row, k) => row.map((y, i) => (ofPlace(xs[i], zs[k]) ? null : round(y)))) },
};
const file = Bun.argv[2] ?? "city.json";
await Bun.write(file, JSON.stringify(data));
console.log(`${boxes.length} boxes, train at ${round(moment)} s, ${Math.round(performance.now() - started)} ms after loading, ${Math.round(Bun.file(file).size / 1024)} KB`);
