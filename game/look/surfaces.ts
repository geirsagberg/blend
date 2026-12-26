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
  /** Light of its own. */
  glow?: number;
  /** A surface with a pattern of its own, drawn in `paint.ts`. */
  kind?: "room" | "facade" | "petal" | "pitch" | "water" | "harlequin" | "leaf" | "pool" | "hall" | "net" | "mark" | "stucco" | "lamplit" | "paved" | "formed" | "slope" | "canopy";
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
  /** The homes among the woods are lime-washed, each in its own color, and stand out from afar. */
  hill_wall: { map: "peeling", tile: 3, color: "#c2b294", rough: 0.88, stain: 0.35, kind: "stucco" },
  render: { map: "render", tile: 3.2, color: "#9b9184", rough: 0.9, stain: 0.8 },
  facade: { map: "brick", tile: 1.6, color: "#6b5047", rough: 0.85, stain: 0.6, kind: "facade" },
  facade_ochre: { map: "brick", tile: 1.6, color: "#7d633f", rough: 0.85, stain: 0.7, kind: "facade" },
  facade_plaster: { map: "peeling", tile: 2.6, color: "#85745f", rough: 0.88, stain: 0.75, kind: "facade" },
  estate: { ...concrete, color: "#7d766c", kind: "facade" },
  /** Scrub and thin soil on the valley sides. */
  hillside: { map: "render", tile: 5, color: "#474a2a", rough: 0.95, bump: 2, stain: 0.6 },
  /** The hills around the valley: bare rock where they are steep, and thin soil, grass and scrub where they are not. */
  slope: { map: "cliff", tile: 20, color: "#5f5e5b", rough: 0.93, bump: 3, kind: "slope" },
  cliff: { map: "cliff", tile: 16, color: "#6d685f", rough: 0.92, bump: 2, stain: 0.4 },
  /** Walls laid by hand between the terraces on the hill. */
  drystone: { map: "ashlar", tile: 5.5, color: "#7d7360", rough: 0.92, bump: 1.6, stain: 0.3 },
  gravel: { map: "render", tile: 2, color: "#8a7f6c", rough: 0.95 },
  rock: { ...concrete, tile: 9, color: "#5a5752", bump: 1.6 },
  roof_tiles: { map: "corrugated", tile: 2, color: "#7a5344", rough: 0.85, stain: 0.6 },
  hill_shutter: { map: "wood", tile: 0.7, color: "#4b5c48", rough: 0.75, stain: 0.3 },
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
  /** Foliage seen from afar, in billows. */
  canopy: { color: "#6e7430", rough: 0.85, kind: "canopy" },
  canopy_dark: { color: "#4b562b", rough: 0.85, kind: "canopy" },
  canopy_dry: { color: "#7b7436", rough: 0.9, kind: "canopy" },
  canopy_pink: { color: "#a3617a", rough: 0.85, kind: "canopy" },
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
  // market street
  brick_soot: { map: "brick", tile: 1.6, color: "#392a28", rough: 0.4, bump: 1.4, stain: 1 },
  stone_dark: { map: "ashlar", tile: 2.2, color: "#4f5150", rough: 0.6, stain: 0.8 },
  ashlar_wet: { map: "ashlar", tile: 3.1, color: "#8a877c", rough: 0.55, stain: 0.8 },
  /** Riven slates, laid one by one. */
  slate: { map: "concrete", tile: 1.9, color: "#363d42", rough: 0.42, bump: 1.1 },
  slate_pale: { map: "concrete", tile: 1.9, color: "#4a5155", rough: 0.36, bump: 1.1 },
  setts_dark: { map: "setts", tile: 2.6, color: "#2f3335", rough: 0.55, bump: 1.2 },
  shingle: { map: "corrugated", tile: 1.7, color: "#333b40", rough: 0.4, metal: 0.2, stain: 0.5 },
  timber: { map: "wood", tile: 1.1, color: "#262322", rough: 0.36, bump: 1.8, stain: 0.7 },
  oak: { map: "wood", tile: 0.7, color: "#33271f", rough: 0.26, bump: 2.2, stain: 0.5 },
  /** Where hands and elbows have rubbed it pale. */
  oak_worn: { map: "wood", tile: 0.7, color: "#7d6146", rough: 0.24, bump: 1.6 },
  iron: { map: "paint", tile: 0.9, color: "#303437", rough: 0.3, metal: 0.3, bump: 2, rust: 0.3 },
  shutter: { map: "paint", tile: 0.9, color: "#5b5248", rough: 0.32, metal: 0.35, stain: 0.5 },
  pewter: { map: "paint", tile: 0.6, color: "#b8b0a2", rough: 0.3, metal: 0.25 },
  /** The glaze of the old main has crazed and grayed, and its collars are kept bright. */
  glazed: { map: "crackle", tile: 1.7, color: "#8d877c", rough: 0.2, bump: 0.9, stain: 1 },
  collar: { map: "paint", tile: 0.7, color: "#c48a38", rough: 0.24, metal: 0.6, stain: 0.3 },
  /** Wet canvas glistens, and lamps under it shine through a little. */
  canvas_gold: { map: "canvas", tile: 2.6, color: "#74501e", rough: 0.22, bump: 0.6, stain: 0.9, glow: 0.02 },
  canvas_wine: { map: "canvas", tile: 2.6, color: "#451f2c", rough: 0.32, bump: 0.4, stain: 0.5 },
  canvas_red: { map: "canvas", tile: 2.6, color: "#5a1c20", rough: 0.32, bump: 0.4, stain: 0.5 },
  canvas_cream: { map: "canvas", tile: 2.6, color: "#94835a", rough: 0.34, bump: 0.4, stain: 0.7, glow: 0.03 },
  canvas_moss: { map: "canvas", tile: 2.6, color: "#434831", rough: 0.36, bump: 0.4, stain: 0.5 },
  lantern: { color: "#ffb84c", glow: 2.6 },
  /** A lit wall behind a shop window. */
  hearth: { color: "#d08a2a", glow: 0.85 },
  amber: { color: "#e09022", rough: 0.15, glow: 1.15 },
  amber_dim: { color: "#b8741e", rough: 0.15, glow: 0.8 },
  /** The light inside a train, seen through its windows. */
  carriage: { color: "#ff8f2e", glow: 2.8 },
  /** Dark glass with nobody home. */
  night: { color: "#0e1517", rough: 0.12 },
  greens: { color: "#4c6b2c", rough: 0.6 },
  apple: { color: "#9c2f1c", rough: 0.4 },
  // places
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
  foliage: { color: "#64801f", rough: 0.6 },
  foliage_dark: { color: "#1f2c0c", rough: 0.7 },
  foliage_gold: { color: "#b8b030", rough: 0.55 },
  pond: { color: "#1a2422", rough: 0.07, metal: 0.1 },
  fall: { color: "#c9c8d6", rough: 0.25 },
  bulb: { color: "#ff7414", glow: 2.8 },
  petal_white: { color: "#f6ead4", rough: 0.9, glow: 0.05 },
  petal_violet: { color: "#6f5b8c", rough: 0.8 },
  petal_pink: { color: "#a35a6e", rough: 0.8 },
  tomato: { color: "#b52a12", rough: 0.25 },
  linen: { ...cloth, color: "#b3a893" },
  sheet_red: { ...cloth, color: "#74190b" },
  rope: { map: "cloth", tile: 0.05, color: "#9c8460", rough: 0.9 },
  peg: { color: "#a97f4c", rough: 0.8 },
  /** What is in a room, lit by its own lamps. */
  room_wall: { map: "render", tile: 1.4, color: "#96632c", rough: 0.9, kind: "lamplit" },
  room_wood: { map: "wood", tile: 1.1, color: "#5a3019", rough: 0.6, kind: "lamplit" },
  room_cloth: { ...cloth, color: "#cdb48c", kind: "lamplit" },
  room_leaf: { color: "#a89a34", rough: 0.6, kind: "lamplit" },
  room_dark: { color: "#24140e", rough: 0.6, kind: "lamplit" },
  net: { color: "#2f3a36", rough: 0.8, kind: "net" },
  pitch: { color: "#4a5b3a", rough: 0.95, kind: "pitch" },
  teal: { color: "#1f6f70", rough: 0.06, kind: "pool" },
  water: { color: "#1b2c30", rough: 0.08, kind: "water" },
};
