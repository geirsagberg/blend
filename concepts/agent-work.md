# How agents work on Blend

- **Geir chooses the work.** Builders work only on what he has prioritized in [open work](open-work.md#noticed-in-the-game). Agents don't choose polish by their own scores or taste.
- **Every brief has a stopping point:** what must hold, what may stay imperfect, and how many rounds it gets. Give a number when size matters, and say if a test has to pass before it can go in.
- **As many builders as a machine holds without swapping,** counted over every thread, not per lead. Each one has to read the code first, and those on one machine share its graphics card and memory. See [Machines](#machines).
- **Whoever starts a piece finishes it.** A new agent has to learn it again.
- **Write down what was dropped.** An attempt that didn't pay, or that Geir or a reviewer turned down, gets one line with its measurement or reason where the next agent looks: the performance guide's tried tables for speed, the place's notes for a place, and the item in open work for anything else.
- **Stop when the brief holds.** Once the tests and pictures show it, report. Name a doubt for the reviewer instead of chasing it.
- **Quality rises through the brief.** To push details further, the lead raises the stopping point: more rounds, more views, a stricter review. A builder doesn't raise it on its own.

These come from 28 and 29 December 2026, when a third of a day’s tokens went to polish nobody had asked for, loose briefs sent builders after rare cases, and a finished fix round went on recapturing and cropping its views.

[Open work](open-work.md) says what is in progress and what comes next.

## Lead

- One thread leads, following the [`lead` skill](../.agents/skills/lead/SKILL.md).
- Split the work by the code it touches, and name the functions to change. A brief about looks names its paintings, and the builder says which ones it opened. Geir’s words on an item go in word for word.
- When more pieces are ready than builders may run, start each one as another finishes. Don't run them all and pause some.
- Before a speed-up or a tool is built, have the builder estimate the gain with the cheapest count it can make, and build only if it pays. The partial visibility bake on 29 December 2026 saved a quarter of a bake, which a count of the cells one house affects would have shown first.
- What only Geir can judge, such as sound, reaches him as a short sample before a builder works it into the game. The harbor's waves on 29 December 2026 were built and reviewed before he heard them, and then thrown away.
- To show Geir a spot, give him a link that starts him there, such as `http://localhost:3000/?place=199.6,-5.8,-455.7`, on the server he plays on: the MacBook's own, or the mini's at `http://geirs-mac-mini:3000/`. Ask which if you don't know. If nothing answers, start `bun run play` in the background. A thread on the MacBook opens the link itself.

## Machines

Builders run on two machines. `~/.agents/context/machines.md` has their names and how to reach them.

| Machine | Memory | What else runs there |
|---|---|---|
| M4 Mac mini | 16 GB | Nothing. It runs headless and may serve the game. |
| M3 Max MacBook | 64 GB | Geir plays here, and the 16 ms target is set on it. |

Start a builder on the machine with room for it. It pushes its branch, so that a lead on either machine can merge it. Nobody has yet measured how a capture on the MacBook and Geir's play affect each other: ask him before timing there, and name the machine beside every timing.

Each machine has its own capture queue, and the graphics card shares the memory. `bun run capture` takes turns on the card by itself, in the order asked. Two captures of pictures run at once. Timing runs alone: `--speed`, `--slowest`, `--profile` and `--place` without `--untimed`. Run other work that needs the card, such as a Blender render, through `lockf -k /tmp/blend-capture.lock`, which runs it alone. A capture inside `lockf` runs alone too.

- **Look before you start a builder.** `bun run capture --queue` lists what holds the lock and what waits for it, and the free memory. `sysctl vm.swapusage` gives the swap. Start no builder while captures are already queuing, or when it would make the machine swap.
- **One capture holds a lot.** Filming a clip took about 6 GB on 29 December 2026: 3.7 for the browser and 2.3 for `bun`. Two at once take most of the mini's memory, so no more make pictures together there.
- **Take a builder's pictures in one call.** Each call starts a browser and loads the whole game before it draws anything. Put the views in one `--views` list instead of one call per view. A sheet from `--place` needs `--untimed` to share the card. Timing comparisons still alternate, as [the performance guide](performance.md) says.
- **Stop browsers that captures leave behind.** A `Google Chrome for Testing` whose parent is `launchd` (parent pid 1) and that has run for more than an hour belongs to no capture. Stop it with its helpers.

## Who does what

| Model | Provider and model id | Work |
|---|---|---|
| Opus 5.6, Astra 6.3 | `claudeAgent` or `claude_2`: `claude-opus-5-6`; `codex` or `codexBekk`: `gpt-6.3-astra` | Models, places, shaders, movement |
| GPT 6.2 Sol, high | `codex` or `codexBekk`: `gpt-6.2-sol` | The same, when it suits or limits are tight. Thorough, and measures every step. |
| Gemini Helium, high | `antigravity`: `gemini-helium` | The same. Quick and honest about gaps, but it has no Leonardo or Blender, so give it the painting. |
| Sonnet 5.6 | `claudeAgent` or `claude_2`: `claude-sonnet-5-6` | Narrow, mechanical changes. Not looks work: in a blind test on 29 December 2026 it skipped part of the brief and repeated one flange down every main, at medium and at high. |
| Neon | `antigravity`: `gemini-4-neon` | Reviews, performance advice, and code for frame and load time. It doesn’t build models, places or shaders that change the picture. |

On the same test, Opus 5.6 at medium ranked just behind high, for two thirds of the usage. Give it a firm stopping point.

Once Geir has prioritized a report, Opus 5.6 at high builds the fix: a report is a short note, and the builder has to work out what it means and where else it holds. Use medium once the lead has turned a report into a narrow brief with named functions.

Each provider has two accounts in T3 Code: `claudeAgent` and `claude_2` for Claude, `codex` and `codexBekk` for GPT. `~/.agents/skills/usage-budget/budget.ts` shows how much each has used (`claude` is `claudeAgent`), and Neon's as well. Use the one with the most left.

Whoever builds doesn’t review. Set the reasoning level each time, since Astra runs at low without one: high for open-ended work, low for narrow reviews and clearly specified changes.

## Reviews

- One review for each batch: collect the improvements, then make one recording. Give a short clip with sound, a few pictures, the measurements and three to five questions.
- Let the reviewer read the diff but not the whole codebase. Reviews that read code found the real collision faults.
- Never tell the reviewer an earlier score or the one you hope for.
- A fix round captures only the views it changed, after the fix. The reviewed round's pictures are its "before".
- After fixes, check only what failed. Speed work and refactors get a picture comparison and a timing instead.

## Reading a report

A report from the game is a folder:

- `picture.png` is the picture with the drawing on it.
- `report.json` says where Pim is, and which material, solid box and models are behind each stroke. `again` is the command that takes the picture again. `code` names the branch and commit the game ran, so a report from a worktree is replayed on its own code.
- `pace` in `report.json` lists the slowest pictures of the last thirty seconds, with where Pim stood, and `cost` is a [profile](performance.md#reading-a-profile) of the paused picture on the player’s own machine.
- `replay.json` holds the last thirty seconds of input. `bun run replay reports/<report>` plays them again step for step, and `replay` in [`replay.ts`](../game/replay.ts) does the same in a test.

Read a report in layers, and stop when you know enough. The lead puts the first layer in the brief.

1. `picture.png`, and the core of the report: `jq -c '{note,place,again,weather,at:.ahead.point,models:[.ahead.models[].model]}' report.json`
2. `drawn`, when it is unclear what the player circled.
3. `player`, for faults in movement and collision.
4. `pace` and `cost`, when something is slow.
5. The replay, when the fault depends on what the player did just before. Play it with `bun run replay` instead of reading the file.

## Clips

Copy finished clips to `~/Movies/Blend` on the machine that made them, at full quality, named with the date and the subject. A link to one names its machine. Never overwrite one that is published.
