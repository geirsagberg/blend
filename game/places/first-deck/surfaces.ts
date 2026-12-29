import { type Surface, painted } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** Pale paving, dry and worn by eighty years of feet. */
  deck_flags: { map: "slabs", tile: 2.9, color: "#837a6b", rough: 0.78, bump: 1.3, stain: 0.35, soaked: 0.3, trodden: true },
  /** The green of the theater's trades, on doors, signs and window frames. The sun has bleached it. */
  deck_green: { map: "wood", tile: 0.9, color: "#46594a", rough: 0.7, bump: 1.4, stain: 0.45 },
  /** The arches and all that hangs from them: gray paint that rust comes through. */
  deck_steel: { ...painted, tile: 1.3, color: "#5a544c", rough: 0.62, metal: 0.1, rust: 0.5, stain: 0.5 },
  /** The mirrors of the light well. */
  silvered: { color: "#dfe3e2", rough: 0.05, metal: 1, kind: "mirror" },
};
