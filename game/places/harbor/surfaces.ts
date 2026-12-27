import { type Surface, painted, leaf } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  harbor_brick: { map: "brick", tile: 1.3, color: "#765545", rough: 0.75, stain: 0.6 },
  red_lead: { ...painted, color: "#c84224", rough: 0.64 },
  hull: { map: "paint", tile: 2.6, color: "#9c5a42", rough: 0.52, metal: 0.1, bump: 1.4, rust: 0.42, stain: 0.75 },
  belly: { map: "concrete", tile: 2.2, color: "#55524a", rough: 0.66, bump: 1.6, stain: 0.5 },
  cream_paint: { ...painted, tile: 3.7, color: "#c9b893", rough: 0.5, rust: 0.42, stain: 0.9 },
  buff: { ...painted, tile: 1.8, color: "#c08a3a", rough: 0.5, rust: 0.4, stain: 0.9 },
  harbor_iron: { map: "paint", tile: 1.1, color: "#5f4d40", rough: 0.46, metal: 0.35, bump: 1.3, rust: 0.7, stain: 0.3 },
  /** Iron that ropes have polished. */
  rope_worn: { map: "paint", tile: 0.7, color: "#a39d92", rough: 0.3, metal: 0.75, bump: 0.6 },
  harbor_green: { map: "paint", tile: 1.1, color: "#64705a", rough: 0.34, metal: 0.25, rust: 0.75, stain: 0.5 },
  harbor_slate: { map: "concrete", tile: 1.7, color: "#4c505a", rough: 0.42, bump: 1.4, stain: 0.3, soaked: 0.7 },
  /** Stone that the tide and the rain keep soaked: flags, setts and quay walls. */
  wet_flag: { map: "peeling", tile: 2.3, color: "#605a53", rough: 0.44, bump: 4.5, soaked: 0.55 },
  sett: { trodden: true, map: "concrete", tile: 1.1, color: "#7a7f80", rough: 0.48, bump: 1.8, soaked: 0.8 },
  setts_far: { trodden: true, map: "setts", tile: 3, color: "#5f6467", rough: 0.42, bump: 1.8, soaked: 0.8 },
  granite: { trodden: true, map: "render", tile: 1.6, color: "#76736b", rough: 0.66, bump: 2, stain: 0.75, soaked: 0.6 },
  dark_stone: { map: "concrete", tile: 1.3, color: "#4b4742", rough: 0.6, bump: 2, soaked: 0.5 },
  granite_dark: { trodden: true, map: "render", tile: 1.3, color: "#58564f", rough: 0.6, bump: 2.2, stain: 0.8, soaked: 0.7 },
  granite_moss: { trodden: true, map: "render", tile: 1.4, color: "#5b5a4a", rough: 0.7, bump: 2.2, stain: 0.8, soaked: 0.6 },
  sett_dark: { trodden: true, map: "concrete", tile: 0.9, color: "#6b7072", rough: 0.5, bump: 2, soaked: 0.8 },
  wet_flag_dark: { map: "peeling", tile: 1.5, color: "#4b4641", rough: 0.4, bump: 4.5, soaked: 0.55 },
  harbor_seam: { map: "render", tile: 0.7, color: "#2b2a1e", rough: 0.9, bump: 2.4 },
  weed: { ...leaf, color: "#3f411c", rough: 0.36 },
  /** Straps of seaweed left on the sand by the ebb. */
  wrack: { map: "leather", tile: 0.25, color: "#40391a", rough: 0.24 },
  citrus_leaf: { map: "render", tile: 0.6, color: "#6c7030", rough: 0.4 },
  /** The old panes of the ferry shelter, with a lamp behind them. */
  milk_glass: { color: "#1c1a15", rough: 0.2, glow: 0.5 },
  blossom_white: { color: "#cfd0cc", rough: 0.7 },
};
