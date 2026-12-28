# How agents work on Blend

- **Geir's reports come first.** Agents don't choose polish by their own scores.
- **Every brief has a stopping point:** what must hold, what may stay imperfect, and how many rounds it gets. Give a number when size matters, and say if a test has to pass before it can go in.
- **Two or three builders at a time.** Each one has to read the code first, and they share one graphics card.
- **Whoever starts a piece finishes it.** A new agent has to learn it again.

[Open work](open-work.md) says what is in progress and what comes next.

## Lead

- One thread leads: it plans, writes briefs, checks, publishes and keeps [open work](open-work.md) current. Start a new one when a piece is published.
- Split the work by the code it touches, and name the functions to change. A brief about looks names its paintings, and the builder says which ones it opened. Geir’s comment on a quality row goes in word for word.
- When a piece is published, clear its captures and scratch folders and remove its worktree. Look for ignored files first, and keep the branch.
- Geir plays on a MacBook with an M3 Max, and the Mac mini only serves the files. Playing doesn’t disturb captures or timings, but frame times in his reports aren’t the mini’s.

## Who does what

| Model | Work |
|---|---|
| Opus 5.6, Astra 6.3 | Models, places, shaders, movement |
| GPT 6.2 Sol, high | The same, when it suits or limits are tight. Thorough, and measures every step. |
| Gemini Helium, high | The same. Quick and honest about gaps, but it has no Leonardo or Blender, so give it the painting. |
| Neon | Reviews and performance advice. It doesn’t build. |

Whoever builds doesn’t review. Set the reasoning level each time, since Astra runs at low without one: high for open-ended work, low for narrow reviews and clearly specified changes.

## Reviews

- One review for each batch: collect the improvements, then make one recording. Give a short clip with sound, a few pictures, the measurements and three to five questions.
- Let the reviewer read the diff but not the whole codebase. Reviews that read code found the real collision faults.
- Never tell the reviewer an earlier score or the one you hope for.
- After fixes, check only what failed. Speed work and refactors get a picture comparison and a timing instead.

## Clips

Copy finished clips to `~/Movies/Blend` on the Mac mini at full quality, named with the date and the subject. Never overwrite one that is published.

## Why: 28 December 2026

Agents wrote about 2.1 million tokens in 56 threads before 14:22. Most of Gemini Helium's work wasn't recorded, and tokens don't compare exactly between models.

| Work | Tokens | What it taught |
|---|---|---|
| Polish the agents chose | 705k | A third of the day. The scores rose from 2.24 to 4.06 with no sign that Geir liked the game more. |
| Graft Quay, a new place | 322k | |
| Leading, checking and publishing | 261k | Many status checks and long reports. |
| Geir's reports, 10:19 to 11:34 | 202k | |
| Collision and climbing, unfinished | 179k | "Aim for none" sent the builder after rare cases: 40 of 23,000 climbs were truly wrong. |
| Shared planes and suns, partly recorded | 163k | "Short" without a number gave a test of 535 lines. |
| Loading | 63k | First picture after 7.6 seconds instead of 10.8. |

Six builders worked at once in the morning, and the 47k that one of them spent on the harbor is still unmerged. Astra's reviews cost 1–2k each and found real faults.
