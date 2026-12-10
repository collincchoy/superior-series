# Milestone 7.6 (content rework): brief for author and reviewer agents

Repo: collincchoy/superior-series. The design is in `docs/arni-2-plan.md`: read "Milestones 7.5 and 7.6: the audit follow-up" first (decisions, rules, the budget rework, the 7.6 build order), then the sections your PR touches ("The new worlds", "Power-ups (from amber)", "Eggs → babies → buddies", "Coins and the shop", "Hub decorations", "Goats"), and `CLAUDE.md`. `docs/arni-m75-build-brief.md` shows how 7.5 ran; this brief replaces it for 7.6.

Scratch root: `S=/private/tmp/claude-502/s/148170071358/scratchpad/m76`.
**No milestone branch.** Every PR targets `main` directly and stays behind the preview flag unless its criteria say otherwise. The orchestrator merges each PR after an adversarial review and a gate against `main`.

## Decided for 7.6 (2026-12-10)

| Topic | Decision |
| --- | --- |
| Level budget | Minions **per screen of level length** (`level/budget.ts`, `DENSITY_BANDS`): W1 0.7–1.4, W2 1.5–3.5, W3 1.5–2.5, W4 1.5–2.5, W5 2.0–3.5, Keep 1.5–3.0; every non-boss level at least 4 minions. Boss levels: at most 8 placed in the arena; a run-up of 2+ screens holds at least its world's floor. No per-screen rule: put minions where the level wants them. The "10 left!"/"3 left!" cues and the All baddies trophy still count the whole level |
| Longer levels | Worlds 3–5 levels may be made **longer** (or taller) if the band needs the room. Keep the level id, its 3 egg spots' ids/count and save keys |
| World 2 | **No trimming.** Rotten Row and Rex's Throne keep their minions |
| Captain Plantain phase 2 | **His crew swings in**: banana pirates swing in on ropes and land on deck while he keeps firing |
| Rocco's beam | Gets a cooldown (start ~6 s, tuned in Milestone 9). Minions it beats **count** for All baddies |
| Goat mode coverage | **Goat them all**: snowballs, icicles, cannonballs and the ice-breath puff all get goat looks |
| One-run treats | Bought at Barnaby's, **spent on the next level you enter**, win or lose. Hold at most one of each |
| Missing-trophies board | Whip it, pick a level, and it **starts straight away** |
| Finale game over | Restart **the current stage**, with Sky Rex's health back to that stage's start |

## Branches and waves

