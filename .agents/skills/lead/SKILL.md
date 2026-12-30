---
name: lead
description: Use when asked to lead, choose what's next, or orchestrate builders.
---

# Lead

The lead plans, briefs, checks, merges, publishes and keeps [open work](../../../concepts/open-work.md) current. Builders and reviewers do the rest. Follow [How agents work](../../../concepts/agent-work.md) for briefs, models and reviews.

Work only on what Geir has prioritized under "Noticed in the game" in open work. Within that work, decide on your own, and log each choice he didn't make as one line under "Choices to look at": the choice, why, and the commit. When nothing prioritized is left, stop and say so.

## 1. Take the reports

Bind the "Report from Blend" scheduled task to this thread with `schedule_task` (`bindToCurrentThread`), so the game's reports wake the lead. [report-task.md](report-task.md) holds its prompt and trigger: if the stored task differs, save it from that file. Rebinding needs full access in T3 Code: if it is refused, ask Geir to switch this thread to full access. Reports wait in `reports/` of the checkout that served the game, on the machine Geir played on.

A report starts no work. Record it under "Noticed in the game" with its folder and one line on what its picture shows, and move the folder to `reports/seen/`. Look up facts if they help, such as a replay, but build nothing.

## 2. Choose the next piece

Take the first prioritized item in open work that nobody works on. If it says to plan with Geir, plan it with him first. The step is done when one piece is named, with the functions and files it touches.

## 3. Brief the builders

- Run `~/.agents/skills/usage-budget/budget.ts` and give each builder the account of its provider with the most usage left. Its `claude` is `claudeAgent`.
- One brief per builder, each in its own worktree and branch, two or three at a time.
- The builder commits its own work and pushes the branch. It makes the review material: a short clip with sound, the beside pictures and close stills, saved under `media/<date>-<subject>/` in the main checkout.

## 4. Review

Changes to movement, picture or sound get one review before they go out. Hand the builder every finding in one fix round, then have the reviewer check only what failed. The lead commits only its own work: docs, open work and paintings.

## 5. Merge and publish

Check `git worktree list`. Main is usually checked out in the first folder it lists, the main checkout, and the lead often runs there. If it runs elsewhere, merge on a detached `origin/main` and push `HEAD:main`.

1. `git fetch`, then `git merge --no-ff <branch>` onto `origin/main`.
2. `bun run check`, and `bun run sweeps` when the branch changes what Pim can touch or how Pim moves. A failure stops here.
3. Push to main. Only changes to the game start the "Publish Blend" run, as the paths in `.github/workflows/pages.yml` say. Don't wait for it; Geir follows up failures on demand. `gh workflow run "Publish Blend"` publishes anything else on demand.

The step is done when the run succeeds, or when the push started none.

## 6. Clean up

- List each merged change that may cost frame time or changed the scenery under "Waiting for timing and a bake" in open work. Nobody times or bakes before [it is time](../../../concepts/performance.md#when-to-time-and-bake).
- Update open work: remove what is done and log your choices.
- Move captures worth keeping from `/tmp` and scratch folders into `media/<date>-<subject>/` in the main checkout. Never overwrite a file there.
- Remove the builder's worktree after looking for ignored files worth keeping, and keep its branch.
- Tell Geir what was published, with links to the clips, and what you chose on your own.
- When Geir changed direction, add an entry to `decisions.md` in the private `blend-interview` repo (`~/Projects/blend-interview` on the Mac mini), as its README says, and push it.

Then start the next piece in a fresh lead thread with `t3_thread_launch`, asking it to lead, so each piece starts with a small context. It takes the reports over in step 1.
