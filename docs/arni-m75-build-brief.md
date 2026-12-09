# Milestone 7.5 (audit fixes and power rules): brief for author and reviewer agents

Repo: collincchoy/superior-series. The design is in `docs/arni-2-plan.md`: read "Milestones 7.5 and 7.6: the audit follow-up" first (its decisions table and rules), then "Power-ups (from amber)", "Eggs → babies → buddies" and `CLAUDE.md`. The audit that led here is summarized in that section.

Scratch root: `S=/private/tmp/claude-502/s/721547170639/scratchpad/m75`.
**No milestone branch.** Every PR targets `main` directly and stays behind the preview flag unless its criteria say otherwise.

## Branches and waves

| PR | Branch | Wave | Worktree | Port |
| --- | --- | --- | --- | --- |
| A1 Move-in gate | feat/arni-m75-move-in-gate | 1 | `$S/prA1` | 4711 |
| A2 Death and respawn | feat/arni-m75-respawn | 1 | `$S/prA2` | 4712 |
| A4 Chase starts | feat/arni-m75-chase-start | 1 | `$S/prA4` | 4714 |
| A8 Big Climb gap | feat/arni-m75-big-climb-gap | 1 | `$S/prA8` | 4718 |
| C0 Level tooling | feat/arni-m75-level-tooling | 1 | `$S/prC0` | 4720 |
| A3 Boss bug fixes | feat/arni-m75-boss-fixes | 2 | `$S/prA3` | 4713 |
| A5 Power HUD and hints | feat/arni-m75-power-hud | 2 | `$S/prA5` | 4715 |
| A6 Visual fixes | feat/arni-m75-visual-fixes | 2 | `$S/prA6` | 4716 |
| A7 Perf pass | feat/arni-m75-perf | 2 | `$S/prA7` | 4717 |
| B3 SPECIAL stacking | feat/arni-m75-special-stacking | 2 | `$S/prB3` | 4723 |
| D1 Boss hard-mode hooks | feat/arni-m75-boss-hooks | 2 | `$S/prD1` | 4730 |
| E1 Replay flow basics | feat/arni-m75-replay-flow | 2 | `$S/prE1` | 4740 |
| B1 Until-hit powers | feat/arni-m75-until-hit | 3 | `$S/prB1` | 4721 |
| B2 Ground pound base move | feat/arni-m75-pound-move | 3 (after B1) | `$S/prB2` | 4722 |
| B4 Perks and upgrades | feat/arni-m75-perks | 3 (after B2) | `$S/prB4` | 4724 |

Each worktree starts from `origin/main` as it stands when the PR starts. PRs in a wave run in parallel and must not depend on each other. Expect small conflicts in shared files (`LevelScene.ts`, `levels/index.ts`, `devPanel.ts`, `sfx.ts`): keep additions in their own lines or blocks, and never reorder or reformat other code. If `main` moves under you, rebase onto it before opening the PR.

## Acceptance criteria

### A1: Move-in gate (release blocker)
- Preview on, `movedIn` false: beating `w2-5` never starts `w3-1`. "Next Level" is replaced by going back to the map (where the Move-in button shows). `nextLevelIndex` (or a new pure helper it calls) takes the save's `movedIn` into account; tested.
- The old level map (pre-move-in) never selects or navigates to a level it can't draw (anything past the 10 v1 levels); keyboard ←/→ included. Tested as a pure function where possible.
- After moving in, replaying `w2-5` no longer says "Rex is beaten for good!" (`bossInfo.ts:35`, `VictoryScene.ts:66`): use a line that fits "Rex escaped" (e.g. "Rex got away… again!"). Preview off: unchanged.

### A2: Death and respawn
- The pause menu can't leave a second respawn queued: either it can't open during the death spin, or "Back to Checkpoint" cancels the pending `delayedCall` from `die()`. Test the pure part; verify in the browser.
- The pterodactyl catch (`buddy.ts` `isSafeGround`) never returns Arni onto a `balloon` tile. `lastSafe` is cleared on respawn, is never behind a chase front, and is never outside a closed boss arena (fall back to the checkpoint then). Tested.
- The Power Pack's starting power is given again after a game over respawn (preview only).

