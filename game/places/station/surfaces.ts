import { type Surface, concrete } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** The station: a vault of cast concrete, gone green with the damp, over dark brick and iron. */
  station_shell: { ...concrete, tile: 3.4, color: "#4b5c59", rough: 0.72, bump: 1.4, stain: 0.9 },
  station_rib: { ...concrete, tile: 2.2, color: "#66706a", rough: 0.7, bump: 1.4, stain: 0.9 },
  station_brick: { map: "brick", tile: 1.6, color: "#40342f", rough: 0.7, bump: 1.4, stain: 0.9 },
  station_iron: { map: "paint", tile: 1, color: "#39464a", rough: 0.42, metal: 0.3, bump: 1.4, rust: 0.3, stain: 0.3 },
  station_floor: { map: "concrete", tile: 1.7, color: "#464a4a", rough: 0.38, bump: 1.2, stain: 0.4, soaked: 0.55, trodden: true },
  station_edge: { ...concrete, tile: 1.8, color: "#8b8778", rough: 0.6, stain: 0.7 },
  station_line: { map: "paint", tile: 1.2, color: "#a88124", rough: 0.5, stain: 0.6 },
  station_stone: { map: "boards", tile: 3.2, color: "#a89f8d", rough: 0.85, bump: 1.3, stain: 0.7 },
  station_ballast: { map: "concrete", tile: 0.8, color: "#555048", rough: 0.9, kind: "stones" },
  station_seam: { color: "#1b2021", rough: 0.85 },
  station_amber: { color: "#d08a24", rough: 0.3, kind: "amberGlass", glow: 0.55 },
};
