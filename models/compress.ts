// Pack Blender's buffer views without changing vertex order, precision or node transforms.
import { MeshoptEncoder } from "meshoptimizer/encoder";

const extension = "KHR_meshopt_compression";
const aligned = (size: number) => Math.ceil(size / 4) * 4;

export async function compress(glb: ArrayBuffer) {
  await MeshoptEncoder.ready;
  const source = Buffer.from(glb);
  const jsonEnd = 20 + source.readUInt32LE(12);
  const json = JSON.parse(source.toString("utf8", 20, jsonEnd));
  const binary = source.subarray(jsonEnd + 8);
  const parts: Uint8Array[] = [];
  let size = 0;

  // Blender writes one tightly packed accessor per view, except for embedded images.
  const counts = new Map<number, number>();
  for (const { bufferView, count } of json.accessors) counts.set(bufferView, count);
  for (const [i, view] of json.bufferViews.entries()) {
    const start = view.byteOffset ?? 0;
    const bytes = binary.subarray(start, start + view.byteLength);
    const count = counts.get(i);
    let data: Uint8Array = bytes;
    if (count) {
      // TRIANGLES can rotate corners and change which index the simplifier sees first.
      const mode = view.target === 34963 ? "INDICES" : "ATTRIBUTES";
      const byteStride = bytes.length / count;
      data = MeshoptEncoder.encodeGltfBuffer(bytes, count, byteStride, mode, 1);
      view.buffer = 1;
      view.extensions = { [extension]: { buffer: 0, byteOffset: size, byteLength: data.length, byteStride, count, mode } };
    } else {
      view.byteOffset = size;
    }
    parts.push(data, Buffer.alloc(aligned(data.length) - data.length));
    size += aligned(data.length);
  }
  // Buffer 0 holds the encoded data. Buffer 1 describes the layout after decoding.
  json.buffers = [{ byteLength: size }, { byteLength: json.buffers[0].byteLength, extensions: { [extension]: { fallback: true } } }];
  json.extensionsUsed = json.extensionsRequired = [extension];
  // GLB header, padded JSON chunk and BIN chunk header.
  const text = Buffer.from(JSON.stringify(json));
  const header = Buffer.alloc(28 + aligned(text.length), 0x20);
  source.copy(header, 0, 0, 20);
  header.writeUInt32LE(header.length + size, 8);
  header.writeUInt32LE(aligned(text.length), 12);
  text.copy(header, 20);
  header.writeUInt32LE(size, header.length - 8);
  header.write("BIN\0", header.length - 4);
  return Bun.concatArrayBuffers([header, ...parts]);
}
