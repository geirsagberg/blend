# How agents work on Blend

- **Geir's reports come first.** Agents don't choose polish by their own scores.
- **Every brief has a stopping point:** what must hold, what may stay imperfect, and how many rounds it gets. Give a number when size matters, and say if a test has to pass before it can go in.
- **Two or three builders at a time.** Each one has to read the code first, and they share one graphics card.
- **Whoever starts a piece finishes it.** A new agent has to learn it again.

These come from 28 December 2026, when a third of the day’s tokens went to polish nobody had asked for, and loose briefs sent builders after rare cases.

[Open work](open-work.md) says what is in progress and what comes next.

## Lead

- One thread leads, following the [`lead` skill](../.agents/skills/lead/SKILL.md).
- Split the work by the code it touches, and name the functions to change. A brief about looks names its paintings, and the builder says which ones it opened. Geir’s comment on a quality row goes in word for word.
- Geir plays on a MacBook with an M3 Max, and the Mac mini only serves the files. Playing doesn’t disturb captures or timings, but frame times in his reports aren’t the mini’s.

## Who does what

| Model | Work |
|---|---|
| Opus 5.6, Astra 6.3 | Models, places, shaders, movement |
| GPT 6.2 Sol, high | The same, when it suits or limits are tight. Thorough, and measures every step. |
| Gemini Helium, high | The same. Quick and honest about gaps, but it has no Leonardo or Blender, so give it the painting. |
| Sonnet 5.6 | Narrow, mechanical changes. Not looks work: in a blind test on 29 December 2026 it skipped part of the brief and repeated one flange down every main, at medium and at high. |
| Neon | Reviews and performance advice. It doesn’t build. |

On the same test, Opus 5.6 at medium ranked just behind high, for two thirds of the usage. Give it a firm stopping point.

Geir's reports from the game go to the lead, and Opus 5.6 at high builds the fixes: a report is a short note, and the builder has to work out what it means and where else it holds. Use medium once the lead has turned a report into a narrow brief with named functions.

Each provider has two accounts in T3 Code: `claudeAgent` and `claude_2` for Claude, `codex` and `codexBekk` for GPT. `~/.agents/skills/usage-budget/budget.ts` shows how much each has used (`claude` is `claudeAgent`), and Neon's as well. Use the one with the most left.

Whoever builds doesn’t review. Set the reasoning level each time, since Astra runs at low without one: high for open-ended work, low for narrow reviews and clearly specified changes.

## Reviews

- One review for each batch: collect the improvements, then make one recording. Give a short clip with sound, a few pictures, the measurements and three to five questions.
- Let the reviewer read the diff but not the whole codebase. Reviews that read code found the real collision faults.
- Never tell the reviewer an earlier score or the one you hope for.
- After fixes, check only what failed. Speed work and refactors get a picture comparison and a timing instead.

## Clips

Copy finished clips to `~/Movies/Blend` on the Mac mini at full quality, named with the date and the subject. Never overwrite one that is published.
