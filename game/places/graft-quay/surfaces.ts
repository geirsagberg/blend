// What only the nursery of Graft Quay is made of.
import { type Surface, concrete, painted } from "../../look/surface";

export const NURSERY_SURFACES: Record<string, Surface> = {
  /** Cast against boards, pale and sound, with the marks of rain. */
  quay_cast: { map: "boards", tile: 2.4, color: "#a0937d", rough: 0.88, stain: 0.7 },
  quay_concrete: { ...concrete, color: "#a2947c", stain: 0.55 },
  quay_paving: { map: "slabs", tile: 3.4, color: "#978770", rough: 0.78, stain: 0.3, trodden: true },
  quay_joint: { color: "#3a352d", rough: 0.95 },
  quay_yellow: { ...painted, color: "#cf9218", rough: 0.42, metal: 0.05, rust: 0.2 },
  quay_steel: { ...painted, tile: 1.1, color: "#77766c", rough: 0.5, metal: 0.25, rust: 0.35, stain: 0.3 },
  /** Steel that hands, feet and wheels keep bright. */
  quay_bright: { map: "paint", tile: 0.9, color: "#a9a8a2", rough: 0.32, metal: 0.6, stain: 0.2 },
  quay_enamel: { ...painted, color: "#5f7357", rust: 0.4, metal: 0.1 },
  quay_plate: { map: "tread", tile: 0.9, color: "#7f7a6f", rough: 0.55, metal: 0.4, stain: 0.3 },
  quay_amber: { color: "#cc8a1a", rough: 0.32, kind: "amberGlass", glow: 0.34 },
  quay_tub: { map: "wood", tile: 1.3, color: "#8f6c46", rough: 0.78, stain: 0.5 },
  quay_rubber: { map: "rubber", tile: 1, color: "#2c2a29", rough: 0.85 },
  quay_soil: { map: "concrete", tile: 0.9, color: "#5a4230", rough: 0.95, kind: "earth" },
  quay_leaf: { color: "#8a6424", rough: 0.8 },
  /** Wax, tape and split canes. */
  quay_wax: { color: "#b59a5e", rough: 0.6 },
};
