# Blend

[The ideas behind Blend](concepts/ideas.md) says what the game aims for. Read it before changing movement.

[Working on the game](game/README.md) says where things are in the code, how to start the game at a spot, and which files are generated.

[The art bible](concepts/art-bible.md) says what Blend should feel like and what each kind of picture is for. Before making art, models or shaders, open the pictures of [the place you work on](concepts/places/README.md).

[The art generation guide](concepts/art-generation.md) says which Leonardo.Ai model to use and how to prompt it. Read it before generating concept art.

[The sound guide](concepts/sound.md) says when something should be heard, and how to make it. Read it before changing sound.

[The performance guide](concepts/performance.md) tells how to compare two versions, and lists what has been tried. Read it before performance work.

[How agents work](concepts/agent-work.md) has the rules for briefs, builders and reviews. Read it before you delegate, and its [machines](concepts/agent-work.md#machines) part before you capture or use the graphics card.

Use Leonardo MCP for image generation when available. Otherwise, use the built-in image generator.

## Workflow

- Commit to `main` and push. A push that changes the game publishes it to GitHub Pages, and agents may do that. Which paths count is in `.github/workflows/pages.yml`; `gh workflow run "Publish Blend"` publishes the rest on demand.
- The `commit-msg` hook in `.githooks` ends each commit made in a T3 Code thread with the thread's model and reasoning level. If you can see an effort number, as Claude models do in a `reasoning_effort` tag of their instructions, end the message with `Model: effort 15` and the hook keeps it: `Model: Opus 5.5, high, effort 15`. Outside T3 Code, write the whole line yourself, with your estimate if you know no level. So that the label is right, whoever makes a change commits it. A builder commits its own work, and the lead only merges it.
- Run `bun run check` before a push: types and all tests except the sweeps. A failure there stops the publishing. The sweeps, in `*.sweep.test.ts`, walk the whole city. Run `bun run sweeps` as well when a change touches what Pim can stand on, climb or touch, or how Pim moves.
- Astra 6.3 reviews changes to movement, picture and sound before that push, or a fresh Neon if Astra is unavailable. Other changes go straight out.
- Build a new place on its own branch and merge it with `--no-ff`, so one revert takes it out again.
- Rendered video stays out of Git.

## What good means here

Prioritize gameplay mechanics and visuals over audio.

- **Logic and detail.** Everything Pim can reach should feel detailed, authentic and thought through. Ask what each thing is for, who uses it and what holds it up.
- **Geir chooses the work.** Reports from the game go into [open work](concepts/open-work.md#noticed-in-the-game) and start nothing. Build only what Geir has prioritized there and planned with the lead. Bring flaws you find to him as suggestions.
- **It stays quick.** Every view draws in under 16 ms. [When to time and bake](concepts/performance.md#when-to-time-and-bake) says who checks it and when.
- **Movement comes first.** Carry momentum between running, swinging and landing. Player input always wins over an animation, and the camera never turns on its own.
- **Arms obey anatomy.** Shoulder to wrist never exceeds 55 cm, the elbow bends, and hands touch what they appear to touch. The arms leave the view when nothing needs them.
- **Solar above, steam below.** Every scene shows which of the two it belongs to.
- **The world gives the cues.** Pom's gaze and the shape of the city replace HUD markers.

## Code

- Movement runs at a fixed step with no rendering or browser dependency, so tests and captures replay it exactly.
- Models are generated. Edit the Python in `models/`, then rebuild the `.glb` files.
