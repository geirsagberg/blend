import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Server } from "bun";
import { fromHere } from "../reports";
import { isChange, quality } from "./table";

const file = join(import.meta.dir, "../../concepts/quality.md");
const path = (name: string) => join(import.meta.dir, "pictures", name + ".jpg");

export function picture(name: string) {
  if (name.includes("/") || name.includes("\\")) return new Response(null, { status: 404 });
  return new Response(Bun.file(path(name)));
}

export async function table(request: Request, server: Server<unknown>) {
  if (request.method !== "GET" && request.method !== "POST") return new Response(null, { status: 405 });
  if (request.method === "POST" && !fromHere(request, server)) return new Response(null, { status: 403 });
  const change = request.method === "POST" ? await request.json().catch(() => null) : undefined;
  if (change !== undefined && !isChange(change)) return new Response(null, { status: 400 });

  // Keep the short read, edit and atomic replacement together in one turn.
  const result = quality(readFileSync(file, "utf8"), change);
  if (!result) return new Response(null, { status: 404 });
  if (change) {
    writeFileSync(file + ".tmp", result.text);
    renameSync(file + ".tmp", file);
  }
  return Response.json(result.rows.map(row => ({
    ...row,
    taken: statSync(path(row.name), { throwIfNoEntry: false })?.mtimeMs,
  })));
}