### A3: Boss bug fixes
- Rex's "spread" summons (`bossSummons.ts:65`) land inside the arena for any count; tested for counts 1–4 across all v1 Rex arenas. **This changes live play in v1 levels 6–10:** gate it behind `isPreview()` and say so in the PR (the user decides about live later).
- Check in the browser whether Rex can hop through the arena gate after a hit against it (`boss.ts:252`, `bossDef.ts:134`). If yes, clamp him to the arena (pure function, tested). Report what you saw either way.
- "Get them, minions!" plays only in fights that summon minions (`bossVoices.ts:49`). Remove the unused `crack` action (`bossDef.ts:55`, `Boss.ts:203`).

### A4: Chase starts
- `chase.ts`: the chase doesn't advance until Arni first moves (any input that moves him), with a cap so it can't wait forever (start anyway after ~6 s), and a short "RUN!" cue when it starts. Respawns follow the same rule. Pure, tested.
- Before the front is on screen, a rumble and a snow spray (storm puffs on the Airship Chase) show at the left edge of the view, growing as it nears. Cheap: a few reused particles, no per-frame allocation.
- Works for both Avalanche Pass (`w3-4`) and The Airship Chase (`w5-4`) and the `chase` sandbox.

### A5: Power HUD and hints
- The HUD ring (`HudScene.ts:283`) divides by the duration actually granted (perk and upgrade included). Pure `badgeFraction` takes it; tested.
- Pickup hints (`LevelScene.ts:146-159`) say the touch words ("Tap SPECIAL", "WHIP") when touch controls are showing and the key names otherwise; one pure function, tested for both.
- HUD badges keep fixed slots (no sliding when one ends).
- Sounds in `sfx.ts` (with goat bleats, the bleat test must pass): a tick each second for a timed power's last 3 s, and a fizzle when it ends.
- A light effect on Arni while fire (a few embers) or pound (a dust ring under him) is on. Preview only. No new per-frame allocation.

### A6: Visual fixes
- The shop's cards fit any count (two rows, or a scroll with arrows) with the 6 hats after the Goat King; test the layout math.
- Hub spacing (`decorations.ts` / `hubLevel.ts`): the hard mode door no longer crowds the World 4 door, and the Sky Rex statue no longer overlaps the World 5 door (at least a tile of air between everything). A test that no two hub props overlap.
- The map node colour knows the `ship` theme (`LevelSelectScene.ts:190`).
- World level lists label levels by world ("3-1"…"3-5", "K-1"… for the Keep) instead of the play number. Preview only.
- Sky Rex's split dash gets its own pose (or speed lines on the charge pose) and a "SPLIT DASH!" bubble on the wind-up (`skyRex.ts:342`, `bossVoices.ts`).

### A7: Perf pass
- `Water.ts` redraws only when the surface or tide moved since the last frame; `Chase.ts` the same for the front.
- No per-frame array or rect creation in `Mechanisms.ts:101`, `Enemies.ts:275` (`walkerRects`), `Enemies.ts:372-385`, and `arniRect()` (reuse objects).
- Cap concurrent hit/defeat/frozen-spin tweens in `Enemies.ts`.
- Behavior unchanged: existing tests stay green; add tests for any pure helper you extract.

### A8: The Big Climb's left gap
- `w3-2.ts`: the one-tile hole in the ledge under the middle checkpoint (row 21, `##.#####`, col 2) is widened so Arni passes cleanly, by a jump and by a claw climb up the left wall. Check Arni's body width (`bodyFor`/`bodyFit.ts`) and make the hole at least that plus a tile.
- The pocket under that ledge (rows 22–26, left side; icicles and one gem) gets a reason to visit (e.g. move one clutch egg or an amber there, with a gem trail) or is filled in. Keep the level's 3 eggs, its checkpoints, and reachability green.
- Screenshot the spot in the browser (`?preview=on&level=12`) before and after.

