import { type Surface, concrete, painted } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  orchards_pine: { map: "wood", tile: 1.1, color: "#e0b27c", rough: 0.7, stain: 0.3 },
  orchards_roof: { ...painted, tile: 2.2, color: "#6d8a68", rough: 0.75, rust: 0.9, metal: 0.05, stain: 0.6 },
  orchards_window: { color: "#ee9a30", rough: 0.22, kind: "amberGlass", glow: 0.25 },
  orchards_stone: { map: "render", tile: 0.45, color: "#8a7257", rough: 0.9, trodden: true, kind: "stones" },
  orchards_concrete: { ...concrete, color: "#93826a" },
  orchards_fruit: { color: "#b05c06", rough: 0.58, metal: 0.05, glow: 0.3 },
  orchards_amber: { color: "#b8790c", rough: 0.35, kind: "amberGlass", sail: true, glow: 0.3 },
  orchards_enamel: { ...painted, color: "#66785a", rust: 0.55, metal: 0.1 },
  orchards_door: { ...painted, map: "wood", color: "#b9c4a4", rust: 0, rough: 0.75 },
  orchards_timber: { map: "wood", tile: 2, color: "#97806a", rough: 0.8, stain: 0.7 },
  orchards_soil: { map: "concrete", tile: 0.9, color: "#5a4230", rough: 0.95, kind: "earth" },
  orchards_bark: { map: "wood", tile: 0.7, color: "#6b5744", rough: 0.92, bump: 1.6 },
  orchards_shade: { color: "#223010", rough: 0.8, kind: "thicket" },
  orchards_citrus: { color: "#42540a", rough: 0.36, kind: "citrusLeaf" },
  orchards_shoot: { color: "#7a7d10", rough: 0.4, kind: "citrusLeaf" },
};
