// Who gets the graphics card when. Pictures are drawn one fixed step at a time and come out the same on a busy card,
// so two captures can make them at once, and no more for memory. Frame times need the card alone.
// Captures take turns in the order they asked, each with a ticket in a folder beside the lock file.
// They also hold flock(2) on that file, shared for pictures, so that `lockf` callers and captures exclude each other.
// Bun has no flock, so a small perl process holds it: perl comes with macOS, and the kernel drops the lock when it ends.
// A capture run inside `lockf` already has the card alone and takes nothing. A `lockf` call has a turn like a ticket.
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";

export const LOCK = "/tmp/blend-capture.lock";
export type Mode = "pictures" | "timing";
export type Entry = { id: string; pid: number; mode: Mode | "lockf"; asked: number; started?: number; folder?: string };

async function processes() {
  const list = await $`ps -axo pid=,ppid=,lstart=,command=`.env({ ...process.env, LC_ALL: "C", TZ: "UTC" }).text();
  // A start time is cut to the whole second, so a `lockf` call never counts as later than it asked.
  return new Map(Array.from(list.matchAll(/^ *(\d+) +(\d+) +(\w+ +\w+ +\d+ [\d:]+ \d+) +(.*)$/gm), ([, pid, ppid, start, command]) => [Number(pid), { pid: Number(pid), ppid: Number(ppid), since: Date.parse(`${start} UTC`), command }]));
}

const isLockf = (command: string, lock: string) => /^(\S*\/)?lockf /.test(command) && command.includes(lock);

const alive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

/** Everything that holds the lock or waits for it, in the order it asked. */
export async function queue(lock = LOCK): Promise<Entry[]> {
  const folder = `${lock}.queue`;
  const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".json"));
  const tickets = await Promise.all(names.map(async (name) => {
    const ticket: Entry | undefined = await Bun.file(join(folder, name)).json().catch(() => undefined);
    if (ticket && alive(ticket.pid)) return ticket;
    // Its capture ended without giving its turn back.
    await rm(join(folder, name), { force: true });
  }));
  const all = await processes();
  const wrappers = [...all.values()].filter(({ command }) => isLockf(command, lock)).map(({ pid, since }): Entry => {
    // `lockf` starts its command once it has the lock.
    const command = [...all.values()].find(({ ppid }) => ppid === pid);
    return { id: `lockf-${pid}`, pid, mode: "lockf", asked: since, started: command?.since };
  });
  return [...tickets.filter((ticket) => !!ticket), ...wrappers].sort((a, b) => a.asked - b.asked || a.id.localeCompare(b.id));
}

const myTurn = (mode: Mode, ahead: Entry[]) => (mode === "timing" ? !ahead.length : ahead.length < 2 && ahead.every((entry) => entry.mode === "pictures"));

let taken = 0;

/** Waits for a turn on the graphics card, and returns what gives it back. */
export async function take(mode: Mode, { lock = LOCK, poll = 500 } = {}) {
  const ticket: Entry = { id: `${process.pid}-${taken++}`, pid: process.pid, mode, asked: Date.now(), folder: process.cwd() };
  const all = await processes();
  for (let at = all.get(process.pid); at; at = all.get(at.ppid)) if (isLockf(at.command, lock)) return async () => {};

  const folder = `${lock}.queue`;
  const path = join(folder, `${ticket.id}.json`);
  const write = async () => {
    await Bun.write(`${path}.new`, JSON.stringify(ticket));
    await rename(`${path}.new`, path);
  };
  await mkdir(folder, { recursive: true });
  await write();
  for (;;) {
    // The first look waits too, so that a ticket asked a moment earlier has been written.
    await Bun.sleep(poll);
    const line = await queue(lock);
    if (myTurn(mode, line.slice(0, line.findIndex(({ id }) => id === ticket.id)))) break;
  }
  // It ends itself if the capture dies.
  const script = `open my $file, ">>", $ARGV[0] or die "$!"; flock $file, $ARGV[1] eq "timing" ? LOCK_EX : LOCK_SH or die "$!"; syswrite STDOUT, "held"; sleep 1 while getppid == $ARGV[2]`;
  const holder = Bun.spawn(["perl", "-MFcntl=:flock", "-e", script, lock, mode, String(process.pid)], { stdout: "pipe", stderr: "inherit" });
  if ((await holder.stdout.getReader().read()).done) throw new Error(`Could not lock ${lock}`);
  ticket.started = Date.now();
  await write();
  return async () => {
    holder.kill();
    await holder.exited;
    await rm(path, { force: true });
  };
}
