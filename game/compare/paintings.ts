const repaints = ["Original", "Seedream 5.5", "Nano Banana 3", "FLUX 3.1", "Krea 3"];
const sunburst25 = "GPT Image 2.5 Sunburst";
const sunburst26 = "GPT Image 2.6 Sunburst";

export const scenes = [
  { name: "Crosswind", original: "studies/crosswind", models: repaints, x: 0.70, y: 0.60 },
  { name: "Solar", original: "core/painted/solar", models: repaints, x: 0.33, y: 0.80 },
  { name: "Steam", original: "core/painted/steam", models: [...repaints, sunburst25, sunburst26], x: 0.205, y: 0.40 },
  { name: "Between", original: "core/painted/between", models: repaints, x: 0.34, y: 0.59 },
  {
    name: "Graft Quay",
    models: [...repaints.slice(1), "GPT Image 2.5 Flare", sunburst25, "GPT Image 2.6 Flare", sunburst26, "Codex"],
    x: 0.43, y: 0.46,
  },
];

export function painting(scene: typeof scenes[number], model: string) {
  const prefix = scene.original ? `repaints/${scene.name}-` : "graft-quay/";
  const path = model === "Original" ? scene.original : (prefix + model).toLowerCase().replaceAll(" ", "-");
  return `concepts/${path}.webp`;
}
