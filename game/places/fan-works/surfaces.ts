import { type Surface } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** The headland of the fan works: shares the hillside rock and darkens with soot and spray near the mouth. */
  fan_rock: { map: "cliff", tile: 20, color: "#5f5e5b", rough: 0.93, bump: 3, kind: "slope" },
  /** Worn flagstones on the mole, black with spray. */
  fan_flags: { map: "paving", tile: 3, color: "#55524d", rough: 0.42, bump: 1.6, stain: 0.5, trodden: true },
};
