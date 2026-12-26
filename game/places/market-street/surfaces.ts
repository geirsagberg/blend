import { type Surface } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  stone_dark: { map: "ashlar", tile: 2.2, color: "#4f5150", rough: 0.6, stain: 0.8 },
  /** Riven slates, laid one by one. */
  slate: { map: "concrete", tile: 1.9, color: "#363d42", rough: 0.42, bump: 1.1 },
  slate_pale: { map: "concrete", tile: 1.9, color: "#4a5155", rough: 0.36, bump: 1.1 },
  shingle: { map: "corrugated", tile: 1.7, color: "#333b40", rough: 0.4, metal: 0.2, stain: 0.5 },
  /** Where hands and elbows have rubbed it pale. */
  oak_worn: { map: "wood", tile: 0.7, color: "#7d6146", rough: 0.24, bump: 1.6 },
  pewter: { map: "paint", tile: 0.6, color: "#b8b0a2", rough: 0.3, metal: 0.25 },
  /** Wet canvas glistens, and lamps under it shine through a little. */
  canvas_gold: { map: "canvas", tile: 2.6, color: "#74501e", rough: 0.22, bump: 0.6, stain: 0.9, glow: 0.02 },
  canvas_wine: { map: "canvas", tile: 2.6, color: "#451f2c", rough: 0.32, bump: 0.4, stain: 0.5 },
  canvas_cream: { map: "canvas", tile: 2.6, color: "#94835a", rough: 0.34, bump: 0.4, stain: 0.7, glow: 0.03 },
  /** A lit wall behind a shop window. */
  hearth: { color: "#d08a2a", glow: 0.85 },
  amber: { color: "#e09022", rough: 0.15, glow: 1.15 },
  greens: { color: "#4c6b2c", rough: 0.6 },
  apple: { color: "#9c2f1c", rough: 0.4 },
};