| PR | Branch | Wave | Worktree | Port |
| --- | --- | --- | --- | --- |
| C1 Old pieces in new worlds | feat/arni-m76-old-pieces | 1 | `$S/prC1` | 4801 |
| D2 Banana Split | feat/arni-m76-banana-split | 1 | `$S/prD2` | 4802 |
| D3 Captain Plantain | feat/arni-m76-plantain | 1 | `$S/prD3` | 4803 |
| D4a Finale framework | feat/arni-m76-finale-stages | 1 | `$S/prD4a` | 4804 |
| E2 Living hub | feat/arni-m76-living-hub | 1 | `$S/prE2` | 4805 |
| E4 Buddy perk retune | feat/arni-m76-buddy-perks | 1 | `$S/prE4` | 4806 |
| F1 Goat-mode coverage | feat/arni-m76-goat-coverage | 1 | `$S/prF1` | 4807 |
| A9 7.5 follow-ups | feat/arni-m76-followups | 1 | `$S/prA9` | 4808 |
| C2a Foothills and Big Climb | feat/arni-m76-peaks-retune | 2 (after C1) | `$S/prC2a` | 4811 |
| C2b Icicle Caverns | feat/arni-m76-icicle-caverns | 2 (after C1) | `$S/prC2b` | 4812 |
| C2c Avalanche Pass | feat/arni-m76-avalanche-pass | 2 (after C1) | `$S/prC2c` | 4813 |
| C3a Banana Beach and Coral Drop | feat/arni-m76-lagoon-retune | 2 (after C1) | `$S/prC3a` | 4814 |
| C3b Sunken Ship | feat/arni-m76-sunken-ship | 2 (after C1) | `$S/prC3b` | 4815 |
| C3c Tide Pools | feat/arni-m76-tide-pools | 2 (after C1) | `$S/prC3c` | 4816 |
| C4a Sky retune | feat/arni-m76-sky-retune | 2 (after C1) | `$S/prC4a` | 4817 |
| C5 Goat Keep check | feat/arni-m76-keep-check | 2 | `$S/prC5` | 4818 |
| E3 Shop depth | feat/arni-m76-shop | 2 (after E2) | `$S/prE3` | 4819 |
| D4b Stage 1: rigging | feat/arni-m76-finale-rigging | 2 (after D4a) | `$S/prD4b` | 4820 |
| C4b Airship Chase rigging | feat/arni-m76-chase-rigging | 3 (after C4a) | `$S/prC4b` | 4821 |
| C6a Sunny Start and Branch Hop | feat/arni-m76-w1-branch-tower | 3 | `$S/prC6a` | 4822 |
| C6b Lava Lake | feat/arni-m76-w1-lava-cave | 3 | `$S/prC6b` | 4823 |
| C6c Peel Plant | feat/arni-m76-w2-lift-shaft | 3 | `$S/prC6c` | 4824 |
| C6d Rotten Row and Rex's Throne | feat/arni-m76-w2-sewer | 3 | `$S/prC6d` | 4825 |
| D4c Stage 2: deck | feat/arni-m76-finale-deck | 3 (after D4b) | `$S/prD4c` | 4826 |
| D4d Stage 3: balloon roof | feat/arni-m76-finale-balloon | 3 (after D4c) | `$S/prD4d` | 4827 |
| D5 Boss personality | feat/arni-m76-boss-personality | 3 (after D2, D3, D4d) | `$S/prD5` | 4828 |
| W Wrap | docs/arni-m76-wrap | last | orchestrator | — |

