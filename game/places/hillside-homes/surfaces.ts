import { type Surface, concrete, painted, cloth } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** Homes on the hill: concrete cast against boards, stained by every winter, and stairs worn by feet. */
  cast: { map: "boards", tile: 2.4, color: "#959c8c", rough: 0.9, stain: 0.45, bump: 1.6, kind: "formed" },
  cast_damp: { map: "boards", tile: 2.4, color: "#6b6a5f", rough: 0.75, stain: 0.75, bump: 2, kind: "formed" },
  steps: { ...concrete, tile: 1.7, color: "#5f5c52", rough: 0.6, bump: 1.4, kind: "paved" },
  nosing: { ...concrete, color: "#b0a58c", rough: 0.6 },
  homes_iron: { ...painted, tile: 0.8, color: "#3d332e", rough: 0.5, metal: 0.3, rust: 0.55 },
  terracotta: { map: "render", tile: 0.7, color: "#a6735a", rough: 0.85, stain: 0.5 },
  clouded: { color: "#8d877c", rough: 0.3 },
  door_teal: { map: "peeling", tile: 0.9, color: "#527577", rough: 0.6, stain: 0.4 },
  door_blue: { map: "peeling", tile: 0.9, color: "#3d566a", rough: 0.6, stain: 0.4 },
  homes_shutter: { map: "wood", tile: 0.7, color: "#4b5c48", rough: 0.75, stain: 0.3 },
  foliage: { color: "#5d7626", rough: 0.5, kind: "blade" },
  foliage_dark: { color: "#2b3b16", rough: 0.55, kind: "blade" },
  foliage_gold: { color: "#94972f", rough: 0.5, kind: "blade" },
  pond: { color: "#1a2422", rough: 0.07, metal: 0.1, kind: "rill" },
  fall: { color: "#c9c8d6", rough: 0.25, kind: "rill" },
  bulb: { color: "#ff7414", glow: 2.8 },
  petal_white: { color: "#f6ead4", rough: 0.9, glow: 0.05 },
  petal_violet: { color: "#6f5b8c", rough: 0.8 },
  petal_pink: { color: "#a35a6e", rough: 0.8 },
  tomato: { color: "#b52a12", rough: 0.25 },
  peg: { color: "#a97f4c", rough: 0.8 },
  /** What is in a room, lit by its own lamps. */
  room_wall: { map: "render", tile: 1.4, color: "#96632c", rough: 0.9, kind: "lamplit" },
  room_wood: { map: "wood", tile: 1.1, color: "#5a3019", rough: 0.6, kind: "lamplit" },
  room_cloth: { ...cloth, color: "#cdb48c", kind: "lamplit" },
  room_leaf: { color: "#a89a34", rough: 0.6, kind: "lamplit" },
  room_dark: { color: "#24140e", rough: 0.6, kind: "lamplit" },
};