### B1: Until-hit classic powers (after wave 2 merges)
- Preview on: fire, sword and pound (the pound shockwave power) last until Arni takes a hit (a hit that a buddy's fluff guard blocks doesn't count), not 20 s. Mega Arni stays timed. Losing the last heart still clears them. Preview off: unchanged (pin with golden tests).
- The HUD shows those badges with no ring. The Plesiosaur perk and the "Longer Powers" upgrade keep working for Mega only until B4 reworks them.
- `powerups.ts` tests first.

### B2: Ground pound as a base move (after B1)
- Preview on: ↓ in mid-air always slams, without the power. The slam breaks what's directly underfoot (crates, boulders, amber), cracks thin ice at once, and presses a new **pound switch** tile (pick an unused letter, add it to the legend and `TILE_PROPS`, with art). The pound amber now adds the **shockwave** (today's minion hit within 150 px, startling fainting goats, stunning a kid-goat herd).
- Reachability treats the slam as a base ability (it may open crates and boulders from above).
- **Check Worlds 1–2 and every other level:** no egg, secret or shortcut becomes reachable earlier than intended because anyone can now break blocks from above. List any you find in the PR; don't change maps unless trivial and called out.
- Preview off: unchanged.

### B3: SPECIAL stacking
- A classic fire never displaces a level-long SPECIAL power (jet pack, dig claws, ice breath): Power Pack and Lucky Amber skip fire while one is held, and a level lint fails if a level places a fire amber in a level that also has one of those. Tested.

