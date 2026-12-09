# Milestone 5.5 (egg rescue rework): brief for author and reviewer agents

> Done: the stack was merged into main on 2026-12-08. Archived 2026-12-08 from the session scratchpad. `$S` was `/private/tmp/claude-502/s/864958570668/scratchpad/m55`, which may be gone; see `arni-55-handoff.md` for the current state.

Repo: collincchoy/superior-series. The design is in `docs/arni-2-plan.md`: the section "Eggs → babies → buddies" and "Milestone 5.5 build order". Read both first, plus `CLAUDE.md`.
Scratch root: `S=/private/tmp/claude-502/s/864958570668/scratchpad/m55`.

## The PR stack (each branch is cut from the one above it)

| # | Branch | Base | Port |
| --- | --- | --- | --- |
| 1 | feat/arni-55-accolades | main | 4401 |
| 2 | feat/arni-55-hybrid-draw | feat/arni-55-accolades | 4402 |
| 3 | feat/arni-55-perk-rarity | feat/arni-55-hybrid-draw | 4403 |
| 4 | feat/arni-55-foes-left | feat/arni-55-perk-rarity | 4404 |
| 5 | feat/arni-55-victory-hatch | feat/arni-55-foes-left | 4405 |
| 6 | feat/arni-55-egg-slots | feat/arni-55-victory-hatch | 4406 |
| 7 | feat/arni-55-intro | feat/arni-55-egg-slots | 4407 |
| 8 | feat/arni-55-wrap | feat/arni-55-intro | 4408 |

Reviewers use port 41xx + PR number (4411–4418) if they need a dev server.

## Checkpoints (decided by the user to save time)

The headless Playwright smoke test (rule 6), the screenshots (rule 7) and the adversarial review happen only at checkpoints:
- **A = PR 2** (it smoke-tests PRs 1–2: moving in with `?dev=beat10`, the intro egg count, a victory with accolades, hatching at the nest)
- **B = PR 5** (it smoke-tests PRs 3–5: a level with a buddy, the enemies-left cues, end-screen hatching)
- **C = PR 8** (the full-flow run)

PRs 1, 3, 4, 6 and 7 skip rules 6–7. They still do tests first, the green gate and the live-equivalence test, and their PR body says "Smoke test and screenshots: at checkpoint <X>". A checkpoint reviewer reviews every PR in its range: one GitHub review per PR, anchored to that PR's own head SHA, covering only that PR's own diff against its base.

## Acceptance criteria per PR

