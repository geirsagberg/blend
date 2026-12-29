import { type Surface, cloth, painted } from "../../look/surface";

export const surfaces: Record<string, Surface> = {
  /** Pale paving, dry and worn by eighty years of feet. */
  deck_flags: { map: "slabs", tile: 2.9, color: "#837a6b", rough: 0.78, bump: 1.3, stain: 0.35, soaked: 0.3, trodden: true },
  /** The walks of the Lift Court: big flags of pale limestone with dark joints. */
  court_flags: { map: "render", tile: 1.9, color: "#aea18b", rough: 0.7, bump: 1.5, soaked: 0.35, trodden: "pale", kind: "blocks" },
  kerb_stone: { map: "render", tile: 1.1, color: "#a99c86", rough: 0.68, bump: 1.8, stain: 0.45 },
  /** The cart way between them, in small stones that wheels have browned. */
  court_way: { map: "setts", tile: 2.4, color: "#8b8375", rough: 0.72, bump: 1.3, stain: 0.3, soaked: 0.35, trodden: "pale" },
  /** The lifts are painted every other year. Rust gets in only where plates are riveted together. */
  lift_green: { map: "paint", tile: 1.2, color: "#505d4f", rough: 0.46, metal: 0.05, stain: 0.35 },
  lift_joint: { ...painted, tile: 0.6, color: "#505d4f", rough: 0.6, metal: 0.05, rust: 0.75, stain: 0.5 },
  engine_green: { map: "paint", tile: 0.9, color: "#28443a", rough: 0.28, metal: 0.1, bump: 0.5 },
  cast_iron: { map: "paint", tile: 0.7, color: "#2b2e2d", rough: 0.5, metal: 0.25, bump: 1.6, rust: 0.08 },
  roof_lead: { map: "paint", tile: 1.6, color: "#565a58", rough: 0.52, metal: 0.2, stain: 0.7 },
  /** The bricks around arches, which are redder than the wall. */
  voussoir: { map: "render", tile: 0.7, color: "#7a4a3b", rough: 0.82, bump: 1.8, stain: 0.3 },
  /** Windows of the winding house: a film of soot outside, and daylight through the other side inside. */
  sooty_glass: { map: "render", tile: 1.7, color: "#353c37", rough: 0.16, metal: 0.15, bump: 0.12, stain: 0.6 },
  bright_glass: { map: "render", tile: 1.7, color: "#c4c5ae", rough: 0.3, bump: 0.1, glow: 0.5 },
  lamp_glass: { color: "#ffca86", rough: 0.12, glow: 0.7 },
  signal_red: { color: "#c0281c", rough: 0.1, glow: 1.1 },
  signal_green: { color: "#2f9a5c", rough: 0.1, glow: 0.25 },
  chalk: { map: "render", tile: 0.5, color: "#cdc9ba", rough: 0.9 },
  /** Pine for packing: new boards beside old ones. The grain follows each board. */
  crate_pine: { map: "wood", tile: 1, color: "#9c7a56", rough: 0.76, bump: 1.6, laid: true },
  crate_dark: { map: "wood", tile: 1, color: "#775a3d", rough: 0.76, bump: 1.8, laid: true },
  leather_case: { map: "leather", tile: 0.3, color: "#6d3d24", rough: 0.45, bump: 1.2 },
  tin_red: { map: "paint", tile: 0.6, color: "#a3281f", rough: 0.35 },
  tin_blue: { map: "paint", tile: 0.6, color: "#2f5d88", rough: 0.35 },
  tin_gold: { map: "paint", tile: 0.6, color: "#c58d23", rough: 0.35 },
  olive_leaf: { color: "#7c8a5e", rough: 0.6, kind: "blade" },
  olive_leaf_pale: { color: "#a9b395", rough: 0.7, kind: "blade" },
  rosemary_leaf: { color: "#59704a", rough: 0.6, kind: "blade" },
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
