// An optional GLB chunk carries index lists for the geometry in that same file.
import type { BufferGeometry } from "three";

type Indices = Uint16Array | Uint32Array;
export type IndexLists = Map<number, Indices | null>;
export type ModelDetail = Map<string, IndexLists>;

const listsByGeometry = new WeakMap<BufferGeometry, IndexLists>();

/** The geometry keeps its original corners. Only the index list changes. */
export function modelDetail(geometry: BufferGeometry, detail: ModelDetail, key: string) {
  const lists = detail.get(key) ?? new Map();
  detail.set(key, lists);
  listsByGeometry.set(geometry, lists);
  return geometry;
}

export const listsOf = (geometry: BufferGeometry) => listsByGeometry.get(geometry)!;
export const baseIndices = (geometry: BufferGeometry) => geometry.index?.array ?? Uint32Array.from(geometry.getAttribute("position").array.keys());

export function bakedIndices(geometry: BufferGeometry, off: number) {
  const base = baseIndices(geometry);
  if (off > 0 && base.length <= 36) return base;
  const list = listsOf(geometry)?.get(off);
  if (list === undefined) throw new Error(`A model needs a baked index list at ${off} m. Build its detail together with the model.`);
  return list ?? base;
}

// GLB chunk headers are a little-endian length and type. Unknown chunks are ignored by glTF readers.
const DETAIL = 0x444e4c42; // BLND
type Entry = [off: number, bytesPerIndex: number, offset: number, count: number];
type Table = [key: string, entries: Entry[]][];

export async function readModelDetail(bytes: ArrayBuffer): Promise<ModelDetail> {
  const view = new DataView(bytes);
  for (let at = 12; at < bytes.byteLength; ) {
    const size = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    at += 8;
    if (kind !== DETAIL) {
      at += size;
      continue;
    }
    return readDetail(new Uint8Array(bytes, at + 4, view.getUint32(at, true)));
  }
  return new Map();
}

export async function readDetail(compressed: Uint8Array<ArrayBuffer>): Promise<ModelDetail> {
  let bytes: ArrayBuffer;
  let baseOffset = 0;
  if (compressed.length >= 2 && compressed[0] === 0x1f && compressed[1] === 0x8b) {
    const data = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
    bytes = await new Response(data).arrayBuffer();
  } else {
    // Raw detail chunk inside an already-gzipped model pack: copy into an aligned buffer and decode synchronously.
    bytes = compressed.slice().buffer;
  }
  const header = new DataView(bytes, baseOffset).getUint32(0, true);
  const table = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, baseOffset + 4, header))) as Table;
  const start = baseOffset + 4 + Math.ceil(header / 4) * 4;
  const decoded = new Map<number, Indices>();
  function indices(width: number, offset: number, count: number) {
    if (!width) return null;
    const known = count && decoded.get(offset);
    if (known) return known;
    const IndexArray = width === 2 ? Uint16Array : Uint32Array;
    const list = new IndexArray(bytes, start + offset, count);
    for (let i = 1; i < count; i++) list[i] += list[i - 1];
    if (count) decoded.set(offset, list);
    return list;
  }
  return new Map(table.map(([key, entries]) => [key, new Map(entries.map(([off, width, offset, count]) => [off, indices(width, offset, count)]))]));
}

export function writeDetail(detail: ModelDetail) {
  const table: Table = [];
  const copies: [number, Indices][] = [];
  const offsets = new Map<Indices, number>();
  let size = 0;
  for (const [key, lists] of detail) {
    if (!lists.size) continue;
    const entries: Entry[] = [];
    for (const [off, list] of lists) {
      if (!list) {
        entries.push([off, 0, 0, 0]);
        continue;
      }
      let offset = offsets.get(list);
      if (offset === undefined) {
        offset = size;
        offsets.set(list, offset);
        copies.push([offset, list]);
        size += Math.ceil(list.byteLength / 4) * 4;
      }
      entries.push([off, list.BYTES_PER_ELEMENT, offset, list.length]);
    }
    table.push([key, entries]);
  }
  if (!table.length) return new Uint8Array();
  const header = new TextEncoder().encode(JSON.stringify(table));
  const start = 4 + Math.ceil(header.length / 4) * 4;
  const data = new Uint8Array(start + size);
  new DataView(data.buffer).setUint32(0, header.length, true);
  data.set(header, 4);
  // Neighboring corners tend to have nearby indices. Their differences compress much better.
  for (const [offset, list] of copies) {
    const IndexArray = list instanceof Uint16Array ? Uint16Array : Uint32Array;
    const deltas = new IndexArray(data.buffer, start + offset, list.length);
    if (list.length) deltas[0] = list[0];
    for (let i = 1; i < list.length; i++) deltas[i] = list[i] - list[i - 1];
  }
  return data;
}

export function writeModelDetail(glb: ArrayBuffer, chunk: Uint8Array): ArrayBuffer {
  if (!chunk.length) return glb;
  const size = Math.ceil(chunk.length / 4) * 4;
  const data = new Uint8Array(glb.byteLength + 12 + size);
  data.set(new Uint8Array(glb));
  const view = new DataView(data.buffer);
  view.setUint32(8, data.length, true);
  view.setUint32(glb.byteLength, size + 4, true);
  view.setUint32(glb.byteLength + 4, DETAIL, true);
  view.setUint32(glb.byteLength + 8, chunk.length, true);
  data.set(chunk, glb.byteLength + 12);
  return data.buffer;
}
