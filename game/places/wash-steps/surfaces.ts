import type { Surface } from "../../look/surface";

/** Rinsed all day, so no silt settles and the wear of the streets stays off it. */
const tile = { map: "crackle", tile: .54, bump: .24, rough: .85, soaked: .5 };

const linen = { map: "cloth", tile: .45, rough: .92, bump: .16 };

export const surfaces: Record<string, Surface> = {
  wash_linen: { ...linen, color: "#efe6d6" },
  wash_stripe: { ...linen, color: "#b03628" },
  wash_blue: { ...tile, color: "#33596e" },
  wash_green: { ...tile, color: "#3c6775" },
  wash_deep: { ...tile, color: "#29465c" },
  wash_mend: { ...tile, color: "#56686e" },
  wash_water: { map: "render", tile: .52, color: "#78958b", rough: .07, bump: .32, soaked: 1.3 },
  wash_spout: { color: "#dfe9e6", rough: .08 },
  wash_grout: { ...tile, color: "#5a6466" },
};
