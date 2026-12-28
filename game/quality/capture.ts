import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { spots } from "./spots";

const names = process.argv.slice(2);
for (const name of names) if (!Object.hasOwn(spots, name)) throw new Error(`Unknown spot: ${name}`);

const folder = await mkdtemp(join(tmpdir(), "quality-"));
try {
  for (const name of names.length ? names : Object.keys(spots)) {
    console.log(name);
    const { stand, yaw, pitch, weather, at = 2 } = spots[name];
    await $`lockf -k /tmp/blend-capture.lock bun run capture --still ${at} --stand=${stand.join(",")} --yaw=${yaw} --pitch=${pitch} --weather ${weather} --size 1280x720 --out ${folder}`;
    await $`ffmpeg -loglevel error -y -i ${folder}/${at.toFixed(2)}.png -q:v 3 ${folder}/picture.jpg`;
    await Bun.write(join(import.meta.dir, "pictures", name + ".jpg"), Bun.file(join(folder, "picture.jpg")));
  }
} finally {
  await rm(folder, { recursive: true });
}