### PR 1: Accolades core
Main already has a preview-only `foes` trophy (`victory.ts` `trophies()`, `FoeCount` from `scenes/systems/Enemies.ts`, commit eac846c). Build on it.
- A level's 3 **accolades** are `goal`, `clutch` (all 3 level eggs in ONE run, which is today's per-run `trophies.eggs`) and `enemies` (today's `trophies.foes`). Each earned accolade = one hatchable egg. The egg key is `"<levelId>#goal" | "#clutch" | "#enemies"`. Picking up a level egg no longer makes a hatchable egg on its own.
- `waitingEggs`, `hatchNext`, the save sanitizer (`save.ts`), the hub counts, decorations (25/50/75 babies, 100%), set-complete and the Nest Book all work from accolade eggs.
- **Existing preview saves convert.** Old numeric hatched keys (`w1-2#0`) are re-keyed onto that level's earned accolades in order goal → clutch → enemies. A hatched baby is never lost: any leftover old hatches still count as hatched babies (document how). There's a test for this.
- In preview, every level egg can be picked up again on every run, so clutch-in-one-run is possible on replays (check what happens today to eggs already found).
- **What counts for enemies:** beatable minions placed in the level map (Mush splits count, as today). It doesn't count boss summons, respawns, icicles, fainting goats, Cutie or the goat guard. On boss levels the boss counts too, so a level with 0 placed minions is still achievable. A test asserts that every level in play (`levelsInPlay(true, …)`) can award the enemies accolade.
- **Goat Keep:** `w3b-4` (the throne) awards no accolade eggs. A test asserts that for every baby area, the egg-awarding levels in play × 3 == `AREA_EGG_COUNT[area]` (where that area's levels all exist).
- **`moveIn` (hub.ts)** uses the new rule: a goal accolade egg for every beaten v1 level, plus clutch where `trophies.eggs` was won, and enemies never. At most 20. It replaces `MOVE_IN_EGGS_MAX = 10` and the "keep egg #0" logic. The intro's "Arni held onto N eggs" count uses it. `?dev=beat10` gives the 10 goal accolades.
- With the preview off, nothing changes: the v1 save, the live trophies (goal/eggs/coins), the live victory screen and the level map.

### PR 2: Hybrid draw
- `PINNED_RARE: Record<levelId, babyId>` (in `babies.ts` or a new `pinned.ts`). Each world's level-5 (boss) enemies egg is that world's super-rare, and its 4 rares go to levels 1–4 in roster order. Keep: K1 and K2 get the 2 rares, K3 the super-rare.
- Goal and clutch eggs hatch into a random **common** from that area's unhatched commons. The enemies egg hatches into its pinned baby.
- **Fallbacks:** if the pinned baby is already hatched (old random saves), the enemies egg draws from that area's remaining unhatched babies, any rarity. If an area runs out of commons, a goal or clutch egg draws from any unhatched baby. Never a duplicate, never stuck.
- Tests: every rare and super-rare in an area with levels in play is pinned exactly once; commons == 2 × egg-awarding levels per area; the enemies key hatches deterministically; and the fallbacks work.
- Export a `pinnedBaby(levelId)` helper (PR 6 uses it for silhouettes). Levels for Worlds 4 and 5 don't exist yet: the tests iterate the levels in play, so they catch missing pins when those levels arrive.

### PR 3: Buddy perks by rarity
Implement the plan's table (common / rare / super):
- **Raptor magnet:** 3 / 5 / 7 tiles; super also pulls amber.
- **Bolt radar:** common chirps when a clutch egg is on screen; rare also points to the nearest off-screen egg. (The super's "points to the last minion" goes in PR 4.)
- **Woolly fluff:** blocks 1 / 2 hits per level; super blocks 1 that grows back at each checkpoint.
- **Plesiosaur:** timed powers last +25% / +40% / +60%, stacking with the shop's +20% as today.
- **Pterodactyl:** catches 1 / 2 falls per level; super catches 1 per checkpoint.
- **Goat kid:** 1 golden heart; rare: the golden heart comes back once at a checkpoint; super: 2 golden hearts.
- Rocco is unchanged. `PerkState` is built from the baby (species + rarity). The name card, Nest Book card and buddy UI say what *this* baby's perk does ("blocks 2 hits").
- Pure logic in `buddy.ts`, fully tested; the scenes stay thin.

### PR 4: Enemies-left cues
- A pure cue function (e.g. `foesLeftCue(before, after, total)`): "10 left!" when the count reaches 10 (only if total > 10), "5 left!" at 5 (only if total > 5), and the LAST ONE marker when 1 is left. There's no permanent HUD counter.
- The flashes are big, brief text and a sound. "LAST ONE!" floats over the last standing minion's head and follows it. Don't mark a boss (if the last thing left is the boss, no marker).
- The super-rare bolt-baby radar also points to the last minion standing.
- Preview only.
- **Boss levels (user decision 2026-12-08):** every placed minion still counts. When Arni reaches a boss arena with minions still standing, flash "N bananas left behind!" BEFORE the arena gate closes, so they can turn back. LAST ONE! (marker or radar arrow) never points at a minion behind a closed gate.

### PR 5: End-screen hatching
- The preview `VictoryScene` shows 3 accolade slots (goal, clutch, enemies). Each accolade **earned for the first time** in this run becomes an egg that hatches right there, one by one. Reuse `HatchScene`'s hatch moment and timeline (wobble, rarity tell, crack, pop, name card), tap to skip ahead. Write the baby to the save at the pop.
- A "Skip" button skips the rest: those eggs wait at the nest, and so do eggs left when the game is quit mid-hatch. The hub nest still hatches them (existing flow; "Hatch them all!" for a backlog of more than 3).
- Accolades already earned show the baby's face. Missing ones are greyed out with a hint: clutch "Find all 3 eggs in one run" (or "2 of 3 eggs this run"); enemies "3 bananas got away" (with the count).
- The name card offers **Make buddy** as in the nest.
- The live victory screen is unchanged.

### PR 6: Level list egg slots and start banner
- Preview `LevelSelectScene` (each door's world list): every level shows 3 egg slots (goal, clutch, enemies), filled once earned. The enemies slot shows the pinned baby's silhouette in a rarity frame (silver for rare, gold for super) until it hatches, then its face. Replace the old trophy badges in preview where they overlap.
- **Level start banner** (preview): "Earn 3 eggs: reach the gate · find all 3 eggs · beat every banana" (boss levels say "beat <boss name>"). Shown at level start until each kind of accolade has been earned at least once (worked out from the save).
- The live level map is unchanged.

### PR 7: Nest keeper and new intro walkthrough
- **The nest keeper:** a friendly grown-up dino in an apron. Name her in a single constant; the placeholder is "Nana Tess". Draw her as SVG (idle and talking poses) in a preview-only art module like `exitArt.ts`/`keepArt.ts` (old-Safari-safe SVG, with an art test like the others). She stands at the hub nest. Talking to her does what the nest does today: hatch waiting eggs, pick a buddy, open the Nest Book.
- **The 4 new story cards** (`intro.ts`), replacing the "held onto N eggs" card:
  1. Rex escaped
  2. …with the whole clutch
  3. Eggs everywhere: the eggs scatter, with silhouettes of a raptor, bolt-baby, woolly, plesiosaur, pterodactyl and a "?", and "…and they're not all dinos!"
  4. Bring them home: 3 egg slots light up one at a time, "reach the gate · find the clutch · beat every banana"
- **`tour.ts` walkthrough**, with the keeper's one-line bubbles:
  1. The arrow goes to the keeper: "You brought eggs home! Let's hatch one."
  2. A guided hatch of the first waiting egg.
  3. **Make buddy** is highlighted and required.
  4. The perk card: "<Name> <perk>. Every kind of baby has its own trick, and rarer babies do it better."
  5. "You've got N more eggs!", then Hatch them all! and the group photo.
  6. "Every level has 3 eggs to earn. Look for the egg slots behind each door."
  7. The arrow to the World 1 door, as today.
  Each step is worked out from the save where possible (only the end is stored, as today).
- Live is unaffected.

### PR 8: Wrap
- `docs/arni-2-changelog.md`: flip the Milestone 5.5 lines to `done` (rewrite any that drifted). Update `docs/arni-babies.md`. In `docs/arni-2-plan.md`, mark the 5.5 milestone row ✅ (built; real-iPad check still to do) and note any decisions made while building.
- A full Playwright run of the whole flow in preview: `?dev=beat10` → Move into the World Hub → the intro cards → the walkthrough → the World 1 door → play level 1 to the end (use the dev panel or `?level=` jumps where allowed) → end-screen hatching → the level list slots. Screenshots of each step.
- Fix small integration bugs found on the way. List anything bigger as a risk; don't fix it.

## Rules for AUTHOR agents

1. **Worktree.** Work only in your worktree (the orchestrator creates it: `$S/pr<N>`, your branch, `--no-track`). Never touch `/Users/collin/dev/superior-series` (a shared checkout other agents use). Run `pnpm install --prefer-offline` once in the worktree.
2. **Tests first.** Write the failing tests in `src/test/arni/`, run them, and see them fail for the right reason. Then implement. Pure logic goes in `src/lib/arni/`; Phaser scenes stay thin adapters.
3. **Green gate.** `pnpm lint`, `pnpm typecheck` and the FULL `pnpm test` must pass. Machine load can make slow suites (catan ai, reachability) time out: if a timeout is unrelated to you, rerun that file alone and note it in the PR. No `any`, and no lint disables.
4. **Rules that always apply.**
   - Everything new is gated by `isPreview()`. The live v1 save (`saveV1.ts`) is frozen, and live behavior must stay exactly the same.
   - Use `gameStorage()`, never `localStorage`.
   - Safari 12: no `replaceAll`, `matchAll`, `.at()`, `structuredClone`, `Object.hasOwn`, `Promise.allSettled`, `ResizeObserver`, `?.` in plain page scripts, or flex `gap`/`inset` in CSS.
   - Preview-only art loads from its own module list, never the live `ASSETS` manifest.
   - Keep update loops cheap (old iPads).
5. **Live equivalence test (required).** Add a vitest test (e.g. `src/test/arni/<topic>.live.test.ts`, or a `describe("preview off is unchanged")` block) that exercises every shared function or path you changed with the preview OFF. Assert the outputs equal golden values captured from the code BEFORE your change. Write it first and run it against the unchanged code: it must pass both before and after. For scene-only changes, pin the pure inputs and outputs the scene uses with the preview off.
6. **Headless Playwright smoke test.**
   - Start the dev server in your worktree in the background: `pnpm dev --port <your port> --strictPort`.
   - Use `playwright-core` from `$S/pw/node_modules/playwright-core`, with `executablePath: ~/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell`.
   - Put your script in `$S/smoke/pr<N>.mjs` (never in the repo) and screenshots in `$S/shots/pr<N>/`.
   - URL: `http://localhost:<port>/superior-series/arni/?preview=on` plus dev params (`dev=beat10`, `level=N` is 1-based, and the sandboxes; see `hub.ts`/`devPanel.ts`/`BootScene.ts`). Seed the preview save through the page's storage when that's quicker.
   - Take screenshots of the affected flow with the preview ON, plus one with `?preview=off` showing the live screen is unchanged.
   - Headless quirk: bodies move several times further than the logic dt, so don't trust distances. Stop the dev server when done.
7. **Publish the screenshots.**
   - `git -C <your worktree> fetch origin pr-assets`
   - `git worktree add --detach $S/assets-pr<N> origin/pr-assets`
   - Copy the screenshots to `arni-m55/pr<N>/`, commit them ("PR screenshots: …") and `git push origin HEAD:pr-assets`. If the push is rejected, `git pull --rebase origin pr-assets` and retry.
   - Remove that worktree.
   - Embed them as `https://raw.githubusercontent.com/collincchoy/superior-series/pr-assets/arni-m55/pr<N>/<file>.png`.
8. **Open the PR.** Use `gh pr create --base <base branch> --head <your branch>`, with the title `feat(arni): … (preview only)`.
   - The body has: a summary; the acceptance criteria as a checklist; test counts (vitest files/tests passed, before → after, and the new tests); the live-equivalence note; the screenshots; and known risks.
   - End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
   - End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Use small, clear commits.
9. **Never** merge, push to main, force-push, or retarget another PR.
10. **Your final report:** PR number and URL, branch, head SHA, vitest counts (before → after), the new test files, screenshot URLs, any deviations from the criteria, and open risks.
11. **Review fixes (later, by message).**
    - Verify each 🤖 finding yourself. Fix the real ones test-first.
    - Run `gh pr view <n> --json state` before pushing (stop if it's merged).
    - Push normal commits, then reply in each comment's thread: "Fixed in <sha>" or "Not changing: <why>". Prefix the reply with 🤖.
    - Report back the new head SHA, what was fixed and what was declined.
12. **Parent moved:** when told to, `git merge origin/<parent branch>` (no rebase), resolve, re-run the green gate and push.

## Rules for REVIEWER agents (adversarial, read-only on code)

- Check out the PR head detached: `git worktree add --detach $S/review-pr<N> <head sha>`. Run `pnpm install --prefer-offline`. Review only this PR's diff: `git diff <base branch>...<head sha>`.
- **Hunt for:**
  - correctness bugs and edge cases;
  - acceptance criteria that are missing or faked;
  - leaks into live behavior with the preview off;
  - save corruption or lost babies;
  - Safari 12 API use;
  - tests that would pass without the change, or that only test mocks;
  - per-frame cost on old iPads;
  - `CLAUDE.md` rules (no `any`, TDD, lint);
  - scenes that hold logic that belongs in pure modules.
- **Verify every finding before you post it:** run the tests, write a throwaway test in your review worktree (never pushed), or trace the code exactly. Drop anything you can't back up.
- Severity: **BLOCKING** (a bug, a missed criterion, a live leak, a rule break) or **NIT**.
- **Post one GitHub review** with inline comments anchored to the current head SHA:
  `gh api repos/collincchoy/superior-series/pulls/<n>/reviews --input <json>`, with `{"commit_id":"<head sha>","event":"COMMENT","body":"🤖 Adversarial review round <r>: <k> blocking, <m> nits","comments":[{"path":"…","line":<line in the new file>,"side":"RIGHT","body":"🤖 [BLOCKING] …"}]}`.
  Every comment body starts with 🤖. Lines must be in the diff; put anything else in the review body.
- **Return:** the review URL, the head SHA you reviewed, and a numbered list (severity, file:line, the problem, the failure scenario, a suggested fix). Say "NO BLOCKING FINDINGS" if there are none.
- **Rounds 2–3:** review the new commits since your last SHA. Check each earlier BLOCKING finding is really fixed. Don't re-raise declined NITs; you may re-raise a declined BLOCKING finding once, with evidence.
- Never push, commit to the PR or merge. Remove your worktree at the end of your last round.
