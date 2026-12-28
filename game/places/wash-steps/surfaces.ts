import type { Surface } from "../../look/surface";

/** Rinsed all day, so no silt settles and the wear of the streets stays off it. */
const tile = { map: "crackle", tile: .54, bump: .08, rough: 1, soaked: .34 };

const linen = { map: "cloth", tile: .45, rough: .92, bump: .16 };

export const surfaces: Record<string, Surface> = {
  wash_linen: { ...linen, color: "#efe6d6" },
  wash_stripe: { ...linen, color: "#b03628" },
  wash_blue: { ...tile, color: "#275078" },
  wash_green: { ...tile, color: "#305f84" },
  wash_deep: { ...tile, color: "#1d3a5e" },
  wash_mend: { ...tile, color: "#577084" },
  /** The glaze has been walked off, down to the clay. */
  wash_worn: { ...tile, color: "#51707f", bump: .3 },
  wash_patch: { map: "concrete", tile: .9, color: "#4b5053", rough: .9, bump: 1.4, soaked: .34 },
  wash_water: { map: "render", tile: .52, color: "#78958b", rough: .07, bump: .32, soaked: 1.3 },
  // Washed down more often than the mains of the street.
  wash_main: { map: "crackle", tile: .48, color: "#dcd6c8", rough: .3, bump: .23, stain: .35 },
  wash_teal: { ...linen, color: "#4f7f80" },
  wash_spout: { color: "#dfe9e6", rough: .08 },
  wash_grout: { ...tile, color: "#2b3436" },
};
