// Starts fetching compressed model packs, texture packs and binary tables as soon as the cover appears,
// overlapping network transfer, gzip decompression and AVIF decoding with city layout and world building.
declare const __PACKED__: boolean | undefined;
export const PACKED = typeof __PACKED__ !== "undefined" && __PACKED__;

export const PACK_COUNT = 6;
export const TEXTURE_PACK_COUNT = 2;

const modelEntries = new Map<string, ArrayBuffer>();
const modelWaiters = new Map<string, ((buf: ArrayBuffer | null) => void)[]>();
const texEntries = new Map<string, Promise<ImageBitmap>>();
const texWaiters = new Map<string, ((bmp: ImageBitmap | null) => void)[]>();
const fetched = new Map<string, Promise<Response>>();
let started = false;
let modelsDone = false;
let deferredStarted = false;
let deferredDone = false;
let modelsAvailable = true;
let texturesDone = false;
let texturesAvailable = true;

function settleModel(name: string, buf: ArrayBuffer | null) {
  const list = modelWaiters.get(name);
  if (!list) return;
  modelWaiters.delete(name);
  for (const resolve of list) resolve(buf);
}

function settleTex(name: string, bmp: Promise<ImageBitmap> | null) {
  const list = texWaiters.get(name);
  if (!list) return;
  texWaiters.delete(name);
  if (!bmp) {
    for (const resolve of list) resolve(null);
    return;
  }
  bmp.then(
    (img) => { for (const resolve of list) resolve(img); },
    () => { for (const resolve of list) resolve(null); },
  );
}

function finishModels(allDone: boolean) {
  if (allDone) deferredDone = true;
  else modelsDone = true;
  if (!allDone && modelsAvailable) return;
  for (const [name, list] of modelWaiters) {
    const hit = modelEntries.get(name) ?? null;
    for (const resolve of list) resolve(hit);
  }
  modelWaiters.clear();
}

function finishTextures() {
  texturesDone = true;
  for (const [name, list] of texWaiters) {
    const hit = texEntries.get(name) ?? null;
    if (!hit) {
      for (const resolve of list) resolve(null);
    } else {
      hit.then(
        (img) => { for (const resolve of list) resolve(img); },
        () => { for (const resolve of list) resolve(null); },
      );
    }
  }
  texWaiters.clear();
}

async function unpackModelStream(url: string, checkAvailable: boolean) {
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    if (checkAvailable) modelsAvailable = false;
    return;
  }
  const buffer = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const headerLen = new DataView(buffer).getUint32(0, true);
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLen))) as [string, number][];
  let offset = 4 + Math.ceil(headerLen / 4) * 4;
  for (let i = 0; i < manifest.length; i++) {
    const [name, length] = manifest[i];
    const slice = buffer.slice(offset, offset + length);
    modelEntries.set(name, slice);
    settleModel(name, slice);
    offset += length;
  }
}

async function unpackTexturePack(index: number) {
  const res = await fetch(`./textures/pack-${index}.bin`);
  if (!res.ok) {
    if (index === 0) texturesAvailable = false;
    return;
  }
  const buffer = await res.arrayBuffer();
  const headerLen = new DataView(buffer).getUint32(0, true);
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLen))) as [string, number][];
  let offset = 4 + Math.ceil(headerLen / 4) * 4;
  for (let i = 0; i < manifest.length; i++) {
    const [name, length] = manifest[i];
    const blob = new Blob([new Uint8Array(buffer, offset, length)], { type: "image/avif" });
    const bmp = createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none" });
    texEntries.set(name, bmp);
    settleTex(name, bmp);
    offset += length;
  }
}

/** Fires startup pack and binary table fetches immediately; safe to call multiple times. */
export function startPreload() {
  if (started || typeof fetch !== "function" || typeof location === "undefined") return;
  started = true;
  const tables = PACKED
    ? ["./models/hashes.json", "./models/visibility.bin", "./models/impostors.bin", "./models/harbor-sand.bin", "./models/sea.bin"]
    : ["./models/hashes.json", "./models/visibility.bin", "./models/impostors.bin", "./models/harbor-sand.bin"];
  for (const url of tables) fetched.set(url, fetch(url));
  if (!PACKED) {
    modelsAvailable = false;
    modelsDone = true;
    texturesAvailable = false;
    texturesDone = true;
    return;
  }
  Promise.all(Array.from({ length: PACK_COUNT }, (_, i) => unpackModelStream(`./models/pack-${i}.bin`, i === 0).catch(() => {}))).then(() => finishModels(false));
  if (typeof createImageBitmap === "function") {
    Promise.all(Array.from({ length: TEXTURE_PACK_COUNT }, (_, i) => unpackTexturePack(i).catch(() => {}))).then(finishTextures);
  } else {
    texturesAvailable = false;
    texturesDone = true;
  }
}

/** Starts fetching deferred models (close-up hill plants & ground cover) after startup. */
export function startDeferredPreload() {
  if (!started || !modelsAvailable || deferredStarted) return;
  deferredStarted = true;
  unpackModelStream("./models/pack-later.bin", false).catch(() => {}).then(() => finishModels(true));
}

/** Returns the prefetched Response for a binary asset if `startPreload()` was called, else fetches it. */
export function fetchAsset(url: string): Promise<Response> {
  const pending = fetched.get(url);
  if (pending) {
    fetched.delete(url);
    return pending;
  }
  return fetch(url);
}

/** Returns the decompressed GLB bytes for `name` from a pack, or `null` if packs aren't served (dev mode). */
export function packedModel(name: string): Promise<ArrayBuffer | null> {
  if (!started || !modelsAvailable) return Promise.resolve(null);
  const hit = modelEntries.get(name);
  if (hit) return Promise.resolve(hit);
  if (deferredDone || (modelsDone && !deferredStarted)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const list = modelWaiters.get(name);
    if (list) list.push(resolve);
    else modelWaiters.set(name, [resolve]);
  });
}

/** Returns a pre-decoded ImageBitmap from the texture packs, or `null` if packs aren't served (dev mode). */
export function packedTexture(name: string): Promise<ImageBitmap | null> {
  if (!started || !texturesAvailable) return Promise.resolve(null);
  const hit = texEntries.get(name);
  if (hit) {
    texEntries.delete(name);
    return hit.catch(() => null);
  }
  if (texturesDone) return Promise.resolve(null);
  return new Promise((resolve) => {
    const list = texWaiters.get(name);
    if (list) list.push(resolve);
    else texWaiters.set(name, [resolve]);
  });
}

/** Releases raw startup GLB buffers once world building has parsed them into geometries. */
export function releasePreload() {
  modelEntries.clear();
}
