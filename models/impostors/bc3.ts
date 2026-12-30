// Packs pictures with coverage into BC3, which graphics cards read as it is: 16 bytes for every 4 by 4 pixels.

const to565 = (r: number, g: number, b: number) => (Math.round((r / 255) * 31) << 11) | (Math.round((g / 255) * 63) << 5) | Math.round((b / 255) * 31);
const from565 = (c: number) => [((c >> 11) / 31) * 255, (((c >> 5) & 63) / 63) * 255, ((c & 31) / 31) * 255];
const clamp = (v: number) => Math.max(0, Math.min(255, v));

/** `pixels` holds red, green, blue and coverage from 0 to 255. Colors where nothing covers the pixel don't count. */
export function packBC3(pixels: Uint8Array, wide: number, high: number) {
  const [across, down] = [Math.ceil(wide / 4), Math.ceil(high / 4)];
  const out = new Uint8Array(across * down * 16);
  const view = new DataView(out.buffer);
  const block = new Float64Array(64);
  for (let by = 0; by < down; by++) for (let bx = 0; bx < across; bx++) {
    let [low, top, weight] = [255, 0, 0];
    const mean = [0, 0, 0];
    for (let i = 0; i < 16; i++) {
      const at = (Math.min(high - 1, by * 4 + (i >> 2)) * wide + Math.min(wide - 1, bx * 4 + (i & 3))) * 4;
      for (let c = 0; c < 4; c++) block[i * 4 + c] = pixels[at + c];
      const a = block[i * 4 + 3];
      low = Math.min(low, a);
      top = Math.max(top, a);
      weight += a + 0.01;
      for (let c = 0; c < 3; c++) mean[c] += block[i * 4 + c] * (a + 0.01);
    }
    const start = (by * across + bx) * 16;
    out[start] = top;
    out[start + 1] = low;
    if (top > low) {
      let bits = 0n;
      for (let i = 0; i < 16; i++) {
        const step = Math.round(((top - block[i * 4 + 3]) / (top - low)) * 7);
        bits |= BigInt(step === 0 ? 0 : step === 7 ? 1 : step + 1) << BigInt(i * 3);
      }
      for (let i = 0; i < 6; i++) out[start + 2 + i] = Number((bits >> BigInt(i * 8)) & 255n);
    }
    if (top === 0) continue;
    // The colors of a block lie along a line. Its direction comes from how they spread.
    for (let c = 0; c < 3; c++) mean[c] /= weight;
    const spread = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 16; i++) {
      const a = block[i * 4 + 3] + 0.01;
      const [r, g, b] = [0, 1, 2].map((c) => block[i * 4 + c] - mean[c]);
      [r * r, r * g, r * b, g * g, g * b, b * b].forEach((v, k) => (spread[k] += v * a));
    }
    let way = [1, 1, 1];
    for (let turn = 0; turn < 6; turn++) {
      const next = [spread[0] * way[0] + spread[1] * way[1] + spread[2] * way[2], spread[1] * way[0] + spread[3] * way[1] + spread[4] * way[2], spread[2] * way[0] + spread[4] * way[1] + spread[5] * way[2]];
      const long = Math.hypot(...next);
      if (long < 1e-6) break;
      way = next.map((v) => v / long);
    }
    const unit = Math.hypot(...way);
    let [from, to] = [Infinity, -Infinity];
    for (let i = 0; i < 16; i++) if (block[i * 4 + 3] > 8) {
      const along = [0, 1, 2].reduce((sum, c) => sum + ((block[i * 4 + c] - mean[c]) * way[c]) / unit, 0);
      [from, to] = [Math.min(from, along), Math.max(to, along)];
    }
    if (from > to) from = to = 0;
    const end = (t: number) => to565(...([0, 1, 2].map((c) => clamp(mean[c] + (way[c] / unit) * t)) as [number, number, number]));
    const [one, two] = [end(to), end(from)];
    view.setUint16(start + 8, one, true);
    view.setUint16(start + 10, two, true);
    const [a, b] = [from565(one), from565(two)];
    const palette = [a, b, a.map((v, c) => (v * 2 + b[c]) / 3), a.map((v, c) => (v + b[c] * 2) / 3)];
    let picks = 0;
    for (let i = 0; i < 16; i++) {
      let [best, pick] = [Infinity, 0];
      palette.forEach((color, k) => {
        const off = color.reduce((sum, v, c) => sum + (v - block[i * 4 + c]) ** 2, 0);
        if (off < best) [best, pick] = [off, k];
      });
      picks |= pick << (i * 2);
    }
    view.setUint32(start + 12, picks >>> 0, true);
  }
  return out;
}
