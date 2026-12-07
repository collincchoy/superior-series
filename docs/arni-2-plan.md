# Arni vs. Rex: the Egg Rescue update ("Arni 2" release plan)

Plan for the next big Arni vs. Rex release, worked out in an interview on 2026-12-05.
It builds on the v1 design in `arni-design.md`. Milestones 1–3 are built (behind the preview flag); Milestone 4 is next.

## Why

Players finished the 10 v1 levels several times. What they say and what we see:
- Levels feel **repetitive**: every one is a 14-row, left-to-right run that ends in a Rex fight.
- They feel **easy and familiar**, like a classic platformer.
- **Eggs and coins do nothing.** The save only keeps the best count per level.
- They want **goats** (one kid's favorite animal).

## Decisions from the interview

| Topic | Decision |
| --- | --- |
| Top priority | **Fresh levels** (new level shapes, worlds and bosses) |
| Size | **Big**: one release, built in milestones like v1 |
| Shipping | **One big reveal** (built behind a preview flag until then) |
| Players | Mixed: kids of different ages, sometimes together, mostly on their own iPads |
| Difficulty | **A little harder overall**, plus optional hard content (secrets, goat dungeon, hard mode) |
| Level types | **Vertical** climbs and falls, **exploration with keys**, **swim and fly** |
| Bosses | **A new boss for each world**; Rex only at the finale |
| New moves | **Power-ups only** (movement powers last the level), so Arni's base moves stay the same |
| Buttons | **One SPECIAL slot**: FIRE becomes SPECIAL, which does whatever the current power does. Still hidden when no power uses it. |
| New worlds | **Frozen Peaks, Lagoon, Sky**: 3 worlds × 5 levels, plus the secret Goat Keep (no other bonus levels) |
| Story | **Rescue**: Rex stole the dino eggs; each egg is a baby to rescue |
| Level select | **Hub world** you walk around, with doors into the worlds |
| Old levels | Become **Worlds 1–2** (Jungle, Factory). The Arni 2 save is **separate** from the live save; how old progress carries over is **decided at release** |
| Eggs | Hatch in the hub nest, and **a buddy who follows you gives a perk**. They **don't gate** progress: beating a world opens the next door. |
| Coins | Buy **cosmetics and upgrades**; hub decorations **unlock by themselves at milestones** |
| Replay | **Hard mode** second run: the same maps, remixed |
| Goats | Secret **goat dungeon** reached by a hidden exit in Frozen Peaks; beating it unlocks **goat mode** (a skin swap) |
| Versus / co-op / random levels / time trials / per-level challenges | **Not in this release** |

## Story

> After the throne fight, Rex flees the factory, and he hasn't left empty-handed: he stole the whole clutch of dino eggs from Nest Valley.
> He hides them across the Frozen Peaks, the Lagoon and the Sky, guarded by his lieutenants. Arni sets out to bring every baby home.

- The eggs in v1 levels count as rescued from the start: "Rex had already started stealing them."
- A short **intro** made of 3–4 illustrated title cards with tap-to-continue: Rex's escape, the empty nest, and Arni setting off.
- **Ending**: beat Rex on his airship, the Golden Egg hatches, the hub has a party, the credits roll, and **hard mode unlocks**.
- No dialogue system. Speech bubbles stay one line, like Rex's taunts today.

## Structure: Nest Valley hub

It's a small walkable level built with the normal `LevelScene` and its physics, so moving around is the same as playing.

**Getting there (decided 2026-12-05):** the 10 existing levels stay on today's level map. Once all 10 are beaten (preview on), the level map shows a **"Move into Nest Valley"** button (the "Rex escaped!" intro plays here). From then on the hub *is* the start screen, and the old level map is gone; Worlds 1–2 are replayed through their hub doors. The save records that the move happened.

- The preview save is separate and starts fresh, so testing the move means beating the 10 levels in preview. For quick testing, add a preview-only dev shortcut (e.g. `?preview=on&dev=beat10`) that marks the 10 levels beaten in the *preview* save.
- With preview off, nothing changes: the live game never sees the button or the hub.

| Place | What it does |
| --- | --- |
| **World doors** (1–5) | Walk up and press JUMP or ↑ to open that world's level list (today's `LevelSelectScene`, filtered to one world). A door opens when you beat the previous world's boss. |
| **The nest** | Rescued babies hatch and wander around. Talk to the nest to pick your **buddy**. |
| **Shop** | A coin trader (an old Bunchling who switched sides?) sells cosmetics and upgrades. |
| **Trophy hall / decorations** | Things appear on their own at milestones (see below). |
| **Goat statue** | Hidden until the goat dungeon is found. Once goat mode is unlocked, it toggles **goat mode** on and off. |
| **Hard mode door** | Shows up after the ending. |

