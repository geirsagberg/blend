// What only the nursery of Graft Quay is made of.
import { type Surface, concrete, painted } from "../../look/surface";

export const NURSERY_SURFACES: Record<string, Surface> = {
  /** Cast against boards, pale and sound, with the marks of rain. */
  quay_cast: { map: "boards", tile: 2.4, color: "#a0937d", rough: 0.88, stain: 0.7 },
  quay_concrete: { ...concrete, color: "#a2947c", bump: 2.4, stain: 0.55 },
  quay_paving: { map: "concrete", tile: 3.1, color: "#978770", rough: 0.78, bump: 1.7, stain: 0.65, trodden: true },
  quay_joint: { color: "#3a352d", rough: 0.95 },
  quay_yellow: { ...painted, color: "#cf9218", rough: 0.42, metal: 0.05, rust: 0.2 },
  quay_steel: { ...painted, tile: 1.1, color: "#77766c", rough: 0.5, metal: 0.25, rust: 0.35, stain: 0.3 },
  /** Steel that hands, feet and wheels keep bright. */
  quay_bright: { map: "paint", tile: 0.9, color: "#a9a8a2", rough: 0.32, metal: 0.6, stain: 0.2 },
  /** Blades gone dull and spotted, between their ground edges. */
  quay_blade: { map: "paint", tile: 0.25, color: "#73777a", rough: 0.4, metal: 0.55, bump: 1.6, rust: 0.35, stain: 0.3 },
  /** The limewash of the tool board, and the shapes that are painted on it. */
  quay_lime: { map: "wood", tile: 0.9, color: "#c2bba8", rough: 0.85, bump: 1.6, stain: 0.45 },
  quay_shadow: { map: "wood", tile: 0.9, color: "#44574d", rough: 0.8, stain: 0.2 },
  quay_red: { ...painted, tile: 0.4, color: "#8c3324", rust: 0.5, metal: 0.1 },
  quay_enamel: { ...painted, color: "#5f7357", rust: 0.4, metal: 0.1 },
  quay_plate: { map: "tread", tile: 0.9, color: "#7f7a6f", rough: 0.55, metal: 0.4, stain: 0.3 },
  quay_amber: { color: "#cc8a1a", rough: 0.32, kind: "amberGlass", sail: true, glow: 0.34 },
  quay_tub: { map: "wood", tile: 1.3, color: "#8f6c46", rough: 0.78, stain: 0.5 },
  /** Staves that have stood in the rain for years, and ones that were put in last spring. */
  quay_tub_old: { map: "wood", tile: 1.1, color: "#75695b", rough: 0.88, stain: 0.7 },
  quay_tub_new: { map: "wood", tile: 1.5, color: "#a98456", rough: 0.7, stain: 0.25 },
  /** A bay that has been cast anew. */
  quay_recast: { map: "concrete", tile: 1.7, color: "#857c6e", rough: 0.72, bump: 1.8, stain: 0.2, trodden: true },
  quay_clay: { map: "concrete", tile: 0.6, color: "#9c5433", rough: 0.85, stain: 0.4 },
  quay_rubber: { map: "rubber", tile: 1, color: "#2c2a29", rough: 0.85 },
  quay_soil: { map: "concrete", tile: 0.9, color: "#5a4230", rough: 0.95, kind: "earth" },
  quay_leaf: { color: "#8a6424", rough: 0.8 },
  /** Wax, tape and split canes. */
  quay_wax: { color: "#b59a5e", rough: 0.6 },
};
