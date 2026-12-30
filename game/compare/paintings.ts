const studied = ["Original", "Seedream 5.5", "Nano Banana 3", "FLUX 3.1", "Krea 3"];
const sunburst25 = "GPT Image 2.5 Sunburst";
const sunburst26 = "GPT Image 2.6 Sunburst";
const repainted = ["Original", "Seedream 5.5"];

/** `painting` is the concept painting in `concepts/`, made by `live`. The other versions lie in `repaints/`. */
type Scene = { name: string; painting?: string; live?: string; models: string[]; x?: number; y?: number };

export const scenes: Scene[] = [
  { name: "Crosswind", painting: "studies/crosswind", models: studied, x: 0.70, y: 0.60 },
  { name: "Solar", painting: "core/painted/solar", models: studied, x: 0.33, y: 0.80 },
  { name: "Steam", painting: "core/painted/steam", models: [...studied, sunburst25, sunburst26], x: 0.205, y: 0.40 },
  { name: "Between", painting: "core/painted/between", models: studied, x: 0.34, y: 0.59 },
  {
    name: "Graft Quay",
    models: [...studied.slice(1), "GPT Image 2.5 Flare", sunburst25, "GPT Image 2.6 Flare", sunburst26, "Codex"],
    x: 0.43, y: 0.46,
  },
  ...[
    ["Swing", "core/painted/swing"],
    ["Deep end", "core/painted/deep-end"],
    ["Last ferry", "core/painted/last-ferry"],
    ["Orchard line", "core/painted/orchard-line"],
    ["Fan bridge", "core/painted/fan-bridge"],
    ["Pressure", "studies/pressure"],
    ["Salt road", "core/painted/salt-road"],
    ["Spillway", "core/painted/spillway"],
    ["Rainbow estate", "rainbow-estate"],
    ["First swing", "first-swing"],
    ["Neon rain", "neon-rain"],
    ["Pim and Pom", "pim-and-pom"],
    ["Rooftops", "rooftops"],
    ["Saltcourt", "saltcourt"],
    ["Solar and steam", "solar-and-steam"],
    ["One for the road", "studies/handover"],
    ["Last ferry study", "studies/last-ferry"],
    ["Orchard line study", "studies/orchard"],
    ["Salt road study", "studies/salt-road"],
    ["Seam", "studies/seam"],
    ["Spillway study", "studies/spillway"],
    ["Underwater", "studies/underwater"],
    ["Encore", "studies/encore"],
    ["Harbor from the line", "places/harbor/from-the-line"],
    ["Harbor landing", "places/harbor/landing"],
    ["Harbor quay", "places/harbor/quay"],
    ["Market soup counter", "places/market-street/eye"],
    ["Market service walk", "places/market-street/wide"],
    ["Orchards loading bay", "places/orchards/eye"],
    ["Orchards across the gap", "places/orchards/wide"],
    ["Weir crest", "places/weir/crest"],
    ["Weir from the pier", "places/weir/from-the-pier"],
    ["Baths under the pool", "places/baths/eye"],
    ["Baths from afar", "places/baths/wide"],
    ["Fan works catwalk", "places/fan-works/catwalk"],
    ["Fan works mouth", "places/fan-works/mouth"],
  ].map(([name, painting]) => ({ name, painting, models: repainted })),
  { name: "Train", painting: "train", models: [...repainted, "Seedream 5.5 level gaze"] },
  { name: "Dawn", painting: "dawn", live: "Original", models: repainted },
];

export function slug(name: string) {
  return name.toLowerCase().replaceAll(" ", "-");
}

export function painting(scene: Scene, model: string) {
  if (!scene.painting) return `concepts/graft-quay/${slug(model)}.webp`;
  if (model === (scene.live ?? "Seedream 5.5")) return `concepts/${scene.painting}.webp`;
  return `concepts/repaints/${slug(scene.name)}-${slug(model)}.webp`;
}
