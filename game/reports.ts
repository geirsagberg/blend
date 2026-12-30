// Keeps the reports that players send from a pause, for agents on this machine to read.
import { mkdir, readdir, rename } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import type { Server } from "bun";

const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: import.meta.dir }).stdout.toString().trim();
/** The main checkout, where the agents look, also when the game runs from a worktree. */
const MAIN = dirname(git("rev-parse", "--path-format=absolute", "--git-common-dir"));
/** The code the game runs, so that an agent replays a report on the same code. */
const CODE = { branch: git("branch", "--show-current"), commit: git("rev-parse", "--short", "HEAD") };
/** The main checkout's `.env.local` holds the address, since a worktree has none. */
const WEBHOOK = (await Bun.file(join(MAIN, ".env.local")).text().catch(() => "")).match(/^REPORT_WEBHOOK=(.*)$/m)?.[1].trim();
/** What lies here waits for an agent, who moves it to `seen` on picking it up. */
export const FOLDER = join(MAIN, "reports");
/** What lies here waits for the player to send it. */
const BATCH = join(FOLDER, "batch");
/** Whether an agent has been told of what waits. One message covers every report until the agent picks them up. */
let told = false;

const reportsIn = async (folder: string) => (await readdir(folder).catch(() => [])).filter((name) => name.startsWith("20")).sort();

export function fromHere(request: Request, server: Server<unknown>) {
  const from = server.requestIP(request)?.address ?? "";
  return request.headers.get("sec-fetch-site") === "same-origin" && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(from);
}

/** Keeps a report for the batch, or sends it together with the batch. A form without a report sends the batch alone. Answers how many are
 * in the batch and whether an agent has been told, and so does a GET. Agents act on what a report says, so only the game itself may send one: from this machine, or through
 * the private network's proxy on it. */
export async function keepReport(request: Request, server: Server<unknown>) {
  if (!fromHere(request, server)) return new Response(null, { status: 403 });
  if (request.method !== "POST") return Response.json({ batch: (await reportsIn(BATCH)).length, told });
  const form = await request.formData();
  const waiting = await reportsIn(FOLDER);
  const name = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  await mkdir(BATCH, { recursive: true });
  for (const file of ["picture.png", "replay.json"]) {
    const part = form.get(file);
    if (part instanceof Blob) await Bun.write(join(BATCH, name, file), part);
  }
  const report = form.get("report.json");
  if (report instanceof Blob) await Bun.write(join(BATCH, name, "report.json"), JSON.stringify({ ...(await report.json()), code: CODE }, null, 1));
  const batch = await reportsIn(BATCH);
  if (form.has("batch")) return Response.json({ batch: batch.length, told });
  for (const report of batch) {
    await rename(join(BATCH, report), join(FOLDER, report));
    console.log(`Report: ${relative(process.cwd(), join(FOLDER, report))}`);
  }
  if (batch.length && WEBHOOK && !(told && waiting.length)) told = await tell(WEBHOOK, batch[0]);
  return Response.json({ batch: 0, told });
}

/** Wakes the agent that handles reports, and says whether that worked. Only the folder's name leaves this machine. */
async function tell(webhook: string, report: string) {
  const answer = await fetch(webhook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ report }), signal: AbortSignal.timeout(5000) }).catch(() => undefined);
  if (!answer?.ok) console.error(`The report is kept, but the webhook did not take it (${answer?.status ?? "no answer"})`);
  return !!answer?.ok;
}
