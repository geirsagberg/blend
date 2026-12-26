import { type Surface } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** The headland of the fan works: dark basalt, wet from the spray. */
  fan_rock: { map: "cliff", tile: 17, color: "#171e27", rough: 0.6, bump: 3.4, kind: "slope" },
  /** Worn flagstones on the mole, black with spray. */
  fan_flags: { map: "slabs", tile: 4.2, color: "#4b4a48", rough: 0.3, bump: 1.3, stain: 0.5 },
};