### B4: Perks and upgrades rework (after B2)
- Plesiosaur becomes **Tough powers**: a classic power survives 1 hit (common), 2 hits (rare), or 1 hit that comes back at each checkpoint (super-rare). It also makes Mega Arni and ice-breath freezes last longer (today's 25/40/60%). Perk text updated.
- "Longer Powers" becomes **Sticky Powers**: keep your classic power through a game over. Same purchase id, new name and blurb; saves keep what they bought.
- **Lucky Amber**: each beaten minion has a small chance (start at 10%) to drop a power bubble (a classic power); never during a level-long SPECIAL (B3). Tested with a seeded random.
- Preview only; the live game keeps the old behavior.

### C0: Level tooling
- `LevelDef.previewRows?`: when set and the preview is on, the level uses those rows; the live game keeps `rows`. Tests that `rows` is what preview-off sees.
- A level budget test for every level in play (preview): minion counts per world (W1 5–10, W2 12–25, W3 8–14, W4 8–12, W5 12–22, Keep 10–16, boss levels 3–8), more than 3 minions except boss levels, at least one hazard tile in every level from World 3 on, checkpoints at least ~35 columns (or rows, in tall levels) apart. **Today many levels fail it**: put each failing level on an explicit known list with the reason, so the test passes now and 7.6 shrinks the list to zero. The test fails if a level on the list starts passing (so the list stays honest).
- `scripts/arni-minimaps.ts` (runnable with the repo's tooling; add a `pnpm` script) writes one SVG per level to a folder you pass: solid, one-way, hazards, water, wind/currents, amber, doors, enemies, eggs, nest, boss, start, checkpoints, in clear colours. A smoke test that it runs for one level.
- `level/skyLint.ts` `walkersNearStart` follows chained drops (cloud to cloud) and drops spawns placed in the air to where they land; Cloud Steps (`w5-1`) then fails it, so fix that start Bunchling in `w5-1.ts` (move it), and take `w3-2` off its known list if it passes.

### D1: Boss hard-mode hooks
- Every boss setup takes `hard: boolean` and a `difficulty` that may go past 10 (cap at 15). Banana Split's `dizzyMs`, `wobbleMs`, `hopMs`, Captain Plantain's `stunMs`, `aimMs`, the Goat King's `hitsPerPhase` and Sky Rex's volley/pace tables are derived from them instead of fixed. With today's inputs (`hard` false, today's difficulties) every value is exactly what it is now: pin with golden tests. No hard content yet.

### E1: Replay flow basics
- The end card shows a **Retry** button when the level still has a missing trophy (Map, Retry, Next; Next stays the main button). Layout math in `victory.ts`, tested.
- Each hub door shows its world's trophy count (e.g. "11/15") under the name. Pure function from the save, tested.
- On touch, the world list's first tap on a level selects it (showing its summary line) and a second tap plays it. Keyboard unchanged.
- The hub starts at the last door used (saved per session is fine) instead of the start spot, except the first visit after moving in and after the ending.

## Rules for AUTHOR agents

1. **Worktree.** The orchestrator created yours at `$S/pr<X>` on your branch, from `origin/main`. Work only there. Run `pnpm install --prefer-offline` once.
2. **Tests first.** Write the failing tests in `src/test/arni/`, run them, see them fail for the right reason, then implement. Pure logic goes in `src/lib/arni/`; Phaser scenes stay thin adapters.
3. **Green gate.** `pnpm lint`, `pnpm typecheck` and the FULL `pnpm test` must pass. If a slow suite times out under load and it's unrelated, rerun that file alone and note it. No `any`, no lint disables.
4. **Rules that always apply.**
   - Everything new is preview only (`isPreview()`); the live game, save and screens stay exactly the same unless your criteria say otherwise.
   - Use `gameStorage()`, never `localStorage`.
   - Safari 12: no `replaceAll`, `matchAll`, `.at()`, `structuredClone`, `Object.hasOwn`, `Promise.allSettled`, `ResizeObserver`, or flex `gap`/`inset` in CSS.
   - Preview-only art loads from its own module list, never the live `ASSETS` manifest. SVGs must be old-Safari safe (follow the existing art tests).
   - Keep update loops cheap (old iPads): no per-frame allocation in hot paths.
   - Keep to your PR's scope. If something is ambiguous or needs a behavior decision the plan doesn't cover, **stop and report back** with the question rather than guessing.
5. **Live equivalence.** If you change any shared function or path, add a test that pins its preview-off outputs (golden values from before your change).
6. **Check it in a browser yourself** (`pnpm dev --port <your port> --strictPort` in the background; `?preview=on&level=<n or sandbox>`; the dev panel is the backtick key). Loading takes 20–30 s on the dev server. Keep it short; stop the dev server when done.
7. **Commit and open the PR.** Small, clear commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push your branch and `gh pr create --base main --head <your branch>`, titled `fix(arni): …` or `feat(arni): … (preview only)`. Body: a summary, the acceptance criteria as a checklist, vitest counts (before → after), the live-equivalence note, decisions you made, and known risks. End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
8. **Never** merge, push to `main`, force-push someone else's branch, or retarget a PR.
9. **Final report:** PR number and URL, branch, head SHA, vitest counts, new test files, how to see it in the browser, deviations, decisions the user should know about, and open risks.
10. **Review fixes** (later, by message): verify each 🤖 finding yourself, fix the real ones test-first, check `gh pr view <n> --json state` before pushing, push normal commits, reply in each thread ("🤖 Fixed in <sha>" or "🤖 Not changing: <why>"), and report the new head SHA.

## Rules for REVIEWER agents (adversarial, read-only on code)

- Check out the PR head detached: `git worktree add --detach $S/review-<X> <head sha>`, `pnpm install --prefer-offline`. Review only the PR's diff: `git diff origin/main...<head sha>`.
- Hunt for: correctness bugs and edge cases; acceptance criteria missing or faked; leaks into live behavior with the preview off; save corruption; Safari 12 API use; tests that would pass without the change or only test mocks; per-frame cost on old iPads; `CLAUDE.md` rules (no `any`, TDD, lint); logic in scenes that belongs in pure modules; soft-locks.
- Verify every finding before posting it (run tests, a throwaway test in your review worktree, or an exact trace). Drop anything you can't back up.
- Severity: **BLOCKING** or **NIT**. Post one GitHub review with inline comments at the head SHA (`gh api repos/collincchoy/superior-series/pulls/<n>/reviews --input <json>`, event `COMMENT`, body starting "🤖 Adversarial review round <r>"). Return the review URL, SHA and a numbered list, or "NO BLOCKING FINDINGS".
- Never push, commit or merge. Remove your worktree at the end.