Each worktree starts from `origin/main` as it stands when the PR starts. PRs in a wave run in parallel and must not depend on each other. Expect small conflicts in shared files (`LevelScene.ts`, `levels/index.ts`, `devPanel.ts`, `sfx.ts`, `levelBudget.test.ts`'s `KNOWN` list): keep additions in their own lines or blocks, never reorder or reformat other code. If `main` moves under you, rebase onto it before opening the PR.

## Rules for every level PR (C2–C6, and D2–D4 where they edit a boss level)

- **Budget:** the level passes `levelBudget.test.ts` and its entry leaves `KNOWN` (minions per screen in band, at least 4 minions, a hazard tile from World 3 on, every two checkpoints ≥ 35 tiles apart on either axis). If the band needs more room, lengthen the level rather than packing it.
- **Powers:** a level that hands out a power uses it within the next screen or two. Every world from 3 on keeps at least one classic-power amber (fire, sword, pound). No fire amber in a level with a jet pack, dig claws or ice breath (the B3 lint).
- **Keep:** the level id, 3 eggs (same egg ids and count; a `previewRows` level must match `rows`' eggs), keys and save keys. Reachability, `slamAudit`, `skyLint` and every other level test stay green; update their known lists only with a reason.
- **Minimap:** run `pnpm arni:minimaps <dir>` (dir in your worktree's scratch, not committed) and look at your level's SVG; say in the PR what changed shape-wise (a short ASCII sketch of the new layout is welcome).
- **Browser:** play the level at `?preview=on&level=<n>` from start to exit once (the dev panel, backtick, helps). Say what you checked.
- **Worlds 1–2 (C6):** these maps are shared with the live game, so the redesign goes in `previewRows` only; `rows` stays byte-identical. Test that.

## Acceptance criteria

### C1: Old pieces in new worlds
- Theme art so crumble blocks, moving platforms and bounce pads look right in `peaks`, `lagoon` and `sky` (the tileset picks by theme), and the Spotter, Bruiser, Mush and Crownie have a Peaks, Lagoon and Sky look (a skin per theme, e.g. a scarf and snow on top, a snorkel or shell, goggles or a propeller). Preview-only art loads from its own module list, never the live `ASSETS`; SVGs follow the existing art tests (old-Safari safe). Goat mode still turns them into goats.
- A sandbox (or the existing test levels) that shows each piece in each theme, and a pure test that every theme has art for each piece.
- No level changes in this PR.

### C2a: Snowy Foothills (w3-1) and The Big Climb (w3-2)
- Both meet the budget. 3-1 introduces snow and the **dig claws** amber, with a dig the player must or wants to make soon after (a buried egg or a shortcut). 3-2 gets more foes, a hazard, checkpoint spacing fixed, and an **ice breath** moment (a Frostling frozen into a step to reach something).

### C2b: Icicle Caverns redesign (w3-3)
- A real keys level: key 1 down a dig-snow shaft (dig claws given before it), key 2 a trip back left through the wind, a locked door to the exit; Frostlings frozen into steps with **ice breath** to reach a ledge. Meets the budget. Uses up, down and back.

### C2c: Avalanche Pass redesign (w3-4)
- A stepped downhill run with the avalanche rolling down behind you (the chase start from A4 still applies), then an escape chimney up an updraft; foes and thin ice on the way. Meets the budget (a long level: about 16–26 minions). **The secret goat climb to Goat Keep stays** and still works (its tests stay green).

### C3a: Banana Beach (w4-1) and Coral Drop (w4-2)
- Retuned to budget; sand with dig claws; hazard tiles; checkpoints ≥ 35 apart.

### C3b: Sunken Ship redesign (w4-3)
- Stacked decks: the key in a flooded bilge at the bottom, the door at the top. The Baby amber placed away from the Puffnana; the mouse-hole egg still works. Meets the budget.

### C3c: Tide Pools redesign (w4-4)
- A cliff where low tide opens a cave and high tide lets you swim up; an up-current elevator; a mouse-hole egg room. Meets the budget. Peel Sharks still strand at low tide.

### C4a: Sky retune (w5-1, w5-2, w5-3)
- Cloud Steps, Skyfall and Storm Tower meet the budget (Storm Tower comes **down** from 22 minions), each gets a hazard tile, checkpoint spacing fixed. Storm Tower gets **switch gates** (whip switch or pound switch). Crownies appear as flyers (C1's Sky look).

### C4b: Airship Chase rigging (w5-4)
- A mid-chase climb up the rigging onto the airship, keeping the storm chase. Meets the budget (about 20–33 minions) and gets a hazard.

### C5: Goat Keep check (w3b-1 … w3b-4)
- Each Keep level meets the budget (w3b-1 needs a few more minions; all four need checkpoint spacing). The Goat King's arena ≤ 8 placed minions.
- Perf: measure the Ram Halls (w3b-2) in the browser (frame time with the dev panel) and, if it can't hold 60 fps in a throttled tab (4× CPU slowdown), trim offscreen work or the map. Report the numbers.

### C6a–d: Worlds 1–2 vertical (preview rows)
- **C6a:** Sunny Start (w1-1) gets at least a 4th minion and its checkpoints ≥ 35 apart; Branch Hop (w1-2) gets a branch tower.
- **C6b:** Lava Lake (w1-4) gets a cave under the lake.
- **C6c:** Peel Plant (w2-3) gets a lift shaft.
- **C6d:** Rotten Row (w2-4) gets a sewer (no trimming); Rex's Throne (w2-5) gets its checkpoint spacing fixed (no trimming).
- All in `previewRows`; `rows` unchanged (tested). Classic powers placed for the until-hit rule. No secret opens early (the `slamAudit`).

### D2: Banana Split (w3-5)
- An ice breath amber in the arena: a frozen half is a step and takes a hit like a stomp. Round 2 changes the lake: thin ice opens and icicles drop from his wall crashes.
- w3-5's run-up meets its floor (about 7+ minions). Difficulty derived through the D1 hooks; with `hard` false and today's difficulty, round 1 stays as it is now (golden test).

### D3: Captain Plantain (w4-5)
- Phase 2 differs: **his crew swings in** on ropes (banana pirates that land on deck and attack; whip or stomp them). They are boss summons: they never drop a Lucky Amber bubble and don't count for All baddies (follow how other boss summons work).
- w4-5 meets the budget (run-up floor, a hazard tile, checkpoints ≥ 35 apart). Phase 1 unchanged (golden test).

### D4a: Finale framework
- A boss fight with stages: an arena per stage, a camera move between them, boss health and phase carried over. A game over restarts **the current stage** with the boss's health reset to that stage's start. Pure stage logic in `src/lib/arni/`, tested.
- Port Sky Rex (w5-5) onto it unchanged (one stage). With preview off, nothing changes.

### D4b: Stage 1, the rigging (after D4a)
- Rex taunts and fires from above while Arni climbs the rigging through gusts; it ends on the deck. Replaces Rex's Airship's run-up. w5-5 gets a hazard tile and its checkpoints spaced (or stage starts as checkpoints).

### D4c: Stage 2, the deck (after D4b)
- Today's phases 1–2 with airship art: hull planks, rigging, the balloon above, clouds rushing past.

### D4d: Stage 3, the balloon roof (after D4c)
- Clouds, a jet pack amber, phase 3's moves; the blow that defeats him pops the balloon (a whipped-back ball only stuns him, as in every phase) and leads into the ending. w5-5 leaves the budget's `KNOWN` list.

### D5: Boss personality (after D2, D3, D4d)
- Taunts that react (a miss, two hits in a row) for every boss; the babies and Rocco's egg cheer in the finale's last stage. Goat-mode bleats for every new line (the bleat test passes).

### E2: Living hub
- Babies roam the whole valley and sit on the decorations they unlocked. WHIP your buddy in the hub to pet it (a little reaction, no damage). Nana Tess's and Barnaby's lines point at your next missing trophy or a newly opened world (pure function from the save, tested).
- A **missing-trophies board** by the nest: whip it, pick a level with a missing trophy, and it **starts that level straight away**.
- Each world's door in its world's look. The hub's empty right end gets decorations spread into it (the no-overlap test stays green).

### E3: Shop depth (after E2)
- Barnaby stays at his stall; he gets a **today's special** (one item discounted, changes daily, pure function of the date, tested) and a line for every item.
- Hats priced by tier, not list order. New tabs: **buddy accessories** and **hub furniture** (fixed spots in the hub).
- **One-run treats**: a feather that catches one fall, a heart snack. Bought, then spent on the next level entered, win or lose; at most one of each held. Saved in the preview save.
- A big late coin sink: a **golden nest**.
- The set-complete prizes (snorkel, earmuffs, leaf crown) become rewards, not buys (a save that bought one keeps it).
- Prices are placeholders, tuned in Milestone 9. Shop layout fits every tab (the A6 layout tests).

### E4: Buddy perk retune
- Goat kid becomes **sure-footed**: no knockback, and wind and Screamer screams push half as hard. It is no longer a bonus heart (a save with a goat kid buddy keeps it, with the new perk). Perk text updated.
- Bolt-baby's egg radar points at whatever trophy is still missing in the level: clutch eggs first, then the last minion, then the exit.
- Rocco's beam gets a cooldown (~6 s, shown on the SPECIAL button), and minions it beats **count** for All baddies.
- Preview only; numbers tuned in Milestone 9.

### F1: Goat-mode coverage
- Goat looks for snowballs (wool balls), icicles, cannonballs (hay bales or similar) and the ice-breath puff.
- A test that every minion, boss and projectile sprite has a goat look or is on an explicit exceptions list with a reason (the list should end up empty or nearly so).

### A9: 7.5 follow-ups
- The "Move into the World Hub" button on the old map no longer covers the subtitle under the title.
- Sky Rex's dash speed lines read clearly against the pale sky.
- A guard test: every level with `previewRows` has the same egg count and egg ids as its `rows`.
- A one-time hint that teaches the base slam (↓ in mid-air), shown once in the first preview level where a slam matters; stored in the preview save.
- The fizzle no longer plays when a level-long SPECIAL replaces a held fire.

## Rules for AUTHOR agents

1. **Worktree.** Create yours: `git -C /Users/cchoy/dev-other/superior-series fetch origin && git -C /Users/cchoy/dev-other/superior-series worktree add -b <branch> $S/pr<X> origin/main`. Work only there. Run `pnpm install --prefer-offline` once.
2. **Tests first.** Write the failing tests in `src/test/arni/`, run them, see them fail for the right reason, then implement. Pure logic goes in `src/lib/arni/`; Phaser scenes stay thin adapters.
3. **Green gate.** `pnpm lint`, `pnpm typecheck` and the FULL `pnpm test` must pass. If a slow suite times out under load and it's unrelated, rerun that file alone and note it. No `any`, no lint disables.
4. **Rules that always apply.**
   - Everything new is preview only (`isPreview()`); the live game, save and screens stay exactly the same unless your criteria say otherwise.
   - Use `gameStorage()`, never `localStorage`.
   - Safari 12: no `replaceAll`, `matchAll`, `.at()`, `structuredClone`, `Object.hasOwn`, `Promise.allSettled`, `ResizeObserver`, or flex `gap`/`inset` in CSS.
   - Preview-only art loads from its own module list, never the live `ASSETS` manifest. SVGs must be old-Safari safe (follow the existing art tests).
   - Keep update loops cheap (old iPads): no per-frame allocation in hot paths.
   - Goat mode: anything new that appears in a level gets a goat look or bleat (the goat and bleat tests must pass).
   - Keep to your PR's scope. If something is ambiguous or needs a behavior decision this brief and the plan don't cover, **stop and report back** with the question rather than guessing.
5. **Live equivalence.** If you change any shared function or path, add a test that pins its preview-off outputs (golden values from before your change).
6. **Check it in a browser yourself** (`pnpm dev --port <your port> --strictPort` in the background; `?preview=on&level=<n or sandbox>`; the dev panel is the backtick key). Loading takes 20–30 s on the dev server. Keep it short; stop the dev server when done.
7. **Commit and open the PR.** Small, clear commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push your branch and `gh pr create --base main --head <your branch>`, titled `fix(arni): …` or `feat(arni): … (preview only)`, starting with the PR's code (e.g. `feat(arni): C2b Icicle Caverns redesign (preview only)`). Body: a summary, the acceptance criteria as a checklist, vitest counts (before → after), the live-equivalence note, decisions you made, and known risks. End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
8. **Never** merge, push to `main`, force-push someone else's branch, or retarget a PR.
9. **Final report:** PR number and URL, branch, head SHA, vitest counts, new test files, how to see it in the browser, deviations, decisions the user should know about, and open risks.
10. **Review fixes** (later, by message): verify each 🤖 finding yourself, fix the real ones test-first, check `gh pr view <n> --json state` before pushing, push normal commits, reply in each thread ("🤖 Fixed in <sha>" or "🤖 Not changing: <why>"), and report the new head SHA.

## Rules for REVIEWER agents (adversarial, read-only on code)

- Check out the PR head detached: `git -C /Users/cchoy/dev-other/superior-series worktree add --detach $S/review-<X> <head sha>`, `pnpm install --prefer-offline`. Review only the PR's diff: `git diff origin/main...<head sha>`.
- Hunt for: correctness bugs and edge cases; acceptance criteria missing or faked; leaks into live behavior with the preview off; save corruption; Safari 12 API use; tests that would pass without the change or only test mocks; per-frame cost on old iPads; `CLAUDE.md` rules (no `any`, TDD, lint); logic in scenes that belongs in pure modules; soft-locks; for levels, unreachable eggs/keys/exits, budget games (a level packed to pass the band), and secrets opened early.
- Verify every finding before posting it (run tests, a throwaway test in your review worktree, or an exact trace). Drop anything you can't back up.
- Severity: **BLOCKING** or **NIT**. Post one GitHub review with inline comments at the head SHA (`gh api repos/collincchoy/superior-series/pulls/<n>/reviews --input <json>`, event `COMMENT`, body starting "🤖 Adversarial review round <r>"). Return the review URL, SHA and a numbered list, or "NO BLOCKING FINDINGS".
- Never push, commit or merge. Remove your worktree at the end.
