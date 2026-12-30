// The solar sails of the terraces: what of them is solid, and where Pom can hold on. It has to match `models/sail.py`.
import { Box3, Matrix4, Vector3 } from "three";
import type { Tools } from "./city";
import { type Shape, part } from "./shapes";

const PETALS = 9, SPREAD = (196 * Math.PI) / 180, HUB = 14;
/** A point on the glass: `u` from one edge to the other and `t` from the hub to the rim. */
function glass(u: number, t: number) {
  const a = Math.PI / 2 + SPREAD * (u - 0.5);
  const bow = Math.abs(Math.sin(Math.PI * u * PETALS));
  const r = (1.2 + 16.5 * t) * (1 + 0.07 * bow * t);
  return new Vector3(r * Math.cos(a), HUB + 0.86 * r * Math.sin(a), 4.6 * t ** 1.7 - 0.5 * bow * t);
}

/** Each petal bends back in the middle, so it takes two rows of panes. A pane is the smallest box around its piece of the glass, so that no gap is left between them.
 * Those at the lowest ribs lie along the rib, so that they don't reach past it to where the hook goes. */
const ACROSS = 2 * PETALS, OUT = 5, FINE = 6, THICK = 0.12;
const panes = Array.from({ length: ACROSS * OUT }, (_, i): Shape => {
  const column = Math.floor(i / OUT);
  const at = (across: number, out: number) => glass((column + across) / ACROSS, ((i % OUT) + out) / OUT);
  const along = column === 0 ? 0 : column === ACROSS - 1 ? 1 : 0.5;
  const up = at(along, 1).sub(at(along, 0)).normalize();
  const facing = at(1, 0.5).sub(at(0, 0.5)).cross(up).normalize();
  const turn = new Matrix4().makeBasis(up.clone().cross(facing), up, facing), back = turn.clone().transpose();
  const box = new Box3();
  for (let j = 0; j <= FINE; j++) for (let k = 0; k <= FINE; k++) box.expandByPoint(at(j / FINE, k / FINE).applyMatrix4(back));
  const { x, y, z } = box.getSize(new Vector3());
  const pane = part("glass", 0, 0, 0, x, y, z + THICK), own = turn.setPosition(box.getCenter(new Vector3()).applyMatrix4(turn));
  return (place) => pane(place.clone().multiply(own));
});

export const SAIL_SHAPES: Record<string, Shape[]> = {
  "solar-fan": [
    part("steel", 0, 7, -1.5, 1.2, 14, 1.2), part("concrete", 0, 0.28, -1.5, 2.28, 0.56, 2.28),
    // The drum that takes the ribs, and the plates that balance the sail.
    part("steel", 0, HUB, -0.25, 1.9, 1.9, 1), part("steel", 0, HUB, -3.75, 1.1, 1.1, 1.1),
    ...panes,
  ],
};

/** The two lowest ribs. The hook goes around them from below, where the air is open, so that the line hangs clear of the glass. */
export const RIBS = [0, 1].map((u) => [0.25, 0.4, 0.55, 0.7, 0.85, 1].map((t) => glass(u, t).add(new Vector3(0, -0.24, 0))));

/** Lets Pom hold on along the rib of a sail. */
export function holdRib({ holds, hold }: Pick<Tools, "holds" | "hold">, rib: Vector3[]) {
  const first = holds.length;
  hold(...rib);
  for (const spot of holds.slice(first)) spot.aimed = true;
}
/** Lets Pom hold on to every sail of the terraces. */
export function holdSails(tools: Tools) {
  for (const place of tools.spots.get("solar-fan") ?? []) for (const rib of RIBS) holdRib(tools, rib.map((at) => at.clone().applyMatrix4(place)));
}
