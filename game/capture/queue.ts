// Who gets the graphics card when. Pictures are drawn one fixed step at a time and come out the same on a busy card,
// so captures of pictures run together as long as the memory holds them without swapping. Frame times need the card alone,
// and wait while something else keeps it busy, such as the game being played.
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

/** What one capture of pictures may hold: filming a clip takes about 6 GB. */
const PICTURES = 6 * 2 ** 30;
/** The share of the memory that stays free, so that nothing swaps. */
const SPARE = 0.15;
/** A capture that started this recently may not hold all its memory yet. */
const SETTLING = 60_000;
/** Above this share of its time, in percent, the card is busy with something else. The M3 Max reads about 0 at rest or with the game paused, and 70–96 while it is played. */
export const BUSY = 20;

/** The memory in bytes, and how much of it is free, counting what the system can take back from caches. */
export async function memory() {
  const total = Number(await $`sysctl -n hw.memsize`.text());
  const share = Number((await $`memory_pressure -Q`.text()).match(/(\d+)%/)?.[1] ?? 0) / 100;
  return { free: share * total, total };
}
/** How busy the card is, in percent. The middle of five looks, since the desktop makes it flicker. */
export async function card() {
  const looks: number[] = [];
  for (let i = 0; i < 5; i++) {
    if (i) await Bun.sleep(300);
    looks.push(Number((await $`ioreg -r -d 1 -c IOAccelerator`.text()).match(/"Device Utilization %"=(\d+)/)?.[1] ?? 0));
  }
  return looks.sort((a, b) => a - b)[2];
}
export type Room = { memory: typeof memory; card: typeof card };

async function myTurn(mode: Mode, ahead: Entry[], room: Room, idle: boolean) {
  if (mode === "timing") return !ahead.length && (!idle || (await room.card()) < BUSY);
  if (!ahead.every((entry) => entry.mode === "pictures")) return false;
  if (!ahead.length) return true;
  const { free, total } = await room.memory();
  const settling = ahead.filter(({ started }) => !started || Date.now() - started < SETTLING).length;
  return free - settling * PICTURES >= PICTURES + SPARE * total;
}

let taken = 0;

/** Waits for a turn on the graphics card, and returns what gives it back. With `idle`, timing also waits until nothing else keeps the card busy. */
export async function take(mode: Mode, { lock = LOCK, poll = 500, idle = false, room = { memory, card } as Room } = {}) {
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
  let told = false;
  for (;;) {
    // The first look waits too, so that a ticket asked a moment earlier has been written.
    await Bun.sleep(poll);
    const line = await queue(lock);
    const ahead = line.slice(0, line.findIndex(({ id }) => id === ticket.id));
    if (await myTurn(mode, ahead, room, idle)) break;
    if (mode === "timing" && idle && !ahead.length && !told) {
      told = true;
      console.error("Waiting while something else keeps the graphics card busy, such as the game being played.");
    }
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
