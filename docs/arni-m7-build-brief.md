# Milestone 7 (World 5: Sky and the ending): brief for author and reviewer agents

Repo: collincchoy/superior-series. The design is in `docs/arni-2-plan.md`: read "World 5: Sky" (with its "Decided 2026-12-09" list), the "Story" section's ending, "Power-ups", "Eggs → babies → buddies" and "Milestone 7 build order". Read `CLAUDE.md` too. Earlier worlds are the best models: World 4 (Lagoon) and World 3 (Frozen Peaks), whose code, tests, art modules, sandboxes and lab pages you should copy the shape of.

Scratch root: `S=/private/tmp/claude-502/s/364586403373/scratchpad/m7`.
Milestone branch: `claude/arni-v2-milestone-7-dbf866` (on origin). Every PR targets it; it merges to `main` at the end.

## Branches

| PR | Branch | Base | Worktree | Port |
| --- | --- | --- | --- | --- |
| A Sky terrain | feat/arni-m7-sky-terrain | milestone | `$S/prA` | 4701 |
| B Mega Arni | feat/arni-m7-mega | milestone | `$S/prB` | 4702 |
| C Sky minions | feat/arni-m7-sky-minions | milestone | `$S/prC` | 4703 |
| D Sky Rex | feat/arni-m7-sky-rex | milestone | `$S/prD` | 4704 |
| E Music | feat/arni-m7-music | milestone | `$S/prE` | 4705 |
| F Sky levels | feat/arni-m7-sky-levels | milestone (after A–E merge) | `$S/prF` | 4706 |
| G Ending | feat/arni-m7-ending | milestone (after A–E merge) | `$S/prG` | 4707 |

A–E run in parallel and must not depend on each other. Expect small merge conflicts in shared registries (`legend.ts`, `levels/index.ts`, `devPanel.ts`, `assets.ts`, `sfx.ts`): keep your additions in their own lines or blocks, and never reorder or reformat other code.

**Reserved level letters** (use only your own): cloud `+`, bobbing island `Q`, balloon platform `0` (A); Mega amber `x` (B); Bananacopter `e`, Balloon Bunch `9` (C). Sky Rex reuses `K` like the other bosses (D). The `sky` theme already exists in the `Theme` union (`assets.ts`) with no art yet: A gives it tiles and a backdrop; others may use `theme: "sky"` in sandboxes.

## Acceptance criteria

### A: Sky terrain
- `+` **cloud**: a one-way platform (jump up through it, stand on it), like `=`. Landing gives a small squash and a puff; no bounce; no drop-through with ↓. Collision tests.
- `Q` **bobbing island**: a solid moving platform that bobs slowly up and down (a few tiles of travel, smooth), carrying Arni and minions like the existing moving platforms (`platforms.ts`, `H`/`V`). Pure motion function, tested.
- `0` **balloon platform**: a platform that wobbles for ~1 s after Arni lands, pops (sound, burst), and grows back after ~4 s, like thin ice (`ice.ts`). Pure state machine, tested. It never grows back into Arni.
- Reachability (`reachability.ts`) understands clouds (standable from above), islands and balloons, so F's levels can be linted. Be conservative: a balloon counts as standable; an island counts at its highest-reach position only if a test shows that's safe, otherwise at its rest position.
- The `sky` theme: SVG art for ground (a cloud-topped floating rock), clouds, islands, balloon platforms, and a two-layer backdrop (sky gradient and distant clouds), plus a backdrop that works for tall levels. Preview-only art module (`skyArt.ts`, like `lagoonArt.ts`) with an art test. Goat mode: terrain is unchanged as in other worlds.
- A sandbox level (`skyTestLevel.ts`, `?level=sky` or the dev panel) showing all three.
- `docs/arni-sky-lab.html`: a lab page like `arni-lagoon-lab.html` showing the tiles in a little scene, for the user's sign-off.

