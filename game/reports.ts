// Keeps the reports that players send from a pause, for agents on this machine to read.
import { mkdir } from "node:fs/promises";
import { join, relative } from "node:path";
import type { Server } from "bun";

const FOLDER = join(import.meta.dir, "../reports");

/** Agents act on what a report says, so only the game itself may send one: from this machine, or through the private network's proxy on it. */
export async function keepReport(request: Request, server: Server<unknown>) {
  const from = server.requestIP(request)?.address ?? "";
  if (request.method !== "POST" || request.headers.get("sec-fetch-site") !== "same-origin" || !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(from)) return new Response(null, { status: 403 });
  const folder = join(FOLDER, new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-"));
  await mkdir(folder, { recursive: true });
  const form = await request.formData();
  for (const name of ["picture.png", "report.json", "replay.json"]) {
    const file = form.get(name);
    if (file instanceof Blob) await Bun.write(join(folder, name), file);
  }
  console.log(`Report: ${relative(process.cwd(), folder)}`);
  return new Response();
}
