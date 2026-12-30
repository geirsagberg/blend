import { type Surface, brick } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  stone_dark: { map: "ashlar", tile: 2.2, color: "#4f5150", rough: 0.6, stain: 0.8 },
  /** The brick of the station hall with an old advertisement for the baths on it. Where the paint is gone it is the wall itself. */
  brick_sign: { ...brick, sign: "market-street-sign" },
  /** Riven slates, laid one by one. */
  slate: { trodden: true, map: "concrete", tile: 1.9, color: "#363d42", rough: 0.42, bump: 1.1 },
  slate_pale: { trodden: true, map: "concrete", tile: 1.9, color: "#4a5155", rough: 0.36, bump: 1.1 },
  shingle: { map: "concrete", tile: 1.9, color: "#ffffff", rough: 0.45, bump: 0.7, kind: "slates" },
  /** Where hands and elbows have rubbed it pale. */
  oak_worn: { map: "wood", tile: 0.7, color: "#7d6146", rough: 0.24, bump: 1.6 },
  pewter: { map: "paint", tile: 0.6, color: "#b8b0a2", rough: 0.3, metal: 0.25 },
  /** Wet canvas glistens in rain and lets lamplight through. */
  canvas_gold: { map: "canvas", tile: 2.2, color: "#8a5f24", rough: 0.72, bump: 0.65, stain: 0.8, kind: "canvas" },
  canvas_wine: { map: "canvas", tile: 2.2, color: "#552330", rough: 0.72, bump: 0.65, stain: 0.75, kind: "canvas" },
  canvas_cream: { map: "canvas", tile: 2.2, color: "#a49268", rough: 0.72, bump: 0.65, stain: 0.7, kind: "canvas" },
  /** A lit wall behind a shop window. */
  hearth: { color: "#d08a2a", glow: 0.85 },
  amber: { color: "#e09022", rough: 0.15, glow: 1.15 },
  greens: { color: "#4c6b2c", rough: 0.6 },
  apple: { color: "#9c2f1c", rough: 0.4 },
};