### B: Mega Arni
- Amber `x` gives **Mega Arni**: a `transform` power (`powerups.ts`), ending any other transform (Baby Arni). Twice the size for 10 s (timed, so the plesiosaur perk and shop upgrade extend it), and invincible.
- Touching a minion beats it (counts for the All baddies trophy as a normal kill). He smashes breakable blocks (crates, amber, crumble, boulders where breakable) but never terrain.
- Against a boss, a stomp is one normal hit: he can't skip a fight or deal more than one hit per stomp. He doesn't take damage from the boss.
- **Tight spaces:** he grows only if there's room; if the space around him gets too tight (a low ceiling), he shrinks back early. Pure function for "room to be Mega" with `bodyFit.ts`, tested. Shrinking never leaves Arni stuck in a wall.
- Reachability never relies on Mega (it's an optional reward; a test or lint rule enforces that no egg needs it).
- A pose and sprite for Mega Arni (Arni scaled with a little extra flair, e.g. a glow), a HUD badge, a recipe in `sfx.ts` (grow, stomp, shrink), a first-pickup hint, and the legend letter. Goat mode: a giant goat Arni.
- A sandbox (`?level=mega` or the dev panel) with amber, minions, crates and a low ceiling.

### C: Sky minions
- `e` **Bananacopter**: flies a sine-wave patrol (back and forth, bobbing), ignores gravity, turns at walls or its patrol range. Stomp or whip it to beat it; touching it from the side hurts. Pure AI in `enemyAi.ts` (or a new `skyMinions.ts`), tested.
- `9` **Balloon Bunch**: a Bunchling under 2 balloons, floating gently up and down in place. A whip, a fire roar or a stomp pops one balloon (a stomp also bounces Arni like any stomp). Once both are popped it drops and becomes a normal Bunchling. Ice breath freezes it in the air like any minion. It counts once for All baddies (when the Bunchling is beaten). Pure logic, tested.
- Both count in `placedMinions` (accolades), work with ice breath (freezing), the foes-left cues and the LAST ONE marker, and have goat-mode looks (goats on a propeller cap / goats on balloons) and bleats.
- Art (SVG, preview-only module), sounds (`sfx.ts`: propeller whirr, balloon pop), and a sandbox (`?level=skyMinions` or the dev panel).

### D: Sky Rex
- A `skyRex` boss in the boss framework (`bossDef.ts`, `systems/Boss.ts`), on the airship deck. Read how Rex (`boss.ts`), Banana Split (`bananaSplit.ts`) and Captain Plantain (`plantain.ts`, `cannon.ts`) work, and reuse their pieces rather than copying them.
- **3 phases**, each adding one borrowed move to Rex's own (his charge, jump and taunts):
  1. Rex's own moves plus **Banana Split's split dash** (a fast dash across the deck).
  2. Plus **Captain Plantain's cannonballs**, which Arni whips back to stun him.
  3. Both together, faster.
- More health than v1 Rex; vulnerable windows like the others. Scales with `difficulty` (hard mode will pass a higher one in Milestone 8). One-line taunts in speech bubbles, as today.
- Beating him is a normal boss win (the level's goal), and the world's super-rare is that level's enemies egg as usual. The ending sequence itself is PR G: expose a clean hook (e.g. the level def or boss id) that G can use.
- Art: Sky Rex (Rex with a flying helmet, goggles and a scarf, or similar), the airship deck tiles and backdrop (a preview art module and `docs/arni-skyrex-lab.html`). Goat mode: a crowned billy goat with goggles. A voice in `bossVoices.ts` / `sfx.ts`.
- Pure logic tested first (phase changes, attack scheduling, the whip-back cannonball, the split dash).
- A sandbox (`?level=skyrex` or the dev panel).

### E: Music
- Three new tunes in the `music.ts` format: **Sky** (breezy, airy, light), **final boss** (big and dramatic; Rex's theme remixed), and **ending** (warm, celebratory, a little sentimental; for the Golden Egg and the credits).
- `theme === "sky"` plays the Sky tune. Export the final-boss and ending tunes by id so D and G can pick them (D's boss level can say which tune it plays, the way the ship fight keeps the boss music). Each tune is added to the jukebox's "songs you've heard" (`decorations.ts`) once heard.
- Follow the tests for existing tunes (`music.test.ts`, `lagoonMusic.test.ts`, `keepMusic.test.ts`). Goat mode: like the others.

### F: The 5 Sky levels (after A–E are merged)
- World 5 in `WORLDS`, levels `w5-1`…`w5-5`, in the level shapes the plan gives: Cloud Steps (intro run), Skyfall (a fall through clouds while dodging), Storm Tower (keys, vertical), The Airship Chase (autoscroll with `chase.ts`), Rex's Airship (Sky Rex). Power-ups: wings, jet pack, Mega Arni (optional).
- Each level: 3 eggs, the goal nest (levels 1–4) or the boss arena (5), checkpoints, every minion beatable, everything reachable. Pins in `pinned.ts` for Sky's rares and super-rare. All existing level tests pass for the new levels.
- Level size and entity counts no bigger than the largest existing levels.

### G: The ending (after A–E are merged)
- Beating Sky Rex in `w5-5` (preview) plays the ending: the Golden Egg hatches (a scripted hatch with a golden shell), Rocco is saved and becomes the buddy, party title cards, then a credits scroll, then back to the hub with confetti. Skippable with a tap after the first viewing.
- Rocco's roar beam (`ROCCO_BEAM` in `babies.ts`): with Rocco as buddy, SPECIAL makes his tummy lights flash, he roars and fires a beam across the screen that beats minions (not bosses). Usable as often as you like (with the timing in `ROCCO_BEAM`).
- The save records `hardUnlocked` (sanitizer and tests). The hard mode door appears in the hub after the ending, saying "coming soon".
- Decorations: statues for Banana Split, Captain Plantain and Sky Rex (`decorations.ts`), with "?" signposts like the others.
- Credits text: "Made by Collin & Claude", "Ideas and testing by" with placeholder kids' names in one constant, then the cast (bosses and a parade of babies).
- Dev panel: "Beat Sky Rex (play the ending)".

## Rules for AUTHOR agents

1. **Worktree.** The orchestrator created yours at `$S/pr<X>` on your branch. Work only there. Run `pnpm install --prefer-offline` once.
2. **Tests first.** Write the failing tests in `src/test/arni/`, run them, see them fail for the right reason, then implement. Pure logic goes in `src/lib/arni/`; Phaser scenes stay thin adapters.
3. **Green gate.** `pnpm lint`, `pnpm typecheck` and the FULL `pnpm test` must pass. If a slow suite times out under load and it's unrelated, rerun that file alone and note it. No `any`, no lint disables.
4. **Rules that always apply.**
   - Everything new is preview only (`isPreview()`); the live v1 game, save and screens stay exactly the same.
   - Use `gameStorage()`, never `localStorage`.
   - Safari 12: no `replaceAll`, `matchAll`, `.at()`, `structuredClone`, `Object.hasOwn`, `Promise.allSettled`, `ResizeObserver`, or flex `gap`/`inset` in CSS.
   - Preview-only art loads from its own module list, never the live `ASSETS` manifest. SVGs must be old-Safari safe (follow the existing art tests).
   - Keep update loops cheap (old iPads): no per-frame allocation in hot paths.
   - Keep to your PR's scope. If something in the criteria is ambiguous or seems to need a behavior decision the plan doesn't cover, **stop and report back** with the question rather than guessing.
5. **Live equivalence.** If you change any shared function or path, add a test that pins its preview-off outputs (golden values from before your change).
6. **Check it in a browser yourself** if you can (`pnpm dev --port <your port> --strictPort` in the background, `?preview=on&level=<your sandbox>`). The orchestrator runs the full browser smoke test at the checkpoint, so don't spend long on this; stop the dev server when done.
7. **Commit and open the PR.** Small, clear commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push your branch and `gh pr create --base claude/arni-v2-milestone-7-dbf866 --head <your branch>`, titled `feat(arni): … (preview only)`. Body: a summary, the acceptance criteria as a checklist, vitest counts (before → after), the live-equivalence note, decisions you made, and known risks. End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
8. **Never** merge, push to `main` or the milestone branch, force-push, or retarget a PR.
9. **Final report:** PR number and URL, branch, head SHA, vitest counts, new test files, sandbox URL, deviations, decisions you made that the user should know about, and open risks.
10. **Review fixes** (later, by message): verify each 🤖 finding yourself, fix the real ones test-first, check `gh pr view <n> --json state` before pushing, push normal commits, reply in each thread ("🤖 Fixed in <sha>" or "🤖 Not changing: <why>"), and report the new head SHA.

## Rules for REVIEWER agents (adversarial, read-only on code)

- Check out the PR head detached: `git worktree add --detach $S/review-<X> <head sha>`, `pnpm install --prefer-offline`. Review only the PR's diff: `git diff origin/claude/arni-v2-milestone-7-dbf866...<head sha>`.
- Hunt for: correctness bugs and edge cases; acceptance criteria missing or faked; leaks into live behavior with the preview off; save corruption; Safari 12 API use; tests that would pass without the change or only test mocks; per-frame cost on old iPads; `CLAUDE.md` rules (no `any`, TDD, lint); logic in scenes that belongs in pure modules; soft-locks (Arni stuck, a level unwinnable, a boss that can't be beaten).
- Verify every finding before posting it: run the tests, write a throwaway test in your review worktree (never pushed), or trace the code exactly. Drop anything you can't back up.
- Severity: **BLOCKING** (a bug, a missed criterion, a live leak, a rule break) or **NIT**.
- Post one GitHub review with inline comments at the head SHA: `gh api repos/collincchoy/superior-series/pulls/<n>/reviews --input <json>` with `{"commit_id":"<sha>","event":"COMMENT","body":"🤖 Adversarial review round <r>: <k> blocking, <m> nits","comments":[{"path":"…","line":<n>,"side":"RIGHT","body":"🤖 [BLOCKING] …"}]}`. Lines must be in the diff; put anything else in the review body.
- Return: the review URL, the SHA reviewed, and a numbered list (severity, file:line, problem, failure scenario, suggested fix), or "NO BLOCKING FINDINGS".
- Round 2: review only the new commits; check each earlier BLOCKING is really fixed; don't re-raise declined NITs.
- Never push, commit or merge. Remove your worktree at the end.

## Carry-overs from checkpoint 1 reviews (added 2026-12-09)

F and G run in parallel, so each owns its own files:

**F (levels) also:**
- `songForLevel` and `LevelSelectScene`'s tile colour know the `airship` theme (Sky Rex's deck, from PR D). The airship run-up plays the Sky tune.
- A test that beating a Sky level makes the Sky tune heard on the jukebox.
- Level lints, asserted for every level in play:
  - every level with a Mega amber `x` is still fully reachable with its crates, boulders and crumble removed (Mega smashes what he runs into);
  - a Bananacopter `e` has one clear tile above and below its ±36 px patrol band;
  - islands pass `islandClearance` (from PR A).
- Level ids are `w5-1`…`w5-5`; `w5-5` is Rex's Airship with `boss: "skyRex"`. Pins for the Sky babies in `pinned.ts`.
- Don't touch `decorations.ts`, `BOSS_SONGS` or the boss voice: those are G's.

**G (ending) also:**
- `BOSS_SONGS.skyRex` and Sky Rex's voice `music` use `FINAL_BOSS_SONG` (PR E). Drop the `w5-5` hard-coded `FINAL_BOSS_SONG` line in `decorations.ts`, and make `ENDING_SONG` count as heard once the ending has played (`hardUnlocked`), not when `w5-5` is beaten.
- The ending triggers when `FINAL_BOSS` (`bossDef.ts`) is beaten in a real level (never in a dev sandbox); use `Boss.onDefeated` and `BOSS_INFO.skyRex`. Make the trigger a pure function of the level def and save, tested with a stand-in level def, because `w5-5` lands in PR F. The dev panel's "Beat Sky Rex (play the ending)" lets it be checked without F.
- Don't touch `levels/index.ts` or the level files: those are F's.
