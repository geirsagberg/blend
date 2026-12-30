// What everything is made of. The names are the material names in the models and the surfaces in the level.
import { PLACES } from "../places";
import { type Surface, concrete, painted, cloth, woven, leaf } from "./surface";

/** What the city and more than one place are made of. */
export const COMMON: Record<string, Surface> = {
  // stone, concrete and brick
  terrace: { map: "paving", tile: 3, color: "#8f877b", rough: 0.8, stain: 0.5, trodden: true },
  wall: { ...concrete, color: "#8d877d" },
  concrete: { ...concrete, color: "#8b857b" },
  rail_cap: { map: "boards", tile: 2.4, color: "#4b463e", rough: 0.88, stain: 1 },
  concrete_dark: { ...concrete, color: "#5f5c59" },
  slab: { trodden: true, ...concrete, color: "#9a9286" },
  /** Concrete cast against rough boards, for whatever carries a load. */
  boards: { map: "boards", tile: 2.4, color: "#7f7a72", rough: 0.88, stain: 0.75 },
  /** The same concrete in the arches under the decks, where the marks follow the curve. */
  shuttered: { ...concrete, color: "#948d82", bump: 0.6, stain: 0.35, kind: "shuttered" },
  street: { map: "setts", tile: 2.6, color: "#55544f", rough: 0.62, bump: 1.2, trodden: true },
  /** Smooth flagstones where people walk the most. */
  flags: { map: "slabs", tile: 3.4, color: "#6b6a66", rough: 0.55, stain: 0.3, trodden: true },
  ground: { map: "setts", tile: 4, color: "#3c3e40", rough: 0.75, soaked: 0.5, trodden: true },
  ashlar: { map: "ashlar", tile: 2.2, color: "#8f8371", rough: 0.85, stain: 0.8 },
  /** Pale stone for copings and rims, worn smooth. */
  limestone: { map: "render", tile: 1.3, color: "#b3a68c", rough: 0.6, bump: 1.4, stain: 0.35 },
  /** Ash, clinker and coal dust, swept together. */
  cinders: { map: "render", tile: 0.35, color: "#2f2c2a", rough: 0.96, bump: 3 },
  sand_heap: { map: "render", tile: 0.6, color: "#5c4f3e", rough: 0.95, bump: 2 },
  soil: { map: "concrete", tile: 0.9, color: "#3a2c20", rough: 0.95, kind: "earth" },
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
  facade_plaster: { map: "peeling", tile: 2.6, color: "#85745f", rough: 0.88, stain: 0.75, kind: "facade" },
  estate: { ...concrete, color: "#7d766c", kind: "facade" },
  /** Scrub and thin soil on the valley sides. */
  hillside: { map: "cliff", tile: 20, color: "#5f5e5b", rough: 0.93, bump: 3, kind: "slope" },
  /** The hills around the valley: bare rock where they are steep, and thin soil, grass and scrub where they are not. */
  slope: { map: "cliff", tile: 20, color: "#5f5e5b", rough: 0.93, bump: 3, kind: "slope" },
  cliff: { map: "cliff", tile: 16, color: "#6d685f", rough: 0.92, bump: 2, stain: 0.4 },
  /** Walls laid by hand between the terraces on the hill. */
  drystone: { map: "ashlar", tile: 5.5, color: "#7d7360", rough: 0.92, bump: 1.6, stain: 0.3 },
  gravel: { map: "render", tile: 0.6, color: "#8a7f6c", rough: 0.95, kind: "stones" },
  roof_tiles: { map: "corrugated", tile: 2, color: "#7a5344", rough: 0.85, stain: 0.6 },
  hill_shutter: { map: "wood", tile: 0.7, color: "#4b5c48", rough: 0.75, stain: 0.3 },
  // metal
  steel: { map: "paint", tile: 1.1, color: "#34393d", rough: 0.5, metal: 0.35, rust: 0.5, stain: 0.3 },
  girder: { map: "paint", tile: 1.1, color: "#25464a", rough: 0.42, metal: 0.3, rust: 0.5, stain: 0.25 },
  /** Plates and bars with rows of rivets: painted green on the buildings, and nearly black in the shaft of the light well. */
  riveted_green: { map: "paint", tile: 1.1, color: "#3f5145", rough: 0.5, metal: 0.15, rust: 0.12, stain: 0.35, kind: "riveted" },
  riveted_iron: { map: "paint", tile: 1.1, color: "#403b37", rough: 0.52, metal: 0.25, rust: 0.2, stain: 0.3, kind: "riveted" },
  /** The fittings that hold the hangers under a deck, pale enough to show in its shade. */
  riveted_pale: { map: "paint", tile: 1.1, color: "#a3ad9c", rough: 0.55, metal: 0.05, rust: 0.12, stain: 0.35, kind: "riveted" },
  zinc: { map: "paint", tile: 1.8, color: "#8b9092", rough: 0.42, metal: 0.7, stain: 0.5 },
  grating: { map: "grate", tile: 0.5, color: "#504b45", rough: 0.6, metal: 0.5, bump: 1.6 },
  frame: { map: "paint", tile: 1.1, color: "#2b2f33", rough: 0.5, metal: 0.3, rust: 0.2 },
  rail: { map: "rust", tile: 0.8, color: "#a8793f", rough: 0.36, metal: 0.8 },
  brass: { map: "paint", tile: 0.7, color: "#9a7136", rough: 0.32, metal: 0.9 },
  /** The bolted rings of a main. Its age is in `FLANGE` in `paint.ts`. */
  flange: { map: "paint", tile: 0.7, color: "#9a7136", rough: 0.32, metal: 0.9 },
  livery: { ...painted, tile: 3, color: "#7a1a19", rough: 0.4, rust: 0.12 },
  livery_dark: { ...painted, tile: 3, color: "#3b1213", rough: 0.35, rust: 0.2 },
  livery_line: { ...painted, tile: 3, color: "#cbb994", rough: 0.35, rust: 0.1 },
  roof: { ...painted, tile: 2, color: "#5a5d5e", rough: 0.5, rust: 0.2, stain: 0.7 },
  corrugated: { map: "corrugated", tile: 2.7, color: "#5f6160", rough: 0.5, metal: 0.4, rust: 0.35 },
  /** White cups, bowls and pots. Hairlines run through the glaze. Pipes are `glazed`. */
  ceramic: { map: "craze", tile: 0.13, color: "#c3beb2", rough: 0.16, bump: 0.15 },
  /** The printed faces of gauges, behind glass. `dial` in `models/steam.py` lays them out. */
  dial: { map: "dial", color: "#ffffff", kind: "baked" },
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
  solar: { color: "#bd9a68", rough: 0.2, kind: "petal", sail: true },
  // the railway. What is laid repeats every 3 m, like the rings of a tunnel.
  tunnel_brick: { map: "brick", tile: 1.5, color: "#80604f", rough: 0.84, bump: 1.3, stain: 0.55, laid: true },
  tunnel_stone: { map: "ashlar", tile: 3, color: "#857b6a", rough: 0.86, bump: 1.4, stain: 0.7, laid: true },
  tunnel_block: { map: "render", tile: 1.3, color: "#8f8572", rough: 0.8, bump: 1.5, stain: 0.6 },
  tunnel_walk: { map: "slabs", tile: 3, color: "#66645e", rough: 0.75, stain: 0.3 },
  tunnel_plate: { map: "paint", tile: 1.2, color: "#454a49", rough: 0.55, metal: 0.4, rust: 0.7, stain: 0.5 },
  /** The main has hung in the smoke of the old trains, and nobody polishes its collars down here. */
  tunnel_main: { map: "peeling", tile: 0.9, color: "#6f685a", rough: 0.78, bump: 0.8 },
  tunnel_collar: { map: "paint", tile: 0.5, color: "#6b4c28", rough: 0.6, metal: 0.5, rust: 0.8, stain: 0.7 },
  tunnel_lime: { map: "render", tile: 2.2, color: "#b3ab98", rough: 0.92, stain: 0.6 },
  /** Each is one plank of the texture, which its model lays along it. `PLANK_TILE` in `models/railway.py` is this `tile`. */
  sleeper: { map: "wood", tile: 2.3, laid: true, color: "#4d4238", rough: 0.9, bump: 1.8, stain: 0.3 },
  sleeper_iron: { map: "rust", tile: 0.7, color: "#4a392f", rough: 0.75, metal: 0.4 },
  ballast: { map: "render", tile: 0.8, color: "#5d5850", rough: 0.95, kind: "stones" },
  /** The sky at the top of an air shaft. */
  daylight: { color: "#b9d2df", glow: 1.6 },
  // the trains
  /** Many coats of varnished red, with dust from the brakes thrown up from below. */
  coach: { map: "paint", tile: 1.9, color: "#76110f", rough: 0.3, bump: 0.45, stain: 0.35, kind: "coach" },
  coach_dark: { map: "paint", tile: 1.9, color: "#2b0b0c", rough: 0.34, bump: 0.5, stain: 0.3, kind: "coach" },
  coach_line: { map: "paint", tile: 1.9, color: "#c9b286", rough: 0.34, bump: 0.4, stain: 0.35, kind: "coach" },
  coach_roof: { map: "paint", tile: 1.6, color: "#4c5052", rough: 0.46, metal: 0.25, bump: 0.8, stain: 0.5, kind: "coach" },
  coach_mask: { map: "paint", tile: 1.9, color: "#0d0e10", rough: 0.24, bump: 0.3, kind: "coach" },
  coach_metal: { map: "paint", tile: 0.9, color: "#8c9091", rough: 0.36, metal: 0.75, bump: 0.6, stain: 0.35, kind: "coach" },
  coach_trim: { map: "paint", tile: 0.8, color: "#a3a7a6", rough: 0.3, metal: 0.8, bump: 0.4 },
  coach_seal: { map: "rubber", tile: 0.6, color: "#141516", rough: 0.72 },
  coach_under: { map: "paint", tile: 0.9, color: "#1f2022", rough: 0.68, metal: 0.25, bump: 1.4, rust: 0.12, kind: "coach" },
  /** Running steel, polished by the rails. */
  coach_tire: { map: "paint", tile: 0.5, color: "#8b8984", rough: 0.32, metal: 0.85, bump: 0.6 },
  coach_walk: { map: "wood", tile: 0.9, color: "#4c4339", rough: 0.8, bump: 1.6, stain: 0.4 },
  /** What stands inside glows with the light of the ceiling. */
  coach_wall: { map: "render", tile: 1.4, color: "#c59a63", rough: 0.5, bump: 0.2, glow: 0.42 },
  coach_panel: { map: "wood", tile: 0.8, color: "#6e4426", rough: 0.32, bump: 0.6, glow: 0.2 },
  coach_floor: { map: "wood", tile: 1.1, color: "#4b382a", rough: 0.5, glow: 0.12 },
  coach_seat: { map: "leather", tile: 0.3, color: "#4a2517", rough: 0.42, bump: 1.2, glow: 0.12 },
  coach_rider: { color: "#1a1417", rough: 0.9 },
  coach_cab: { map: "paint", tile: 1.2, color: "#2a2622", rough: 0.6 },
  coach_wind: { color: "#0b0e10", rough: 0.1 },
  coach_mirror: { color: "#e6e2d6", rough: 0.12, metal: 1 },
  cells: { color: "#0c1428", rough: 0.1, metal: 0.1, kind: "cells" },
  headlamp: { color: "#fff0cf", glow: 26 },
  tail_lamp: { color: "#ff1c0c", glow: 12 },
  sign: { color: "#ffbf62", glow: 5 },
  // wood, cloth and leaves
  door_red: { ...painted, color: "#934338" },
  door_green: { ...painted, color: "#386959" },
  door_tar: { ...painted, color: "#48474a" },
  door_gray: { map: "wood", tile: 0.9, color: "#897f70", rough: 0.72, stain: 0.4 },
  wood: { map: "wood", tile: 1.6, color: "#5b4636", rough: 0.75 },
  trunk: { map: "wood", tile: 0.9, color: "#4a4038", rough: 0.92 },
  turf: { color: "#66702f", rough: 0.9, kind: "grass" },
  /** Matte, since all of its leaves are lit as if they lay flat. */
  herb: { color: "#5d7626", rough: 0.9, kind: "blade" },
  straw: { color: "#7b7036", rough: 0.94, kind: "grass" },
  pine: { ...leaf, color: "#43552f" },
  leaf: { ...leaf, color: "#66773a" },
  /** Foliage seen from afar, in billows. */
  canopy: { color: "#6e7430", rough: 0.85, kind: "canopy" },
  canopy_dark: { color: "#4b562b", rough: 0.85, kind: "canopy" },
  canopy_dry: { color: "#7b7436", rough: 0.9, kind: "canopy" },
  canopy_pink: { color: "#a3617a", rough: 0.85, kind: "canopy" },
  orange: { map: "render", tile: 0.16, color: "#c8701c", rough: 0.72, bump: 0.5 },
  blossom: { ...leaf, color: "#8a5560" },
  awning: { ...cloth, color: "#8e2f2c" },
  awning_gold: { ...cloth, color: "#b0823f" },
  coral: { ...cloth, color: "#a65a42" },
  purple: { ...cloth, color: "#4a3a56" },
  teal_cloth: { ...cloth, color: "#3f6d6b" },
  cream: { ...cloth, color: "#b9ae98" },
  // Pim and Pom
  skin: { map: "leather", tile: 0.045, color: "#b27a58", rough: 0.6, bump: 0.32 },
  skin_dark: { color: "#7a4d3a", rough: 0.55 },
  nail: { color: "#c49273", rough: 0.35 },
  burlap: { map: "cloth", tile: 0.11, color: "#786446", rough: 0.95, bump: 1.1, stain: 0.3 },
  jacket: { ...woven, color: "#33313a" },
  trousers: { ...woven, color: "#3f434d" },
  indigo: { ...woven, color: "#2c3057" },
  harlequin: { ...cloth, tile: 0.35, color: "#ffffff", kind: "harlequin" },
  glove: { map: "leather", tile: 0.11, color: "#2b2729", rough: 0.74, bump: 1.6 },
  glove_light: { map: "leather", tile: 0.11, color: "#4f474a", rough: 0.7, bump: 1.6 },
  ink: { color: "#17151b", rough: 0.6 },
  gull: { color: "#b9b6ad", rough: 0.8 },
  gull_back: { color: "#6d757c", rough: 0.75 },
  gull_bill: { color: "#a87b22", rough: 0.5 },
  mask: { map: "render", tile: 0.2, color: "#ddd3c0", rough: 0.35, bump: 0.2 },
  brow: { color: "#2a3fae", rough: 0.45 },
  iris: { color: "#8a5426", rough: 0.1 },
  mouth: { color: "#6b1c2a", rough: 0.35 },
  cable: { map: "cloth", tile: 0.08, color: "#2b2b2e", rough: 0.5, metal: 0.4 },
  /** Posters, numbers, stains, drains and patches, cut out of one sheet of 4 by 4 painted by Astra. */
  mark: { map: "marks", color: "#ffffff", rough: 0.8, kind: "mark" },
  // the old streets
  brick_soot: { map: "brick", tile: 1.6, color: "#392a28", rough: 0.4, bump: 1.4, stain: 1 },
  ashlar_wet: { map: "ashlar", tile: 3.1, color: "#8a877c", rough: 0.55, stain: 0.8 },
  brick_pale: { map: "brick", tile: 1.6, color: "#a8957a", rough: 0.8, bump: 1.2, stain: 0.6 },
  setts_dark: { map: "setts", tile: 2.6, color: "#2f3335", rough: 0.55, bump: 1.2, trodden: true },
  timber: { map: "wood", tile: 1.1, color: "#262322", rough: 0.36, bump: 1.8, stain: 0.7 },
  oak: { map: "wood", tile: 0.7, color: "#33271f", rough: 0.26, bump: 2.2, stain: 0.5 },
  iron: { map: "paint", tile: 0.9, color: "#303437", rough: 0.3, metal: 0.3, bump: 2, rust: 0.3 },
  /** The ring around a tall chimney: plain iron, which lights up like a rail while Pom looks at it. */
  ring_iron: { map: "paint", tile: 0.9, color: "#303437", rough: 0.3, metal: 0.3, bump: 2, rust: 0.3 },
  shutter: { map: "paint", tile: 0.9, color: "#5b5248", rough: 0.32, metal: 0.35, stain: 0.5 },
  /** The glaze of the old main has crazed and grayed, and its collars are kept bright. */
  glazed: { map: "crackle", tile: 0.48, color: "#b1aa9c", rough: 0.24, bump: 0.23 },
  collar: { map: "paint", tile: 0.7, color: "#a9762f", rough: 0.32, metal: 0.6, stain: 0.75 },
  canvas_red: { map: "canvas", tile: 2.2, color: "#682224", rough: 0.86, bump: 0.22, stain: 0.3, kind: "canvas" },
  canvas_moss: { map: "canvas", tile: 2.2, color: "#434d2c", rough: 0.86, bump: 0.22, stain: 0.3, kind: "canvas" },
  canvas_ochre: { map: "canvas", tile: 2.2, color: "#9c712c", rough: 0.86, bump: 0.22, stain: 0.3, kind: "canvas" },
  canvas_slate: { map: "canvas", tile: 2.2, color: "#2c3f4a", rough: 0.86, bump: 0.22, stain: 0.3, kind: "canvas" },
  /** Weathered stall carpentry, crates, wares and merchant tools. */
  stall_wood: { map: "wood", tile: 1.1, color: "#5e4937", rough: 0.68, bump: 1.6, stain: 0.55 },
  stall_frame: { map: "wood", tile: 0.9, color: "#443428", rough: 0.6, bump: 1.8, stain: 0.6 },
  stall_pale: { map: "wood", tile: 1.0, color: "#6e5a44", rough: 0.72, bump: 1.4, stain: 0.35 },
  citrus_lemon: { color: "#d4b434", rough: 0.45 },
  greens_pale: { color: "#7c9442", rough: 0.62 },
  fish_silver: { map: "paint", tile: 0.4, color: "#8da2ab", rough: 0.16, metal: 0.65, bump: 0.3 },
  ice_bed: { map: "crackle", tile: 0.7, color: "#b6ced6", rough: 0.14, bump: 0.8 },
  bread_crust: { map: "render", tile: 0.5, color: "#b57b3c", rough: 0.85, bump: 1.5 },
  chalk_slate: { map: "concrete", tile: 0.8, color: "#282c30", rough: 0.82, bump: 0.4 },
  paper_wrap: { map: "render", tile: 0.6, color: "#c2a87c", rough: 0.9, bump: 0.3 },
  glass_amber: { color: "#d68c2e", rough: 0.08, metal: 0.15, glow: 0.22 },
  glass_green: { color: "#2e6b54", rough: 0.08, metal: 0.2 },
  lantern: { color: "#ffb84c", glow: 2.6 },
  amber_dim: { color: "#b8741e", rough: 0.15, glow: 0.8 },
  /** The light inside a train, seen through its windows. */
  carriage: { color: "#ff8f2e", glow: 2.8 },
  /** Walls inside a train, bright with that light. */
  lining: { color: "#a8652f", rough: 0.7, glow: 0.42 },
  /** Dark glass with nobody home. */
  night: { color: "#0e1517", rough: 0.12 },
  // the houses of the lower city, painted in `houses.ts`
  house: { map: "brick", tile: 1.6, color: "#ffffff", rough: 0.8, stain: 0.3, kind: "house" },
  slates: { map: "concrete", tile: 1.9, color: "#ffffff", rough: 0.45, bump: 0.7, kind: "slates" },
  pavement: { map: "slabs", tile: 3.4, color: "#4b4b49", rough: 0.5, bump: 1.3, stain: 0.3, soaked: 0.45, trodden: true },
  kerb: { trodden: true, map: "concrete", tile: 1.7, color: "#5f5c54", rough: 0.55, bump: 1.6, soaked: 0.45 },
  brick_house: { map: "brick", tile: 1.6, color: "#563b33", rough: 0.75, bump: 1.2, stain: 0.8 },
  brick_blue: { map: "brick", tile: 1.6, color: "#3c3d3f", rough: 0.7, bump: 1.2, stain: 0.8 },
  brick_tan: { map: "brick", tile: 1.6, color: "#574938", rough: 0.78, bump: 1.2, stain: 0.9 },
  stone_house: { map: "ashlar", tile: 2.2, color: "#5a5850", rough: 0.6, stain: 0.8 },
  house_coping: { map: "concrete", tile: 1.7, color: "#777469", rough: 0.5, stain: 0.6 },
  lead: { map: "paint", tile: 1.8, color: "#4a4f55", rough: 0.38, metal: 0.4, stain: 0.4 },
  /** Sheets of lead on a level roof, with the wear of whoever works there. */
  leads: { map: "concrete", tile: 2.3, color: "#6b6f73", rough: 0.5, metal: 0.3, bump: 0.35, trodden: true, kind: "leads" },
  /** Glass over a room with its lamps on, and over one that is dark. */
  rooflight: { color: "#14181a", rough: 0.1, glow: 1, kind: "rooflight" },
  rooflight_dark: { color: "#14181a", rough: 0.1, glow: 0.05, kind: "rooflight" },
  /** Reflective glass on pitched house skylights, without a drawn room behind it. */
  roof_glass: { color: "#14181a", rough: 0.08, glow: 0.09, kind: "roofGlass" },
  roof_glass_dark: { color: "#14181a", rough: 0.08, glow: 0, kind: "roofGlass" },
  skylight: { color: "#d07f28", rough: 0.15, glow: 0.7 },
  /** Chimney pots, black with soot at the top. */
  clay: { map: "render", tile: 0.9, color: "#6d4231", rough: 0.85, bump: 1.4, stain: 1 },
  // what floats
  /** The hollow of a lid, lit by the steam under it. */
  lid_hollow: { ...painted, tile: 1.6, color: "#6a564a", rough: 0.6, metal: 0, rust: 0.4, stain: 0.6, glow: 0.12 },
  /** Roofing felt in lapped strips, gone over with tar. */
  felt: { map: "render", tile: 1.3, color: "#35322f", rough: 0.78, bump: 0.8, soaked: 0.3, trodden: true, kind: "felt" },
  /** Canvas under many coats of tar, each patch from its own barrel. */
  tar: { map: "cloth", tile: 1.8, color: "#2b2521", rough: 0.62, bump: 0.7, stain: 0.7 },
  tar_red: { map: "cloth", tile: 1.8, color: "#5a2a22", rough: 0.66, bump: 0.7, stain: 0.7 },
  tar_pale: { map: "cloth", tile: 1.8, color: "#4c4036", rough: 0.7, bump: 0.7, stain: 0.7 },
  /** Thin cloth in the sun, which glows through. */
  sailcloth: { ...cloth, color: "#d8c7a0", stain: 0.25, glow: 0.3 },
  sail_patch: { ...cloth, color: "#b98a46", stain: 0.25, glow: 0.3 },
  /** The mirror over Market Street. */
  sun_glass: { color: "#cfe6e0", rough: 0.06, metal: 1, glow: 0.08, kind: "panes" },
  verdigris: { ...painted, tile: 1.6, color: "#47594f", rough: 0.5, metal: 0.3, rust: 0.55, stain: 0.6 },
  copper_worn: { map: "paint", tile: 1.2, color: "#8f5234", rough: 0.3, metal: 0.75, stain: 0.4 },
  comb_wire: { color: "#a9b3ad", rough: 0.35, metal: 0.2, kind: "wires" },
  // what several places share
  flagged: { map: "concrete", tile: 3.1, color: "#585c60", rough: 0.4, bump: 0.8, soaked: 0.55, kind: "blocks", trodden: true },
  /** Steel under many coats of blue-gray paint, worn at the edges. */
  riveted: { ...painted, tile: 1.6, color: "#3e464b", rough: 0.62, metal: 0.05, rust: 0.12, stain: 0.45 },
  /** Railings, lamps and hinges at the homes on the hills, rusting through their paint. */
  homes_iron: { ...painted, tile: 0.8, color: "#3d332e", rough: 0.5, metal: 0.3, rust: 0.55 },
  /** Red canvas that has faded in the sun. */
  canvas: { ...cloth, color: "#6e2d2f" },
  copper: { ...painted, tile: 2.2, color: "#4d6661", rough: 0.55, rust: 0, stain: 0.8 },
  /** The lit wall at the back of a room. */
  parlor: { color: "#f29a3e", glow: 1.5, kind: "parlor" },
  linen: { ...cloth, color: "#b3a893" },
  sheet_red: { ...cloth, color: "#74190b" },
  rope: { map: "cloth", tile: 0.05, color: "#9c8460", rough: 0.9 },
  sea: { color: "#0c2c38", rough: 0.12, kind: "sea" },
  orchards_steel: { map: "paint", tile: 1.1, color: "#8c867c", rough: 0.5, metal: 0.25, rust: 0.4, stain: 0.4 },
  /** Rails and the grooves of wheels, kept bright by use. */
  orchards_track: { map: "paint", tile: 0.8, color: "#85786a", rough: 0.4, metal: 0.35, rust: 0.3 },
  net: { color: "#2f3a36", rough: 0.8, kind: "net" },
  teal: { color: "#1f6f70", rough: 0.06, kind: "pool" },
  soot: { map: "paint", tile: 1.4, color: "#26231f", rough: 0.6, metal: 0.2, rust: 0.35, stain: 0.6 },
  harbor_timber: { map: "wood", tile: 1.5, color: "#694c39", rough: 0.68, bump: 2.2, stain: 0.7 },
  ship_deck: { map: "wood", tile: 1.2, color: "#7a5a42", rough: 0.6, soaked: 0.5, kind: "deck" },
  plank: { map: "wood", tile: 1.2, color: "#856a52", rough: 0.5, bump: 1.2, soaked: 0.5 },
  pine_board: { map: "wood", tile: 0.9, color: "#7d614c", rough: 0.62, bump: 1.8 },
  sand: { map: "render", tile: 2.4, color: "#6f6254", rough: 0.5, bump: 1.6, soaked: 0.75, kind: "sand" },
  // people, and what they carry
  polished: { map: "paint", tile: 0.4, color: "#a8a49b", rough: 0.4, metal: 0.55, rust: 0.12 },
  crystal: { color: "#b9ccd6", rough: 0.05, metal: 0.35, glow: 0.12 },
  bellflower: { color: "#e8d3a4", rough: 0.3, glow: 1.5 },
  ...Object.fromEntries(["walker", "keeper", "stoker", "striker", "bather", "docker", "ama", "halibut", "oma", "boilerman", "driver", "rigger"].map((who) => [`person-${who}`, { map: `person-${who}`, color: "#ffffff", kind: "baked" as const }])),
};

export const SURFACES: Record<string, Surface> = Object.assign({}, COMMON, ...PLACES.map(({ surfaces }) => surfaces));

/** Whether a surface is one that Pom holds, and so catches the light while Pom looks at it. */
export const lures = (surface: string) => surface === "rail" || surface === "ring_iron";

/** Whether a surface gives light of its own. */
export const glows = (surface: string) => !!SURFACES[surface]?.glow;
