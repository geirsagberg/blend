# How agents work on Blend

- **Every brief has a stopping point:** what must hold, what may stay imperfect, and how many rounds it gets. Give a number when size matters, and say if a test has to pass before it can go in. The builder reports once the tests and pictures show it, and names a doubt for the reviewer instead of chasing it. Only the lead raises the stopping point.
- **Write down what was dropped.** An attempt that didn't pay, or that Geir or a reviewer turned down, gets one line with its measurement or reason where the next agent looks: the performance guide's tried tables for speed, the place's notes for a place, and the item in open work for anything else.

## Lead

- One thread leads, following the [`lead` skill](../.agents/skills/lead/SKILL.md).
- Split the work by the code it touches, and name the functions to change. A brief about looks names its paintings, and the builder says which ones it opened. Geir’s words on an item go in word for word.
- When more pieces are ready than builders may run, start each one as another finishes. Don't run them all and pause some.
- Before a speed-up or a tool is built, have the builder estimate the gain with the cheapest count it can make, and build only if it pays.
- What only Geir can judge, such as sound, reaches him as a short sample before a builder works it into the game.
- To show Geir a spot, give him a link that starts him there, such as `http://localhost:3000/?place=199.6,-5.8,-455.7`, on the server he plays on: the MacBook's own, or the mini's at `http://geirs-mac-mini:3000/`. Ask which if you don't know. If nothing answers, start `bun run play` in the background. A thread on the MacBook opens the link itself.

## Machines

Builders run on two machines. `~/.agents/context/machines.md` has their names and how to reach them.

| Machine | Memory | What else runs there |
|---|---|---|
| M4 Mac mini | 16 GB | Nothing. It runs headless and may serve the game. |
| M3 Max MacBook | 64 GB | Geir plays here, and the 16 ms target is set on it. |

Start a builder on the machine with room for it. It pushes its branch, so that a lead on either machine can merge it.

Each machine has its own capture queue, and the graphics card shares the memory. `bun run capture` takes turns on the card by itself, in the order asked. Captures of pictures run together while the memory holds another without swapping. Timing runs alone, and waits while something else keeps the card busy, such as Geir playing: `--speed`, `--slowest`, `--profile` and `--place` without `--untimed`. Run other work that needs the card, such as a Blender render, through `lockf -k /tmp/blend-capture.lock`, which runs it alone. A capture inside `lockf` runs alone too.

- **Look before you start a builder.** `bun run capture --queue` lists what holds the lock and what waits for it, and the free memory. `sysctl vm.swapusage` gives the swap. Start no builder while captures are already queuing, or when it would make the machine swap. Count builders over every thread on the machine, not per lead.
- **One capture holds a lot.** Filming a clip takes about 6 GB: 3.7 for the browser and 2.3 for `bun`.
- **Take a builder's pictures in one call.** Each call starts a browser and loads the whole game before it draws anything. Put the views in one `--views` list instead of one call per view. A sheet from `--place` needs `--untimed` to share the card. Timing comparisons still alternate, as [the performance guide](performance.md) says.
- **Stop browsers that captures leave behind.** A `Google Chrome for Testing` whose parent is `launchd` (parent pid 1) and that has run for more than an hour belongs to no capture. Stop it with its helpers.

## Who does what

| Model | Provider and model id | Work |
|---|---|---|
| Opus 5.6, Astra 6.3 | `claudeAgent` or `claude_2`: `claude-opus-5-6`; `codex` or `codexBekk`: `gpt-6.3-astra` | Models, places, shaders, movement |
| GPT 6.2 Sol, high | `codex` or `codexBekk`: `gpt-6.2-sol` | The same, when it suits or limits are tight. Thorough, and measures every step. |
| Gemini Helium, high | `antigravity`: `gemini-helium` | The same. Quick and honest about gaps, but it has no Leonardo or Blender, so give it the painting. |
| Sonnet 5.6 | `claudeAgent` or `claude_2`: `claude-sonnet-5-6` | Narrow, mechanical changes. Not looks work: it skips parts of a brief. |
| Neon | `antigravity`: `gemini-4-neon` | Reviews, performance advice, and code for frame and load time. It doesn’t build models, places or shaders that change the picture. |

Opus 5.6 builds a fix from a bare report at high, since it has to work out what the report means and where else it holds. Once the lead has narrowed it to named functions, medium does nearly as well for two thirds of the usage.

Whoever builds doesn’t review. Set the reasoning level each time, since Astra runs at low without one: high for open-ended work, low for narrow reviews and clearly specified changes. Briefs leave the commit label out: the hook in AGENTS.md writes it.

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
- `replay.json` holds the last thirty seconds of input, with the weather they began in and the weather keys pressed. `bun run replay reports/<report>` plays them again step for step, and `replay` in [`replay.ts`](../game/replay.ts) does the same in a test. It also describes the solids that Pim holds or rides at the start, so a replay finds them after the city has changed, or stops if one is gone. A report made in free float holds the play before it, if there was any.

Read a report in layers, and stop when you know enough. The lead puts the first layer in the brief.

1. `picture.png`, and the core of the report: `jq -c '{note,place,again,weather,at:.ahead.point,models:[.ahead.models[].model]}' report.json`
2. `drawn`, when it is unclear what the player circled.
3. `player`, for faults in movement and collision.
4. `pace` and `cost`, when something is slow.
5. The replay, when the fault depends on what the player did just before. Play it with `bun run replay` instead of reading the file.

## Clips

Copy finished clips at full quality to `media/<date>-<subject>/` in the main checkout of the machine that made them. Git ignores `media/`, and a worktree's copy is lost when the worktree is removed. A link to one names its machine. Never overwrite one that is published.
