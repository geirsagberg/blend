import { expect, spyOn, test } from "bun:test";
import * as THREE from "three";
import { Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createBody } from "../../game/body/body";
import { Head } from "../../game/movement/camera";
import { type Player, STEP, createPlayer, step } from "../../game/movement/player";
import { replay } from "../../game/replay";
import { type Recording, createRecorder } from "../../game/report";
import { rope, ropeBoth } from "./tour";

const play = ({ start, length, createBot }: typeof rope, each: (p: Player, input: ReturnType<ReturnType<typeof createBot>>) => void) => {
  const p = createPlayer(new Vector3(...start));
  const bot = createBot();
  while (p.time < length) {
    const input = bot(p);
    each(p, input);
    step(p, input);
  }
  return p;
};

test("a report plays again exactly with the switches flipped in the middle of a bent swing", () => {
  const recorder = createRecorder();
  let bent = 0, steps = 0, straightened = 0;
  let recording: Recording | null = null, end: Player | null = null;
  // One moment of play, because the tour puts Pim elsewhere between its cuts.
  play(ropeBoth, (p, input) => {
    if (p.time < 3.5 || p.time > 5.8) return;
    const before = p.rope?.bends.length ?? 0;
    if (before) bent++;
    if (bent > 60 && bent < 90 || straightened) input.wrap = steps++ % 100 > 40;
    if (bent === 60) straightened++;
    recorder.note(p, input);
    recording = JSON.parse(JSON.stringify(recorder.recording()));
    end = JSON.parse(JSON.stringify(p));
  });
  expect(bent).toBeGreaterThan(60);
  // The last note has no step after it in `end`.
  recording!.inputs.at(-1)![0]--;
  const again = replay(recording!);
  expect(JSON.parse(JSON.stringify(again.position))).toEqual(end!.position);
  expect(JSON.parse(JSON.stringify(again.velocity))).toEqual(end!.velocity);
});

test("with both switches off the line never bends", () => {
  let most = 0;
  play(rope, (p) => (most = Math.max(most, p.rope?.bends.length ?? 0)));
  expect(most).toBe(0);
});

test("the drawn line runs through every bend to the hook without a gap", async () => {
  const models = spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async (url) => new GLTFLoader().parseAsync(await Bun.file(url).arrayBuffer(), ""));
  const textures = spyOn(THREE.TextureLoader.prototype, "load").mockImplementation((_, ready) => {
    const texture = new THREE.Texture<HTMLImageElement>();
    ready?.(texture);
    return texture;
  });
  const model = await createBody();
  models.mockRestore();
  textures.mockRestore();
  const cable = model.line[0] as THREE.InstancedMesh;
  const [eye, armsEye, head] = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new Head()];
  const p = createPlayer(new Vector3(...ropeBoth.start));
  const bot = ropeBoth.createBot();
  const segment = new THREE.Matrix4();
  let most = 0;
  while (p.time < 6) {
    step(p, bot(p));
    head.step(p, STEP);
    eye.position.copy(head.position);
    eye.rotation.set(p.pitch, p.yaw, head.roll, "YXZ");
    eye.fov = head.fov;
    eye.updateMatrixWorld();
    model.update(p, head, p.events, eye, armsEye, STEP, null);
    if (!p.rope?.bends.length || p.rope.age < p.rope.arrives + 0.05) continue;
    most = Math.max(most, p.rope.bends.length);
    const ends = Array.from({ length: cable.count }, (_, i) => {
      cable.getMatrixAt(i, segment);
      return [new Vector3(0, -0.5, 0).applyMatrix4(segment), new Vector3(0, 0.5, 0).applyMatrix4(segment)];
    });
    for (let i = 1; i < ends.length; i++) expect(ends[i][0].distanceTo(ends[i - 1][1])).toBeLessThan(0.001);
    for (const spot of [...p.rope.bends.map(({ point }) => point), p.rope.point]) expect(Math.min(...ends.map(([, end]) => end.distanceTo(spot)))).toBeLessThan(0.001);
  }
  expect(most).toBeGreaterThan(2);
});
