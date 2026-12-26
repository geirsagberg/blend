import { type Surface, concrete, leaf } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  rock: { ...concrete, tile: 9, color: "#5a5752", bump: 1.6 },
  weir_lime: { map: "boards", tile: 3, color: "#dccbaa", rough: 0.82, stain: 0.5, glow: 0.012 },
  /** The inside of the arches, warm with the sun that the basin throws up. */
  weir_soffit: { map: "boards", tile: 3, color: "#a89070", rough: 0.8, stain: 0.5, glow: 0.02 },
  /** The basin path and the wall it stands on. */
  weir_path: { ...concrete, tile: 3.4, color: "#83827e", stain: 0.5, kind: "wet" },
  weir_kerb: { ...concrete, tile: 2, color: "#a09682", rough: 0.7, bump: 1.8, stain: 0.6, kind: "wet" },
  /** Dark steel that the spray keeps wet. */
  weir_rail: { map: "paint", tile: 0.6, color: "#5e6167", rough: 0.32, metal: 0.25, bump: 1.4, rust: 0.35 },
  /** Sheltered water has smaller waves. */
  weir_basin: { color: "#0a2a30", rough: 0.1, tile: 0.3, kind: "swell" },
  /** Split bedrock beside the path, grayer than the hill. */
  weir_rock: { map: "cliff", tile: 9, color: "#85888c", rough: 0.9, bump: 3, kind: "slope" },
  weir_leaf: { ...leaf, color: "#a9ab3e" },
  weir_leaf_dark: { ...leaf, color: "#5c6f2f" },
  weir_flower: { ...leaf, color: "#f6f3e6" },
};
