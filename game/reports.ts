// Keeps the reports that players send from a pause, for agents on this machine to read.
import { mkdir } from "node:fs/promises";
import { basename, join, relative } from "node:path";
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
  if (process.env.REPORT_WEBHOOK) await tell(process.env.REPORT_WEBHOOK, basename(folder));
  return new Response();
}

/** Wakes the agent that handles reports. Only the folder's name leaves this machine. */
async function tell(webhook: string, report: string) {
  const answer = await fetch(webhook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ report }), signal: AbortSignal.timeout(5000) }).catch(() => undefined);
  if (!answer?.ok) console.error(`The report is kept, but the webhook did not take it (${answer?.status ?? "no answer"})`);
}
