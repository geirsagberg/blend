import { type Surface } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** The headland of the fan works: dark basalt, wet from the spray. */
  fan_rock: { map: "cliff", tile: 17, color: "#171e27", rough: 0.85, bump: 3.4, kind: "slope" },
  /** Worn flagstones on the mole, black with spray. */
  fan_flags: { map: "paving", tile: 3, color: "#55524d", rough: 0.42, bump: 1.6, stain: 0.5, trodden: true },
};
