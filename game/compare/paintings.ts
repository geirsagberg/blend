const repaints = ["Original", "Seedream 5.5", "Nano Banana 3", "FLUX 3.1", "Krea 3"];
const sunburst = ["GPT Image 2.5 Sunburst", "GPT Image 2.6 Sunburst"];

export const scenes = [
  { name: "Crosswind", original: "studies/crosswind", models: repaints, x: 0.70, y: 0.60 },
  { name: "Solar", original: "core/painted/solar", models: repaints, x: 0.33, y: 0.80 },
  { name: "Steam", original: "core/painted/steam", models: [...repaints, ...sunburst], x: 0.205, y: 0.40 },
  { name: "Between", original: "core/painted/between", models: repaints, x: 0.34, y: 0.59 },
  { name: "Graft Quay", models: [...repaints.slice(1), ...sunburst, "Codex"], x: 0.43, y: 0.46 },
];

export function painting(scene: typeof scenes[number], model: string) {
  const prefix = scene.original ? `repaints/${scene.name}-` : "graft-quay/";
  const path = model === "Original" ? scene.original : (prefix + model).toLowerCase().replaceAll(" ", "-");
  return `concepts/${path}.webp`;
}
