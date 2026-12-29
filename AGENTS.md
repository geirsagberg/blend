# Blend

[README.md](README.md) holds the game's direction. Read it before changing movement, art or sound.

[The art bible](concepts/art-bible.md) decides how Blend looks. Before making art, models or shaders, open the paintings of [the place you work on](concepts/places/README.md) as images. Afterwards, compare the game with the painting from the same spot.

[The art generation guide](concepts/art-generation.md) says which Leonardo.Ai model to use and how to prompt it. Read it before generating concept art.

[The performance guide](concepts/performance.md) tells how to compare two versions, and lists what has been tried. Read it before performance work.

[How agents work](concepts/agent-work.md) has the rules for briefs, builders and reviews. Read it before you delegate.

Use Leonardo MCP for image generation when available. Otherwise, use the built-in image generator.

## Workflow

- Commit to `main` and push. A push that changes the game publishes it to GitHub Pages, and agents may do that. Which paths count is in `.github/workflows/pages.yml`; `gh workflow run "Publish Blend"` publishes the rest on demand.
- End commit messages with the model and reasoning level that made the change: `Model: Opus 5.6, high`. So that the label is right, whoever makes a change commits it. A builder commits its own work, and the lead only merges it.
- Run `bun run check` before a push: types and all tests except the sweeps. A failure there stops the publishing. The sweeps, in `*.sweep.test.ts`, walk the whole city. Run `bun run sweeps` as well when a change touches what Pim can stand on, climb or touch, or how Pim moves.
- Astra 6.3 reviews changes to movement, picture and sound before that push. If Astra is unavailable, a fresh Neon (Gemini 4) does the review instead. Give the reviewer a captured clip with audio, not only stills. Other changes go straight out.
- Consult Neon (Gemini 4) freely on performance work. It is good at finding where a frame spends its time, and it may write the code for frame and load time. It doesn't build 3D: models, places and shaders that change the picture.
- Build a new place on its own branch and merge it with `--no-ff`, so one revert takes it out again.
- Capture with `bun run capture`, without `lockf`: it takes turns on the graphics card itself. Add `--untimed` to a `--place` sheet. Run other work that needs the card through `lockf -k /tmp/blend-capture.lock`. Frame times are wrong when the card is shared.
- Rendered video stays out of Git.

## What good means here

Prioritize gameplay mechanics and visuals over audio.

- **Logic and detail come before matching a painting.** Everything Pim can reach should feel detailed, authentic and thought through. Ask what each thing is for, who uses it and what holds it up. The paintings decide the style.
- **Raise the floor.** When improving how the game looks, take Geir’s reports from the game first, then the rows he has prioritized in [the quality table](concepts/quality.md), then the worst flaw you can find, everywhere it occurs. Leave closed rows alone. Update the row afterwards.
- **It stays quick.** Every view draws in under 16 ms. [When to time and bake](concepts/performance.md#when-to-time-and-bake) says who checks it and when.
- **Movement comes first.** Carry momentum between running, swinging and landing. Player input always wins over an animation, and the camera never turns on its own.
- **Arms obey anatomy.** Shoulder to wrist never exceeds 55 cm, the elbow bends, and hands touch what they appear to touch. The arms leave the view when nothing needs them.
- **Solar above, steam below.** Every scene shows which of the two it belongs to.
- **The world gives the cues.** Pom's gaze and the shape of the city replace HUD markers.

## Code

- Movement runs at a fixed step with no rendering or browser dependency, so tests and captures replay it exactly.
- Models are generated. Edit the Python in `models/`, then rebuild the `.glb` files.
