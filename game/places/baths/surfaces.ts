import { type Surface, leaf } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  facade_ochre: { map: "brick", tile: 1.6, color: "#7d633f", rough: 0.85, stain: 0.7, kind: "facade" },
  /** Large blocks of pale stone, and the flags that go with them. */
  dressed: { map: "render", tile: 2.3, color: "#aaa396", rough: 0.82, bump: 1.8, stain: 0.6, kind: "blocks" },
  /** The blocks that carry steel, each cut from one stone. */
  capital: { map: "render", tile: 1.9, color: "#aaa396", rough: 0.8, bump: 2, stain: 0.8 },
  joinery: { map: "wood", tile: 1.2, color: "#36424a", rough: 0.55, stain: 0.3 },
  /** Coping stones that everyone leans on: chipped, with lichen. */
  coping: { map: "concrete", tile: 1.1, color: "#a19a8c", rough: 0.72, bump: 3, stain: 0.9 },
  /** The heating main: curved plates under a silver glaze. */
  baths_glaze: { map: "render", tile: 1.7, color: "#a9acab", rough: 0.2, metal: 0.35, bump: 0.4 },
  seam: { color: "#4c4e4d", rough: 0.6 },
  pool_tile: { map: "crackle", tile: 0.6, color: "#1d5f7c", rough: 0.22, bump: 0.3 },
  pool_tile_white: { map: "crackle", tile: 0.6, color: "#b9bcb2", rough: 0.24, bump: 0.3 },
  baths_lamp: { color: "#ffa048", glow: 5 },
  stoneware: { map: "render", tile: 0.9, color: "#5d5449", rough: 0.3, bump: 1.2, stain: 0.6 },
  bloom: { ...leaf, bloom: true, color: "#d9d4c0" },
  pink: { ...leaf, bloom: true, color: "#cf8ea2" },
};