**No baby gates.** Doors open when you finish the world before, so the younger kids never get stuck hunting eggs.
Babies are for buddies, decorations and 100% completion.

At release, players who have already beaten all 10 levels get the button right away. Whether that's read from their old save depends on the carry-over decision. They get a "Rex escaped!" intro the first time.

## The new worlds

The main path in each world is **a little harder** than v1's level 10. Each world adds 1–2 new minion types (reusing the banana ripeness idea), 3–5 new tiles or mechanics, and the power-ups that fit the world. **Level 5 of each world is the world's boss.** Levels 1–4 mostly end at a **goal nest** instead of an arena.

Each world mixes level shapes, so no two levels in a row play alike:

| # | Shape |
| --- | --- |
| 1 | Introductory run (left to right, teaches the world's mechanics) |
| 2 | **Vertical** (a climb or a fall) |
| 3 | **Exploration with keys** (nonlinear, locked doors, backtracking) |
| 4 | A specialty level (water, wind or autoscroll) plus the **secret exit** where the world has one |
| 5 | Boss |

### World 3: Frozen Peaks
- **Mechanics:** slippery **ice** tiles, **icicles** that fall when you walk under them, **snow** blocks that dig claws clear (built in Milestone 3), freezing wind gusts, thin ice that cracks.
- **Power-ups:** **Claws** (wall climb), **Ice breath** (freeze minions into blocks you can stand on, which makes puzzles), **Dig claws**.
- **Levels:** Snowy Foothills · The Big Climb (vertical) · Icicle Caverns (keys) · Avalanche Pass (an avalanche chases you, and the **secret goat trail** is here; the trail is built in Milestone 5) · boss.
- **New minions:** *Frostling* (a frozen Bunchling that slides across ice and can't stop), *Snowpeel* (a Spotter that lobs snowballs which grow as they roll).
- **Boss: Banana Split.** A giant frozen banana that splits into two halves you fight at once, then joins back together, faster. Arena: a frozen lake that cracks.
- **Decided 2026-12-06 (Milestone 4):** level letters are ice `I`, thin ice `-`, icicle `!`, wind `>` `<` and `'` (up), ice breath amber `i`, Frostling `F`, Snowpeel `W`; Banana Split reuses `K`. Thin ice grows back a few seconds after it breaks, except on the boss's lake, where holes stay. Wind comes in timed gusts with a warning. Ice breath lasts the whole level, like the movement powers; each frozen minion thaws after about 6 s. Icicles grow back. If the avalanche catches Arni he loses a heart and goes back to the last checkpoint. Frostlings are beaten like any minion.

### World 4: Lagoon
- **Mechanics:** **water** areas (swim physics), **tides** that rise and fall on a timer, currents, bouncy jellyfish, sand that dig claws clear, air bubbles (just for show; you can't drown, because the game is forgiving).
- **Power-ups:** **Swim fins** (fast swimming in any direction), **Baby Arni** (tiny Arni in a diaper with a pacifier who fits through mouse holes into egg rooms), **Dig claws**.
- **Swimming without fins:** Arni can always doggy-paddle slowly (JUMP gives a weak stroke). Fins make you fast and agile, so levels never get stuck behind a power-up.
- **Levels:** Banana Beach · Coral Drop (a vertical fall down a reef) · Sunken Ship (keys, flooded rooms) · Tide Pools (the tide decides the route) · boss.
- **New minions:** *Peel Shark* (swims back and forth, then lunges), *Puffnana* (puffs up into spikes when you get close).
- **Boss: Captain Plantain.** A pirate banana on his ship who fires banana cannonballs, while the deck floods phase by phase.

### World 5: Sky
- **Mechanics:** **clouds** (one-way platforms, soft to land on), **wind gusts** that push you sideways or up, floating islands that bob, balloon platforms that pop, a falling level, and the airship deck.
- **Power-ups:** **Jet pack** (SPECIAL gives thrust from a fuel gauge), **Wings** (hold JUMP while falling to glide), **Mega Arni** (giant for about 10s and stomps everything, a power-up for fun rather than need).
- **Levels:** Cloud Steps · Skyfall (fall down through clouds while dodging) · Storm Tower (keys, vertical) · The Airship Chase (autoscroll) · **Rex's Airship** (the finale).
- **New minions:** *Bananacopter* (a flying patroller with a propeller), *Balloon Bunch* (minions floating on balloons; pop a balloon and they drop).
- **Final boss: Sky Rex.** He uses moves from all three earlier bosses in new combinations, has more phases, and the Golden Egg is the prize.

## Power-ups (from amber)

The rule: **base moves never change.** Power-ups either add a contextual move with no new button, or use the single **SPECIAL** button (today's FIRE button, renamed, with an icon that matches the power).

| Power-up | Kind | Controls | Where it's used |
| --- | --- | --- | --- |
| Fire roar *(v1)* | SPECIAL | shoot | everywhere |
| Ground pound *(v1)* | contextual | ↓ in mid-air | everywhere |
| Sword *(v1)* | contextual | whip | everywhere |
| **Wings** | contextual | hold JUMP while falling to glide | Sky, Peaks |
| **Claws** | contextual | push into a wall to stick and climb; JUMP kicks off | Peaks, vertical levels |
| **Jet pack** | SPECIAL | hold for thrust; fuel refills on the ground | Sky, vertical levels |
| **Dig claws** | SPECIAL | dig the snow or sand block you're facing or standing on | Peaks, Lagoon |
| **Ice breath** | SPECIAL | freeze a minion into a block for about 6s (a step, or a plug for a hazard) | Peaks |
| **Swim fins** | contextual | fast swimming in water | Lagoon |
| **Baby Arni** | transform | smaller hitbox, floaty jump; a hit turns you back to normal Arni (no damage) | Lagoon, secret rooms |
| **Mega Arni** | transform | huge, invincible, smashes blocks and minions; about 10s | Sky, sometimes as a reward |

Rules:
- **Movement powers (wings, claws, jet pack, dig claws) last until the end of the level** (decided 2026-12-06), and survive running out of hearts. Levels need them to get through and their amber only gives once, so a timer could strand you. v1's three powers stay timed (and are still lost with your last heart).
- **Only one SPECIAL power at a time.** Picking up a new one replaces the old. Contextual powers can stack, as they do in v1. A timed SPECIAL (a fire roar) sits on top of a level-long one, which comes back when it wears off.
- Transform powers end any other transform.
- Every power-up still drifts toward Arni so it's never stranded. Levels place them where they're needed, so **no level requires a power you could have missed** (a test checks this).
- Each new power needs: a pose and sprite for Arni, a HUD badge, a recipe in `sfx.ts`, a short "how to use it" hint the first time you pick it up, and its letter in the level legend.

## Eggs → babies → buddies

- **Each egg is a specific baby** (the save records *which* eggs, not how many), so rescuing an egg once is permanent and replays are for the eggs you missed.
- **Hatching is a random draw (decided 2026-12-05).** When an egg hatches, its baby is picked at random from that area's not-yet-hatched babies, with rarer babies less likely early on. Every egg is a surprise, there are no duplicates, and rescuing all of an area's eggs completes its set. The save gets a `hatched: eggKey → babyId` map. Roster and art: `docs/arni-babies.md`, and review them in `docs/arni-baby-lab.html`.
- Every world has its own baby **species**, and they hatch in the nest: Jungle raptors, Factory "bolt-babies" (little robot dinos rescued from the factory), Peaks woolly babies, Lagoon plesiosaurs, Sky pterodactyls, plus one secret goat kid from the dungeon.
- **Buddy = perk.** In the nest you pick one hatched baby to follow Arni through levels. The buddy hops along behind like a pet and can't be hurt. **Any hatched baby can be the buddy (decided 2026-12-06):** there's no 3-hatch unlock, so the first baby hatched in the move-in intro becomes Arni's first buddy on the spot. You pick the exact baby, and the perk comes from its species. The save's `buddy` holds that baby's id.

| Buddy | Perk |
| --- | --- |
| Raptor | **Coin magnet**: pulls in nearby coins |
| Bolt-baby | **Egg radar**: chirps and points when an egg is on screen |
| Woolly | **Fluff guard**: blocks the first hit in each level |
| Plesiosaur | **Power-up timers last 25% longer** |
| Pterodactyl | **Catch**: once per level, saves you from falling out of the world |
| Goat kid | **Head-start**: begin each level with a golden bonus heart |

Total eggs: 30 (v1) + 45 (new worlds) + 9 (Goat Keep's 3 levels). **84 babies to rescue.** All of them = 100% completion.

## Coins and the shop

- Coins become a **wallet that you spend** (not a best score per level). Existing saves start with the **sum of their best coins** so far, so the kids can shop on day one.
- *(Whether v1 coins seed the wallet is decided at release, along with the rest of the carry-over.)*
- Every coin collected adds to the wallet, **including on replays**, which gives a reason to replay that v1 lacked.
- **The 40+ coins trophy is replaced (decided 2026-12-06):** most v1 levels hold only 9–23 coins, so it was out of reach. Arni 2's third per-level trophy is **beat every baddie** (`foes` in the v2 save; Mush splits count). The live game keeps the coin trophy until release.

**Cosmetics** (cheap to mid-price): hats (Viking helmet, crown, party hat, sunglasses, snorkel, propeller cap, goat horns), colors for Arni, a trail effect (sparkles, bubbles, leaves).
Hats draw as a layer over Arni at a fixed head anchor, so one hat sprite works for every pose.

**Upgrades** (expensive, each bought once):
- 4th heart
- Power-up timers +20% (stacks with the Plesiosaur buddy)
- "Lucky amber": every amber has a small chance to give a power-up instead of coins
- Start each level with your choice of one unlocked power-up (late game)

Upgrades must leave hard mode still hard. Hard mode turns off the 4th heart and start-with-power-up upgrades.

## Hub decorations (unlock by themselves)

Decorations are worked out from the save by a pure function, so nothing extra is stored:
- A **boss statue** for each boss you beat (Rex, Banana Split, Captain Plantain, Sky Rex, Goat King)
- **Rex's empty throne** after World 2
- A **fountain** at 25 babies, a **jukebox** at 50 (plays any music you've heard), a **treehouse** at 75
- A **goat statue** once the goat dungeon is found, with a golden goat after the Goat King
- A **golden Arni statue** at 100%
- A **night sky** in the hub after you finish hard mode

## Goats 🐐

### Goat Keep (secret bonus dungeon)
- **How you get in:** in *Avalanche Pass* (World 3, level 4), a hidden goat trail branches off the main path. Following it marks Goat Keep on the World 3 level list and puts the goat statue in the hub.
- **Size:** 3 levels plus the boss. Mountain-fortress art, mostly vertical and full of goats, and noticeably harder than the main path. Optional content for the older kids.
- **Goat enemies:**

| Goat | Behavior |
| --- | --- |
| **Billy Ram** | Paws the ground (the warning), then charges along the floor; a hit knocks Arni back hard. Jump over him, or stomp him while he's stunned against a wall. |
| **Screamer** | Lets out a huge goat scream. The shockwave rings push Arni back (no damage, but it can push you off ledges). Its comedy sound effect matters. |
| **Fainting goat** | Startle it (land nearby, whip, or roar) and it goes stiff and topples, staying a **platform** for about 4s. Used for puzzles. |
| **Kid goats** | Herds of tiny bouncing goats that hop in waves. One hit each. |
| **Cutie (baby goat)** | **Doesn't fight.** A big goat **guard** blocks the Keep's **main door**. Find Cutie (she follows you once you reach her) and bring her to the guard. The guard melts at the cuteness (hearts, a happy bleat, a short cutscene-style moment where the camera holds still) and opens the door. |

- **Boss: the Goat King.** A giant horned goat on a mountain throne who mixes in the other goats' moves: ram charges, scream shockwaves, and calling in kid goat herds. The fainting goats he summons become your platforms to reach his head.
- **Reward:** **goat mode** unlocks, plus the goat-kid buddy, goat-horn hats in the shop, and the golden goat statue.

### Goat mode (a skin swap only)
- Switch it with the hub goat statue. It's saved, and can be on or off for any level, including hard mode.
- **Everything becomes a goat**: Arni (a goat in its own fixed goat colors, still wearing the equipped **hat**; the color and trail cosmetics are ignored), every minion (goats colored by ripeness: green, yellow, bruised and so on), the bosses (Rex becomes a crowned billy goat), the buddy and the babies.
- **Every sound becomes a bleat**: the sound effects become pitch-shifted bleat recipes (jump = short high "meh", hit = indignant "MEHH", boss = deep bellow). Music stays the same, maybe with a bleat added to the drum track.
- **Gameplay doesn't change.** Hitboxes and AI stay the same. It's purely an asset swap: `goatified(key)` next to the existing `themed()` in `assets.ts`.

## Hard mode ("Rex's Revenge")

Unlocks after the ending. Same maps, remixed:
- **An overlay for each level**: a second ASCII layer that adds or removes entities (more and tougher minions, hazards moved, fewer checkpoints). It never changes the terrain, so the reachability tests still hold. About 1–2 hours of authoring per level.
- **Night color scheme** (palette tint plus darker backgrounds), so it feels like a new place.
- **Bosses get harder**: a higher difficulty input to the `bossConfig`-style configs (more health, more attacks, shorter dizzy windows).
- Upgrades that make you stronger (4th heart, starting power-up) are switched off. Buddy perks still work.
- **Rewards:** a separate **gold trophy** on each level, hard mode cosmetics (a golden crown, a dark Arni color), and the night-sky hub decoration when it's all done.
- Coins still go into the wallet.

## Technical plan

### Constraints that still apply
- **Safari 12 on old iPads**: no Svelte islands on `arni.astro`, no ES2020+ runtime APIs, the existing build target stays. New code must avoid `replaceAll`, `.at()`, `structuredClone`, `ResizeObserver` and similar.
- **Performance on old iPads**: keep each level to the size and entity counts of the largest v1 levels, or below. Water and tint effects are cheap overlays, not shaders. Test on the real iPad at the end of every milestone.
- **TDD**: pure logic in `src/lib/arni/`, tested first; Phaser scenes stay thin adapters.

### Changes to the core
1. **Save v2** (`save.ts`), used only while the preview flag is on, under its own key `arni-save-v2`. **It is entirely separate from the live v1 save** (`saveV1.ts`, frozen) and never reads or writes it. `saveStore.ts` picks one or the other by the flag. **Carrying v1 progress into v2 (unlocks, egg counts, coins) is decided at release.** `V1_LEVEL_IDS` is kept as the map for that.
   - `eggs: Record<levelId, boolean[3]>` (which eggs, not how many)
   - `wallet`, `purchases`, `equipped` (hat, color, trail), `buddy`
   - `worldsCleared`, `bossesBeaten`, `goatKeepFound`, `goatModeUnlocked`, `goatModeOn`
   - `hard: Record<levelId, LevelBest>`, `introSeen`
   - Decorations, buddy unlocks and open doors are **pure functions of the save** (`hub.ts`), never stored.
   - Level ids are strings (`"w3-2"`), not array indexes, so inserting levels can't break saves.
2. **Level metadata** (`LevelDef`): add `world`, `shape`, `goal: "nest" | "boss"`, `bossId`, optional `hardOverlay`, `water` (fixed level or tide program), `secretExit`, and background settings for vertical levels.
3. **Level tests** (`levels.test.ts`, `reachability.ts`): replace "Rex's arena at the end" with "ends at a goal nest or a boss arena". Teach reachability about power-ups. This is the hardest test change, so start with the simple version: an amber with power X makes "ability X zones" reachable, and tests check that every egg is reachable using only abilities from earlier in that level.
4. **Boss framework**: generalize `boss.ts` and `systems/Boss.ts` (Rex only today) into a `BossDef` (phases → attacks → vulnerable window → difficulty scaling) with a shared runtime. Port Rex first with no change in behavior (the existing boss tests must stay green), then add Banana Split, Captain Plantain, Sky Rex and the Goat King.
5. **Powers** (`powerups.ts`): split into `contextual`, `special` and `transform` kinds with the stacking rules above. The touch FIRE button becomes SPECIAL with a swappable icon (`touch.ts`).
6. **New tiles** in the legend: ice, thin ice, snow (diggable), sand (diggable), water, cloud, wind (direction), icicle, key, locked door, switch and gate, goal nest, mouse hole, secret exit. Each gets `TILE_PROPS` and collision tests.
7. **Camera and backgrounds**: vertical parallax (backgrounds today are a horizontal `tileSprite` pinned to the view bottom) and a vertical autoscroll or chase camera.
8. **Physics modes for the player**: swim (in water), wall-cling (claws), glide (wings), jet pack thrust, and transform sizes (baby or mega hitboxes in `bodyFor`). All are added to the existing player state machine (`player.ts`) with tests.

### New scenes and UI
- `HubScene`: a `LevelScene` with hub entities (doors, nest, shop, statues). The shop and nest are overlay scenes like `PauseScene`.
- `IntroScene` and `EndingScene`: title-card cutscenes.
- `LevelSelectScene` gets reused as each door's world level list (with an egg checklist and gold or hard-mode trophies).
- HUD: buddy icon, wallet, the new power badges, the jet pack fuel gauge.

### Content to make
- **Art (SVG):** about 12–15 tiles and 3 backgrounds per world; about 8 new minions; 5 bosses; about 10 goat sprites; Arni poses (glide, climb, swim, jet pack, dig, baby, goat Arni); 6 buddy species plus baby variants; about 10 hats and trails; hub props and decorations; intro and ending cards.
- **Music:** hub theme, Frozen Peaks, Lagoon, Sky, Goat Keep, final boss, ending. Seven new tunes in the `music.ts` format.
- **Sound effects:** about 30 new (powers, ice, water, wind, goats), plus the full bleat set for goat mode.
- **Levels:** 15 for the worlds, 3 for Goat Keep, and 25 hard-mode overlays.

## Milestones

Each milestone merges to `main` behind the **preview flag** (`src/lib/arni/preview.ts`): `/arni/?preview=on` turns it on for that device (the level map shows a PREVIEW badge) and `?preview=off` turns it off. Without it, the kids get exactly today's game. At release the flag defaults to on, and then the checks are deleted. Each milestone ends with green tests and a check on the real iPad.

| # | Milestone | Delivers |
| --- | --- | --- |
| 1 ✅ | **Foundations** | Save v2 (separate from the live save, preview only), the preview flag, string level ids and world metadata, goal-nest ending, Rex ported to the boss framework, the SPECIAL slot |
| 2 ✅ | **Hub and meta** | "Move into Nest Valley" button on the level map after the 10 levels (preview only), then `HubScene` as the start screen, doors, the nest and hatching, buddies and perks, shop (cosmetics and upgrades), auto decorations, intro cards |
| 3 ✅ | **Movement powers and mechanics** | Wings, claws, jet pack, dig (they last the whole level); vertical camera and parallax; keys, doors and switches; snow and sand; reachability with abilities. *Ice, icicles and wind moved to Milestone 4, clouds to Milestone 7 (decided 2026-12-06).* |
| 4 ✅ | **World 3: Frozen Peaks** | Ice and thin ice, icicles, wind gusts; the **avalanche chase** in Avalanche Pass (a scrolling chase, reused for Sky's airship chase); ice breath; Frostling and Snowpeel; 5 levels with Banana Split; music. The secret goat trail waits for Milestone 5 (decided 2026-12-06). *First real playtest of the new level shapes.* |
| 5 | **Goat Keep and goat mode** | The secret goat trail in Avalanche Pass (its own milestone, not part of World 3's), 5 goat enemies plus Cutie, 3 levels, Goat King, goat mode skin swap and bleats |
| 6 | **World 4: Lagoon** | Water and tides, swim fins, Baby Arni, 2 minions, 5 levels, Captain Plantain, music |
| 7 | **World 5: Sky and the ending** | Clouds (wind and the scrolling chase come from Milestone 4), Mega Arni, 2 minions, 5 levels, Sky Rex, ending, credits |
| 8 | **Hard mode** | Overlay format, 25 overlays, night color scheme, boss scaling, gold trophies and rewards |
| 9 | **Polish and release** | **Decide and build v1 → v2 carry-over** (unlocks, eggs, coins), balancing (prices, difficulty), performance pass on the old iPad, PWA cache bump, update `arni-design.md`, release |

Even though everything ships at once, try to put Milestone 4 in front of the kids privately to check that the new level shapes are fun before building two more worlds the same way.

## Open questions (resolved)

1. ~~**Cutie the baby goat**~~ **Decided:** the guard melts. A goat guard blocks the main door; bring Cutie to him and he melts and opens it.
2. ~~**Boss names**~~ **Decided:** keep Banana Split, Captain Plantain, Sky Rex and the Goat King (they can still change later).
3. ~~**Baby species**~~ **Decided:** as planned (raptor, bolt-baby, woolly, plesiosaur, pterodactyl, goat kid).
4. ~~**Door gates**~~ **Decided:** no baby gates; doors open by beating the previous world. Shop prices get tuned in Milestone 9 against the kids' real wallets.
5. ~~**Game title**~~ **Decided:** keep **Arni vs. Rex** (same name and icon). "Arni 2" is just our internal name for the big update.
6. ~~**Goat mode and cosmetics**~~ **Decided:** the hat only. Goat Arni keeps the equipped hat (the goat sprite needs a head anchor) and has its own goat colors, with no trail.
7. ~~**Bonus levels**~~ **Decided:** cut. Goat Keep is the only bonus content; the time goes into the main worlds.

All open questions are answered (2026-12-05).

## Handoff (temporary: the next session updates or deletes this)

Written 2026-12-07 when #59 (Keep world foundations) was ready to merge. Starting prompt for the next session:

> Continue Arni 2, Milestone 5 (the Goat Keep). Read CLAUDE.md, this plan, docs/arni-2-changelog.md and docs/arni-keep-levels.md (the approved level design) first.
>
> Already merged: goat mode, the goat enemies (Billy Ram, Screamer, fainter, kid herds), the Keep music, the Keep art (keepArt.ts, keepExtraArt.ts), Cutie and the goat guard (`u`/`M`, ?level=cutie), and the Keep world foundations (#59). #59 added world 3-B, the hidden secret world: the `@` cave exit in Avalanche Pass (w3-4), the hub Keep door, the keep theme, grazing fainters and the goat-step reachability rule. w3b-1…w3b-4 are still placeholder levels, with Rex standing in for the Goat King.
>
> Next, in order:
> 1. Build K1–K3 (w3b-1…w3b-3) from the design doc. Every level must pass the reachability, egg and cutie lint tests.
> 2. Build the Goat King boss for w3b-4, which has no eggs, and wire his music (goatKing).
> 3. Add Cutie's scout in w3-4: she appears and leads the player to the `@` cave.
> 4. Add the hub goat statue that toggles goat mode, using needsReskin/reloadSkins.
> 5. Add the rewards: a goat-kid buddy, a goat-horn hat and a golden statue. Update the changelog.
>
> Known gap: only Arni collides with the Keep door. A charging ram passes through it.
>
> Rules:
> - Everything Arni 2 is gated by isPreview(). With the flag off, the live game and the v1 save must behave exactly as on main.
> - Write tests first, in src/test/arni/. No `any`.
> - The page must run on Safari 12.5, so no ES2020+ runtime APIs.
> - Use gameStorage(), never localStorage.
> - Preview art loads from module lists, never the ASSETS manifest.
> - Check in the browser with headless Chromium through playwright-core run from a temp dir, never added to the repo. Use a spare port, not 4321.
> - One branch and PR per piece. Run `gh pr view <n> --json state` before every push, since PRs get merged fast; if it's merged, open a new PR off main.
> - Never let a branch track origin/main.
> - Run `pnpm check` before every commit.
> - Usage limits matter: one review round per PR at most, then build and playtest. Stop at natural points and summarize rather than chaining new work.
> - Update or delete this Handoff section as you go.
