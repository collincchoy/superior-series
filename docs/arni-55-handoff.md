# Milestone 5.5 (egg rescue rework): handoff

> **Done and archived 2026-12-08.** The whole stack (#75–#83, #86) was merged into main. Kept as a record of the build; the plan row for Milestone 5.5 in `arni-2-plan.md` has what is still left to check.

Status on 2026-12-08, when the session stopped for usage limits. The design is in `arni-2-plan.md` ("Eggs → babies → buddies" and "Milestone 5.5 build order"). The acceptance criteria and agent rules for every PR are in `arni-55-build-brief.md`. That brief's `$S` paths pointed at a session scratchpad that may be gone; recreate worktrees as described below.

## The PR stack (nothing merged; merge in this order)

| PR | Branch | Base | Head | Tests (vitest after) | Review |
| --- | --- | --- | --- | --- | --- |
| #75 Accolades core | feat/arni-55-accolades | main | 0b45bf8 | 108 files / 2412 | Checkpoint A, round 1: no blocking findings. Nits open: see below. |
| #76 Hybrid draw | feat/arni-55-hybrid-draw | feat/arni-55-accolades | 23aa964 | 110 / 2428 | Checkpoint A, round 1: no blocking findings. Nit fixed in 23aa964. |
| #78 Perks by rarity | feat/arni-55-perk-rarity | feat/arni-55-hybrid-draw | eceb326 | 112 / 2464 | Checkpoint B, round 1: 1 blocking (rare goat kid full heal) + 1 nit (checkpoint farming), both fixed in eceb326. **Round 2 not done.** |
| #79 Enemies-left cues | feat/arni-55-foes-left | feat/arni-55-perk-rarity | 9c6ba88 | 114 / 2483 | Checkpoint B, round 1: no blocking findings. 2 nits fixed in ca99b1c (per-frame caching, super bolt text). **Round 2 not done.** |
| #81 End-screen hatching | feat/arni-55-victory-hatch | feat/arni-55-foes-left | a3179a7 | 116 / 2506 | Checkpoint B, round 1: 1 blocking (stale hatch data soft-locks the hub nest) + 1 nit, both fixed in 6f4cc48. **Round 2 not done.** |
| #82 Level list slots + banner | feat/arni-55-egg-slots | feat/arni-55-victory-hatch | 877d9de | 118 / 2513 | Not reviewed (checkpoint C). |
| #83 Nest keeper + intro | feat/arni-55-intro | feat/arni-55-egg-slots | 2ff9bc5 | 120 / 2537 | Not reviewed (checkpoint C). **Needs the parent merged first: see step 1.** |
| PR 8 Wrap | feat/arni-55-wrap (not created) | feat/arni-55-intro | — | — | Checkpoint C smoke test + review. |

Every branch below #83 already has its parent's latest commits merged in. `?level=N` in dev is 1-based. Smoke screenshots are on the `pr-assets` branch under `arni-m55/pr2/` (checkpoint A) and `arni-m55/pr5/` (checkpoint B, 01–24).

## Decisions made while building (already in the code)

- **Boss levels (user, 2026-12-08):** every placed minion counts. "N bananas left behind!" flashes 6 tiles before the arena trigger if minions are still standing, and re-arms after backing off 8 tiles. Gate timing is unchanged. LAST ONE! never points past a closed gate or at the boss.
- Every v1 level (w1-1 … w2-5) is a boss (Rex) level. So the first start banner players see says "beat Rex", and the "reach the gate" wording shows on nest-goal levels like w3-1.
- **Super raptor "pulls amber":** amber is a block, so it pulls the power-up bubbles that come out of amber.
- **Common raptor magnet reach:** 3 tiles (192 px), down from 220 px.
- **Bolt-baby radar:** a common one points at on-screen eggs. Rare and super ones also point at the nearest off-screen egg, with no range limit. Super also points at the last minion.
- **Rare goat kid:** the golden heart comes back once per level, at a checkpoint, only when Arni is at full hearts.
- **Checkpoint perks** (regrowths, catches, the heart comeback) trigger only the first time each checkpoint lights.
- **End screen:** the baby is saved at the pop. Skip or quitting leaves the egg waiting at the nest. The very first baby auto-becomes the buddy (existing nest behavior), except in the new walkthrough, where Make buddy is required.
- **Level list:** slots also show on locked levels, as a teaser. The throne (w3b-4) keeps its old badges.
- **Nest keeper:** "Nana Tess" (a placeholder, in `NEST_KEEPER_NAME`); the art is a first pass. Her walkthrough lines show in a bubble pinned to the top of the screen. She stays a dino in goat mode.

## Remaining work, in order

1. **Merge #82 into #83 and resolve the conflicts.** `git merge origin/feat/arni-55-egg-slots` on feat/arni-55-intro conflicts in `scenes/HatchScene.ts` and `scenes/LevelScene.ts`. #81's fix (pure `hatchQueue` in `endHatch.ts`, where end-screen mode needs an explicit non-empty egg list; `openOverlay` launching with `{}`; data cleared on close) overlaps #83's new tour start data. Keep all three modes working: hub nest, end-screen queue, and the tour's guided hatch. Tour data must be explicit too, never stale `settings.data`. Add a test for mode selection with tour data. Re-run `pnpm check`. Check the soft-lock route without a reload: win w1-1 with a new accolade → Skip → Level Map → Nest Valley → open the nest. It must give the normal nest, or the tour step.
2. **Checkpoint B review, round 2 (Opus)** on #78/#79/#81 at the heads above. Check only the fix commits, and confirm the round 1 blocking fixes. At most 1 more round after that.
3. **PR 8 (wrap)**, branch feat/arni-55-wrap off feat/arni-55-intro, following the brief's "PR 8: Wrap":
   - flip the changelog lines to done, update `arni-babies.md`, and mark the 5.5 milestone row in the plan;
   - run the full Playwright flow: `?dev=beat10` → move in → intro cards → walkthrough → World 1 door → a level → end-screen hatching → level-list slots;
   - publish screenshots to `pr-assets/arni-m55/pr8/`.
4. **Checkpoint C review (Opus)** of #82, #83 and PR 8, with up to 3 rounds. Also look at the door-step arrow and the hub bubbles at other screen sizes, which aren't tested yet.
5. **The user's own checks:** the nest keeper art and name, the perk numbers (tune in Milestone 9), the Skip button size, and a real-iPad pass.

## Open nits (not blocking)

- #75: `accolades.ts:73`, `levelFoes` is only used in a test and its assertion restates the code. `hub.ts:44`, `moveIn` clears `foes` trophies earned before moving in (intended, but worth a comment).
- #76: `pickHatch` has no production caller left. Delete it, or keep its live test with the note that was added.
- #78: no unit tests cover the scene wiring (the checkpoint hook, the bubble pull, the off-screen arrow, the second golden heart). Only the smoke test covers it.

## How it was run (to continue the same way)

- Stacked branches, one git worktree each, created with `git worktree add --no-track -b <branch> <dir> origin/<parent>`. When a parent changes, merge the parent upward (never rebase or force-push), and check `gh pr view <n> --json state` before every push.
- Author agents on Sonnet; adversarial reviewers on Opus. Reviews and smoke tests happen only at checkpoints (A = PR 2, B = PR 5, C = PR 8). Reviewers post one 🤖 GitHub review per PR at its head SHA, and the authors reply 🤖 "Fixed in <sha>".
- Smoke tests use playwright-core installed in a scratch folder (never in the repo), with the cached `chromium_headless_shell-1243` binary and dev ports 4401–4418. Headless bodies move further than the logic dt, so don't trust distances.
