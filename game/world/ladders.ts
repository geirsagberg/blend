// The ladders Pim can climb. The layout adds one for every ladder model it places.
import { Matrix4, Vector3 } from "three";

export type Ladder = {
  /** The middle of the lowest rung. */
  foot: Vector3;
  /** Which way is away from the wall, level. */
  out: Vector3;
  /** How far the rungs move towards the wall for every meter up. */
  lean: number;
  spacing: number;
  rungCount: number;
  /** Where Pim's feet come to stand at the top. */
  land: Vector3;
  /** The height the feet have to clear on the way there. */
  crest: number;
};

export const ladders: Ladder[] = [];

export function rungAt(ladder: Ladder, index: number, out: Vector3) {
  const rise = index * ladder.spacing;
  return out.copy(ladder.foot).addScaledVector(ladder.out, -ladder.lean * rise).setY(ladder.foot.y + rise);
}

type Spot = [x: number, y: number, z: number];
/** Ladders of models, in the model's own coordinates: x, then up, then out from the wall. */
const roofRise = Math.sqrt(2.9 ** 2 - 0.75 ** 2);
const roofSpacing = roofRise * 0.3 / 2.9;
const MODELS: Record<string, { foot: Spot; lean: number; spacing: number; rungCount: number; land: Spot; crest: number }> = {
  // The fire escape. The ladder ends at the top of the rail round the lower landing.
  "mill-gallery": { foot: [-3.75, -2.35, 1.3], lean: 0, spacing: 0.3, rungCount: 12, land: [-3.35, 0, 0.65], crest: 1.1 },
  // Leans on the hut on a roof.
  "roof-ladder": { foot: [0, 0.05 + 0.6 * roofSpacing, 0.78 - 0.73 * 0.18 / 2.9], lean: 0.73 / roofRise, spacing: roofSpacing, rungCount: 9, land: [0, 2.5, -0.6], crest: 2.9 },
};

export function addLadder(name: string, place: Matrix4) {
  const model = MODELS[name.split("/")[0]];
  if (!model) return;
  const at = (spot: Spot) => new Vector3(...spot).applyMatrix4(place);
  const out = new Vector3(0, 0, 1).transformDirection(place).setY(0).normalize();
  const foot = at(model.foot);
  const spacing = at([model.foot[0], model.foot[1] + model.spacing, model.foot[2]]).y - foot.y;
  ladders.push({ foot, out, lean: model.lean, spacing, rungCount: model.rungCount, land: at(model.land), crest: at([0, model.crest, 0]).y });
}
