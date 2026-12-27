import { models, painting, scenes } from "./paintings";

for (const scene of scenes) {
  for (const model of [undefined, ...models]) {
    const path = painting(scene, model);
    await Bun.write(`dist/${path}`, Bun.file(path));
  }
}
