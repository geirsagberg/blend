// What a surface is, and the ones that many others start from.
export type Surface = {
  /** Average color, as seen in daylight. */
  color: string;
  /** A material from `textures/pack.py`, and how many meters one tile covers. */
  map?: string;
  tile?: number;
  rough?: number;
  metal?: number;
  /** Strength of the relief. */
  bump?: number;
  /** The pattern follows the model's own layout, which is in meters, so that bricks bend along with a vault. Soot gathers under it. */
  laid?: boolean;
  /** Rust that breaks through the paint. */
  rust?: number;
  /** Streaks and grime left by rain. */
  stain?: number;
  /** Light of its own. */
  glow?: number;
  /** People walk on it: it takes silt, polish, puddles and spills from the map in `wear.ts`. */
  trodden?: boolean;
  /** Flowers instead of leaves on the cards of a plant. */
  bloom?: boolean;
  /** How wet it stays when the weather is dry. Above 1, water stands on more of it. */
  soaked?: number;
  /** A surface with a pattern of its own, drawn in `paint.ts`. */
  kind?: "room" | "facade" | "petal" | "pitch" | "harlequin" | "leaf" | "pool" | "hall" | "net" | "sea" | "mark" | "stucco" | "slope" | "canopy" | "blocks" | "parlor" | "sand" | "house" | "slates" | "lamplit" | "paved" | "formed" | "swell" | "wet" | "citrusLeaf" | "amberGlass" | "wires" | "baked" | "coach" | "cells" | "canvas" | "stones" | "rill" | "earth" | "felt" | "deck" | "thicket" | "leads" | "rooflight" | "blade" | "grass";
};

export const concrete = { map: "concrete", tile: 2.6, rough: 0.86, stain: 0.7 };
export const painted = { map: "paint", tile: 1.4, rough: 0.42, rust: 0.3, stain: 0.35 };
export const cloth = { map: "render", tile: 1.1, rough: 0.95, bump: 0.4 };
export const woven = { map: "cloth", tile: 0.16, rough: 0.92, bump: 0.7 };
export const leaf = { kind: "leaf", rough: 0.75 } as const;
