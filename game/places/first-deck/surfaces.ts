import { type Surface, cloth, painted } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** Pale paving, dry and worn by eighty years of feet. */
  deck_flags: { map: "slabs", tile: 2.9, color: "#837a6b", rough: 0.78, bump: 1.3, stain: 0.35, soaked: 0.3, trodden: true },
  /** The green of the theater's trades, on doors, signs and window frames. The sun has bleached it. */
  deck_green: { map: "wood", tile: 0.9, color: "#46594a", rough: 0.7, bump: 1.4, stain: 0.45 },
  /** The arches and all that hangs from them: gray paint that rust comes through. */
  deck_steel: { ...painted, tile: 1.3, color: "#5a544c", rough: 0.62, metal: 0.1, rust: 0.5, stain: 0.5 },
  /** The stone of the seats, warm where the sun has dried it, and grayer where a block has been replaced or never dries. */
  seat_stone: { map: "concrete", tile: 2.1, color: "#948b7b", rough: 0.8, bump: 1.6, stain: 0.55 },
  seat_stone_worn: { map: "concrete", tile: 1.7, color: "#7a7367", rough: 0.84, bump: 1.8, stain: 0.7 },
  /** The floor of the stage, and the boards across its ends. */
  stage_boards: { map: "wood", tile: 1.4, color: "#775c45", rough: 0.7, bump: 1.4, trodden: true, kind: "stage" },
  stage_lip: { map: "wood", tile: 1.4, color: "#775c45", rough: 0.6, bump: 1.4, trodden: true, kind: "stage" },
  /** Heavy canvas that has hung in the sea air for many seasons. */
  house_curtain: { ...cloth, color: "#c4a67d", stain: 0.5 },
  /** The mirrors of the light well. */
  silvered: { color: "#dfe3e2", rough: 0.05, metal: 1, kind: "mirror" },
};
