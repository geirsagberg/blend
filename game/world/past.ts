// What has happened to the blank walls of the lower city: an opening that was closed, a neighbor that was torn down, a crack that was
// mended. Each wall has one such story at most, and the nearest ones tell something else.
import { Matrix4, Vector3 } from "three";
import type { Tools } from "./city";
import { dressing } from "./houses";
import { RUST, THREE, TWELVE, noise } from "./place";
import { part } from "./shapes";

export type Story = "openings" | "neighbor" | "ties" | "number" | "crack";
type Wall = {
  /** Stands at the foot of the wall, in the middle of the stretch that is free, and faces out from it. */
  frame: Matrix4;
  /** The width that is free, from where the story can begin, and how high the wall goes. */
  room: number; from: number; high: number;
  /** Bricks from another load. */
  other: string;
};
const told: { story: Story; at: Vector3 }[] = [];

/** Lets a wall tell the story that is farthest from another of its kind. */
export function remember(tools: Tools, wall: Wall, roll: () => number) {
  const at = new Vector3().setFromMatrixPosition(wall.frame);
  const apart = (story: Story) => Math.min(...told.filter((each) => each.story === story).map((each) => each.at.distanceTo(at)), 1e3 - roll());
  const fits: Story[] = ["openings", "ties", "crack", "number"];
  if (wall.room > 3.2) fits.push("neighbor");
  tell(tools, wall, fits.sort((a, b) => apart(b) - apart(a))[0], roll);
}

export function tell({ mark }: Pick<Tools, "mark">, { frame, room, from, high, other }: Wall, story: Story, roll: () => number) {
  told.push({ story, at: new Vector3().setFromMatrixPosition(frame) });
  const turn = Math.atan2(frame.elements[8], frame.elements[10]);
  /** A box on the wall that reaches `out` from it, turned by `lean` in the plane of the wall. */
  const add = (surface: string, x: number, y: number, w: number, h: number, out: number, lean = 0) =>
    dressing.push(part(surface, 0, 0, 0, w, h, out)(frame.clone().multiply(new Matrix4().makeRotationZ(lean).setPosition(x, y, out / 2))));
  /** A mark that hangs down from `y`. */
  const hang = (cell: number, x: number, y: number, w: number, h: number, out = 0.012) => {
    const { x: a, y: b, z: c } = new Vector3(x, y - h / 2, out).applyMatrix4(frame);
    mark(cell, a, b, c, w, h, turn);
  };

  if (story === "openings") {
    // Goods went in here on every floor. The doors are bricked up, but their stone is still in the wall.
    const [w, h] = [Math.min(1.5, room - 1), 2.1];
    const x = (roll() - 0.5) * (room - w - 0.8);
    for (let y = from + 0.9, k = 0; y + h + 0.6 < high && k < 3; y += 3.2, k++) {
      add(other, x, y + h / 2, w, h, 0.012);
      for (const s of [-1, 1]) add("stone_house", x + s * (w / 2 + 0.07), y + h / 2, 0.14, h, 0.05);
      add("stone_house", x, y + h + 0.13, w + 0.5, 0.26, 0.07);
      add("stone_house", x, y - 0.08, w + 0.4, 0.16, 0.15);
      // The pins of the hinges stay in the stone, and rust.
      for (const side of [-1, 1]) for (const up of [0.35, h - 0.35]) {
        if (roll() < 0.35) continue;
        add("iron", x + side * (w / 2 + 0.07), y + up, 0.09, 0.13, 0.1);
        hang(RUST, x + side * (w / 2 + 0.07), y + up, 0.24 + roll() * 0.14, 0.5 + roll() * 0.7, 0.062);
      }
    }
  } else if (story === "neighbor") {
    // A lower house stood against this one. The mortar that sealed its roof is left, with the holes for its beams and its hearth.
    const half = Math.min(room, 6.4) / 2 - 0.1, pitch = 0.55, eaves = from + 1.7;
    for (const s of [-1, 1]) {
      add("house_coping", s * half / 2, eaves + half * Math.tan(pitch) / 2, half / Math.cos(pitch) + 0.1, 0.13, 0.05, -s * pitch);
      add("house_coping", s * half, (from + eaves) / 2, 0.1, eaves - from, 0.03);
    }
    const beams = Math.max(3, Math.round(half * 1.4));
    for (let i = 0; i < beams; i++) add("iron", ((i + 0.5) / beams - 0.5) * 2 * (half - 0.2), eaves - 0.05, 0.17, 0.24, 0.006);
    const x = (roll() - 0.5) * half;
    add(other, x, from + 0.6, 1.1, 1, 0.012);
    add("stone_house", x, from + 1.19, 1.5, 0.2, 0.06);
  } else if (story === "ties") {
    // Only floors that pull away from the wall need ties. The rods pick up individual joists.
    const pull = noise(frame.elements[12], frame.elements[14]);
    const bays = room > 3.4 ? 3 : 2, level = from + 2.8;
    for (let y = level; y < Math.min(high - 1.5, level + 4); y += 3.2) for (let i = 0; i < bays; i++) {
      const joist = roll(), lean = roll(), width = roll(), length = roll();
      if (joist > pull * .78) continue;
      const x = ((i + .5) / bays - .5) * room + (lean - .5) * (room / bays - .8);
      for (const s of [-1, 1]) add("iron", x, y, 0.8, 0.1, s > 0 ? 0.045 : 0.06, s * .75 + (lean - .5) * .16);
      add("iron", x, y, 0.17, 0.17, 0.11);
      hang(RUST, x, y - 0.05, 0.5 + width * 0.3, 1.1 + length * 1.2);
    }
  } else if (story === "number") {
    const size = Math.min(2.6, room * 0.7);
    hang(told.filter((each) => each.story === story).length % 2 ? THREE : TWELVE, 0, Math.min(high - 1, from + 2.4 + size), size, size);
  } else {
    // The ground gave way and the wall cracked from course to course. The crack is stitched with new bricks.
    const way = roll() < 0.5 ? -1 : 1, courses = Math.min(34, Math.floor((high - from - 1) / 0.15));
    let x = -way * room * 0.3;
    for (let i = 0; i < courses; i++) {
      const step = roll() < 0.62 ? way : roll() < 0.4 ? -way : 0, w = 0.22 * Math.ceil(roll() * 3);
      if (Math.abs(x + step * 0.11) < room / 2 - 0.4) x += step * 0.11;
      if (roll() < 0.88) add(other, x + (roll() < 0.5 ? 0.11 : 0), from + 0.3 + i * 0.15, w, 0.148, 0.012);
    }
  }
}
