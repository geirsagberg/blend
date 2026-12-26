// What everything is made of. The names are the material names in the models and the surfaces in the level.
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
  /** Rust that breaks through the paint. */
  rust?: number;
  /** Streaks and grime left by rain. */
  stain?: number;
  /** How wet it stays in any weather. */
  wet?: number;
  /** Light of its own. */
  glow?: number;
  /** A surface with a pattern of its own, drawn in `paint.ts`. */
  kind?: "room" | "facade" | "petal" | "pitch" | "water" | "harlequin" | "leaf" | "pool" | "hall" | "net" | "mark" | "stucco" | "sand";
};

const concrete = { map: "concrete", tile: 2.6, rough: 0.86, stain: 0.7 };
const painted = { map: "paint", tile: 1.4, rough: 0.42, rust: 0.3, stain: 0.35 };
const cloth = { map: "render", tile: 1.1, rough: 0.95, bump: 0.4 };
const woven = { map: "cloth", tile: 0.16, rough: 0.92, bump: 0.7 };
const leaf = { kind: "leaf", rough: 0.75 } as const;

export const SURFACES: Record<string, Surface> = {
  // stone, concrete and brick
  terrace: { map: "paving", tile: 3, color: "#8f877b", rough: 0.8, stain: 0.5 },
  wall: { ...concrete, color: "#8d877d" },
  concrete: { ...concrete, color: "#8b857b" },
  concrete_dark: { ...concrete, color: "#5f5c59" },
  slab: { ...concrete, color: "#9a9286" },
  /** Concrete cast against rough boards, for whatever carries a load. */
  boards: { map: "boards", tile: 2.4, color: "#7f7a72", rough: 0.88, stain: 0.75 },
  street: { map: "setts", tile: 2.6, color: "#55544f", rough: 0.62, bump: 1.2 },
  /** Smooth flagstones where people walk the most. */
  flags: { map: "slabs", tile: 3.4, color: "#6b6a66", rough: 0.55, stain: 0.3 },
  ground: { map: "setts", tile: 4, color: "#3c3e40", rough: 0.75 },
  ashlar: { map: "ashlar", tile: 2.2, color: "#8f8371", rough: 0.85, stain: 0.8 },
  /** Pale stone for copings and rims, worn smooth. */
  limestone: { map: "render", tile: 1.3, color: "#b3a68c", rough: 0.6, bump: 1.4, stain: 0.35 },
  soil: { map: "concrete", tile: 0.9, color: "#33271d", rough: 0.95, bump: 2.5 },
  brick: { map: "brick", tile: 1.6, color: "#7d5445", rough: 0.82, stain: 0.6 },
  brick_dark: { map: "brick", tile: 1.6, color: "#40383a", rough: 0.78, stain: 0.6 },
  brick_red: { map: "brick", tile: 1.3, color: "#8f5640", rough: 0.8, stain: 0.2 },
  brick_ochre: { map: "brick", tile: 1.6, color: "#8a6c45", rough: 0.84, stain: 0.7 },
  plaster: { map: "peeling", tile: 2.6, color: "#93806c", rough: 0.88, stain: 0.75 },
  lime: { map: "render", tile: 2.2, color: "#ab9672", rough: 0.9, stain: 0.45 },
  /** Every home on the hill is painted in its own color. */
  stucco: { map: "peeling", tile: 3, color: "#9c9282", rough: 0.88, stain: 0.7, kind: "stucco" },
  render: { map: "render", tile: 3.2, color: "#9b9184", rough: 0.9, stain: 0.8 },
  facade: { map: "brick", tile: 1.6, color: "#6b5047", rough: 0.85, stain: 0.6, kind: "facade" },
  facade_ochre: { map: "brick", tile: 1.6, color: "#7d633f", rough: 0.85, stain: 0.7, kind: "facade" },
  facade_plaster: { map: "peeling", tile: 2.6, color: "#85745f", rough: 0.88, stain: 0.75, kind: "facade" },
  estate: { ...concrete, color: "#7d766c", kind: "facade" },
  /** Scrub and thin soil on the valley sides. */
  hillside: { map: "render", tile: 5, color: "#4b4a35", rough: 0.95, bump: 2, stain: 0.6 },
  rock: { ...concrete, tile: 9, color: "#5a5752", bump: 1.6 },
  // metal
  steel: { map: "paint", tile: 1.1, color: "#34393d", rough: 0.5, metal: 0.35, rust: 0.5, stain: 0.3 },
  girder: { map: "paint", tile: 1.1, color: "#25464a", rough: 0.42, metal: 0.3, rust: 0.5, stain: 0.25 },
  zinc: { map: "paint", tile: 1.8, color: "#8b9092", rough: 0.42, metal: 0.7, stain: 0.5 },
  grating: { map: "grate", tile: 0.5, color: "#504b45", rough: 0.6, metal: 0.5, bump: 1.6 },
  frame: { map: "paint", tile: 1.1, color: "#2b2f33", rough: 0.5, metal: 0.3, rust: 0.2 },
  rail: { map: "rust", tile: 0.8, color: "#a8793f", rough: 0.36, metal: 0.8 },
  brass: { map: "paint", tile: 0.7, color: "#9a7136", rough: 0.32, metal: 0.9 },
  livery: { ...painted, tile: 3, color: "#8f1d1c", rough: 0.28, rust: 0.12 },
  livery_dark: { ...painted, tile: 3, color: "#3b1213", rough: 0.35, rust: 0.2 },
  livery_line: { ...painted, tile: 3, color: "#cbb994", rough: 0.35, rust: 0.1 },
  roof: { ...painted, tile: 2, color: "#5a5d5e", rough: 0.5, rust: 0.2, stain: 0.7 },
  corrugated: { map: "corrugated", tile: 2.7, color: "#5f6160", rough: 0.5, metal: 0.4, rust: 0.35 },
  ceramic: { map: "render", tile: 2.4, color: "#c3beb2", rough: 0.16, bump: 0.25, stain: 0.55 },
  glaze: { map: "glaze", tile: 1, color: "#557468", rough: 0.16, stain: 0.3 },
  tread: { map: "tread", tile: 0.9, color: "#a88a55", rough: 0.7, stain: 0.3 },
  rubber: { map: "rubber", tile: 2, color: "#7d4a38", rough: 0.9 },
  tile: { map: "render", tile: 1.2, color: "#4d8583", rough: 0.2, bump: 0.3, stain: 0.3 },
  // light and glass
  /** For windows, `glow` is the share of rooms with a light on. */
  window: { color: "#ffb566", rough: 0.12, kind: "room", glow: 1 },
  pane: { color: "#1c2529", rough: 0.1, kind: "room", glow: 0.36 },
  /** The tall windows of the workshops. */
  hall: { color: "#ffb566", rough: 0.12, kind: "hall", glow: 1 },
  lamp: { color: "#ffb868", glow: 3.2 },
  glass: { color: "#1c2529", rough: 0.08, metal: 0.2 },
  solar: { color: "#bd9a68", rough: 0.2, kind: "petal" },
  // wood, cloth and leaves
  wood: { map: "wood", tile: 1.6, color: "#5b4636", rough: 0.75 },
  trunk: { map: "wood", tile: 0.9, color: "#4a4038", rough: 0.92 },
  pine: { ...leaf, color: "#43552f" },
  leaf: { ...leaf, color: "#66773a" },
  orange: { color: "#c8701c", rough: 0.55 },
  blossom: { ...leaf, color: "#8a5560" },
  awning: { ...cloth, color: "#8e2f2c" },
  awning_gold: { ...cloth, color: "#b0823f" },
  coral: { ...cloth, color: "#a65a42" },
  purple: { ...cloth, color: "#4a3a56" },
  teal_cloth: { ...cloth, color: "#3f6d6b" },
  cream: { ...cloth, color: "#b9ae98" },
  // Pim and Pom
  skin: { color: "#b27a58", rough: 0.55 },
  skin_dark: { color: "#7a4d3a", rough: 0.55 },
  nail: { color: "#c49273", rough: 0.35 },
  jacket: { ...woven, color: "#33313a" },
  trousers: { ...woven, color: "#3f434d" },
  indigo: { ...woven, color: "#2c3057" },
  harlequin: { ...cloth, tile: 0.35, color: "#ffffff", kind: "harlequin" },
  glove: { map: "leather", tile: 0.11, color: "#2b2729", rough: 0.74, bump: 1.6 },
  glove_light: { map: "leather", tile: 0.11, color: "#4f474a", rough: 0.7, bump: 1.6 },
  ink: { color: "#17151b", rough: 0.6 },
  mask: { map: "render", tile: 0.2, color: "#ddd3c0", rough: 0.35, bump: 0.2 },
  brow: { color: "#2a3fae", rough: 0.45 },
  iris: { color: "#8a5426", rough: 0.1 },
  mouth: { color: "#6b1c2a", rough: 0.35 },
  cable: { map: "cloth", tile: 0.08, color: "#2b2b2e", rough: 0.5, metal: 0.4 },
  /** Posters, numbers, stains, drains and patches, cut out of one sheet of 4 by 4 painted by Astra. */
  mark: { map: "marks", color: "#ffffff", rough: 0.8, kind: "mark" },
  // places
  net: { color: "#2f3a36", rough: 0.8, kind: "net" },
  pitch: { color: "#4a5b3a", rough: 0.95, kind: "pitch" },
  teal: { color: "#1f6f70", rough: 0.06, kind: "pool" },
  water: { color: "#1b2c30", rough: 0.08, kind: "water" },
  // the harbor
  hull: { map: "paint", tile: 2.6, color: "#b36d52", rough: 0.52, metal: 0.1, bump: 1.4, rust: 0.42, stain: 0.75 },
  belly: { map: "concrete", tile: 2.2, color: "#6b665a", rough: 0.66, bump: 1.6, stain: 0.5 },
  cream_paint: { ...painted, tile: 1.8, color: "#c9b893", rough: 0.5, rust: 0.42, stain: 0.9 },
  buff: { ...painted, tile: 1.8, color: "#c08a3a", rough: 0.5, rust: 0.4, stain: 0.9 },
  soot: { map: "paint", tile: 1.4, color: "#26231f", rough: 0.6, metal: 0.2, rust: 0.35, stain: 0.6 },
  harbor_iron: { map: "paint", tile: 1.1, color: "#5f4d40", rough: 0.46, metal: 0.35, bump: 1.3, rust: 0.7, stain: 0.3 },
  harbor_green: { map: "paint", tile: 1.1, color: "#64705a", rough: 0.34, metal: 0.25, rust: 0.75, stain: 0.5 },
  harbor_timber: { map: "wood", tile: 1.5, color: "#8a6a50", rough: 0.68, bump: 2.2, stain: 0.7 },
  plank: { map: "wood", tile: 1.2, color: "#735641", rough: 0.5, bump: 1.2, wet: 0.5 },
  pine_board: { map: "wood", tile: 0.9, color: "#7a573c", rough: 0.62, bump: 1.8 },
  harbor_slate: { map: "concrete", tile: 1.7, color: "#4c505a", rough: 0.42, bump: 1.4, stain: 0.3, wet: 0.7 },
  /** Stone that the tide and the rain keep wet: flags, setts and quay walls. */
  wet_flag: { map: "peeling", tile: 2.3, color: "#5a4f45", rough: 0.44, bump: 4.5, wet: 0.55 },
  sett: { map: "concrete", tile: 1.1, color: "#68655f", rough: 0.36, bump: 1.8, wet: 1.5 },
  setts_far: { map: "setts", tile: 3, color: "#5e5b55", rough: 0.42, bump: 1.8, wet: 1 },
  granite: { map: "concrete", tile: 1.6, color: "#6f6757", rough: 0.66, bump: 2, stain: 0.75, wet: 0.6 },
  dark_stone: { map: "concrete", tile: 1.3, color: "#4b4742", rough: 0.6, bump: 2, wet: 0.5 },
  granite_dark: { map: "concrete", tile: 1.3, color: "#4d483d", rough: 0.6, bump: 2.2, stain: 0.8, wet: 0.7 },
  granite_moss: { map: "render", tile: 0.9, color: "#5a5538", rough: 0.75, bump: 2.6, stain: 0.6, wet: 0.5 },
  sett_dark: { map: "concrete", tile: 0.9, color: "#464440", rough: 0.4, bump: 2, wet: 1.5 },
  wet_flag_dark: { map: "peeling", tile: 1.5, color: "#463d34", rough: 0.4, bump: 4.5, wet: 0.55 },
  harbor_seam: { map: "render", tile: 0.7, color: "#3a3a20", rough: 0.9, bump: 2.4 },
  sand: { map: "render", tile: 2.4, color: "#625648", rough: 0.5, bump: 1.6, wet: 0.75, kind: "sand" },
  weed: { ...leaf, color: "#505322", rough: 0.42 },
  citrus_leaf: { map: "render", tile: 0.6, color: "#6c7030", rough: 0.4 },
  /** The old panes of the ferry shelter, with a lamp behind them. */
  milk_glass: { color: "#1c1a15", rough: 0.2, glow: 0.5 },
  blossom_white: { color: "#cfd0cc", rough: 0.7 },
};
