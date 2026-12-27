import type { Surface } from "../../look/surface";

const tile = { map: "crackle", tile: .54, bump: .32, rough: .23, soaked: .85, trodden: true };

const linen = { map: "cloth", tile: .45, rough: .92, bump: .16 };

export const surfaces: Record<string, Surface> = {
  wash_linen: { ...linen, color: "#efe6d6" },
  wash_stripe: { ...linen, color: "#b03628" },
  wash_blue: { ...tile, color: "#406062" },
  wash_green: { ...tile, color: "#4b6864", rough: .29 },
  wash_deep: { ...tile, color: "#364f56" },
  wash_mend: { ...tile, color: "#807d6e", rough: .38 },
  wash_water: { map: "render", tile: .52, color: "#78958b", rough: .07, bump: .32, soaked: 1.3 },
  wash_grout: { map: "concrete", tile: .6, color: "#827c6b", rough: .88, stain: .65 },
};
