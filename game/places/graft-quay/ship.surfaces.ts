// What the freight airship is made of.
import { type Surface, cloth, painted } from "../../look/surface";

export const SHIP_SURFACES: Record<string, Surface> = {
  ship_red: { ...painted, color: "#c63d22", rust: .08, stain: .17 },
  ship_frame: { ...painted, color: "#485256", metal: .35, rust: .08 },
  ship_ivory: { ...cloth, color: "#ded2b5", kind: "canvas", stain: .12 },
  ship_tape: { ...cloth, color: "#b39d77", kind: "canvas" },
  ship_rail: { map: "paint", tile: .6, color: "#ffc464", metal: .43, rough: .25, bump: .3 },
};
