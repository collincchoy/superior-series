# Arni vs. Rex: the Egg Rescue update ("Arni 2" release plan)

Plan for the next big Arni vs. Rex release, worked out in an interview on 2026-12-05.
It builds on the v1 design in `arni-design.md`. Milestones 1–7 are built (behind the preview flag), including 5.5, the egg rescue rework; Milestone 8 (hard mode) is next. Milestones 4, 5, 5.5, 6 and 7 still need their check on the real iPad.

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

> After the throne fight, Rex flees the factory, and he hasn't left empty-handed: he stole the whole clutch of dino eggs from the World Hub.
> He hides them across the Frozen Peaks, the Lagoon and the Sky, guarded by his lieutenants. Arni sets out to bring every baby home.

- The eggs in v1 levels count as rescued from the start: "Rex had already started stealing them." *(Superseded 2026-12-08: v1 progress turns into accolade eggs; see "Eggs → babies → buddies".)*
- The **intro** is story cards followed by a **playable walkthrough** in the hub that teaches eggs, hatching and buddies (reworked 2026-12-08; see "The move-in intro" below).
- **Ending**: beat Rex on his airship, the Golden Egg hatches, the hub has a party, the credits roll, and **hard mode unlocks**.
- **Ending, decided 2026-12-09 (Milestone 7):**
  1. Sky Rex is beaten, and the Golden Egg hatches in a scripted hatch.
  2. Rocco becomes a buddy, with his roar beam on SPECIAL.
  3. Title cards for the hub party, then a short credits scroll ("Made by Collin & Claude", ideas and testing by the kids (names are placeholders for now), and the cast of bosses and babies).
  4. Back in the hub, with confetti and the Sky Rex statue.
  5. The save records `hardUnlocked`. The hard mode door appears, showing "coming soon" until Milestone 8.
  - Statues for Banana Split, Captain Plantain and Sky Rex join the hub decorations in Milestone 7.
  - **Rocco's beam and SPECIAL (decided 2026-12-09):** when a level-long SPECIAL power (jet pack, dig claws, ice breath) holds the button, the power wins and Rocco's beam is off until the next level. A timed SPECIAL (fire roar) also takes priority while it lasts.
- No dialogue system. Speech bubbles stay one line, like Rex's taunts today.

## Structure: World Hub

It's a small walkable level built with the normal `LevelScene` and its physics, so moving around is the same as playing.

**Getting there (decided 2026-12-05):** the 10 existing levels stay on today's level map. Once all 10 are beaten (preview on), the level map shows a **"Move into the World Hub"** button (the "Rex escaped!" intro plays here). From then on the hub *is* the start screen, and the old level map is gone; Worlds 1–2 are replayed through their hub doors. The save records that the move happened.

- The preview save is separate and starts fresh, so testing the move means beating the 10 levels in preview. For quick testing, add a preview-only dev shortcut (e.g. `?preview=on&dev=beat10`) that marks the 10 levels beaten in the *preview* save.
- **Dev panel (built 2026-12-08):** the query-param shortcuts were hard to remember and unreachable from the installed app, so a hidden panel covers them all. Hold the game picture's top-left corner for 2.5 s, or press ` (backtick). It jumps to any level or sandbox; does the preview-save shortcuts (beat10, find or forget Goat Keep, beat the Goat King, goat mode on/off, show every decoration, reset the save); and turns the preview on or off. The old `?level=` / `?dev=` / `?preview=` params still work.
- With preview off, nothing changes: the live game never sees the button or the hub.

| Place | What it does |
| --- | --- |
| **World doors** (1–5) | Walk up and press WHIP to open that world's level list (today's `LevelSelectScene`, filtered to one world). A door opens when you beat the previous world's boss. |
| **Goat Keep's door** (3-B) | Hidden until the Keep is found, then it appears, already open, up on the branch beside World 3's hill (reached by the bounce pad). |
| **The nest** | Hatched babies wander around. The **nest keeper** (a new friendly grown-up dino) stands here: she hatches any eggs you skipped on the end screen, lets you pick your **buddy**, and opens the Nest Book. |
| **Shop** | A coin trader (an old Bunchling who switched sides?) sells cosmetics and upgrades. |
| **Trophy hall / decorations** | Things appear on their own at milestones (see below). |
| **Goat statue** | Hidden until the goat dungeon is found. Once goat mode is unlocked, whipping it toggles **goat mode** on and off (before that it hints "Beat the Goat King to wake me!"). |
| **Hard mode door** | Shows up after the ending. |

**WHIP is the "use" button (decided 2026-12-08).** Doors, the nest, the shop, the jukebox and the goat statue all answer to WHIP only. ↑ was dropped because ↑/W also jumps, so hopping about walked Arni through doors by accident.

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
- **Banana Split's lake, reworked 2026-12-08 after playing it.** The all-thin-ice lake made the fight flat and floorless. The lake is now mostly solid, slippery ice with two 4-tile thin-ice patches over slush, and two one-way ledges (each with a low step) above the banana's head. When Arni stands on a ledge, both halves hop up onto it, one each side of him, and come back down when the banana rejoins. The boss no longer cracks the ice when he crashes or lands. *This replaces "holes stay" below:* thin ice always grows back, after 3 s on a boss's lake and 4 s elsewhere.
- **Decided 2026-12-06 (Milestone 4):** level letters are ice `I`, thin ice `-`, icicle `!`, wind `>` `<` and `'` (up), ice breath amber `i`, Frostling `F`, Snowpeel `W`; Banana Split reuses `K`. Thin ice grows back a few seconds after it breaks, except on the boss's lake, where holes stay. Wind comes in timed gusts with a warning. Ice breath lasts the whole level, like the movement powers; each frozen minion thaws after about 6 s. Icicles grow back. If the avalanche catches Arni he loses a heart and goes back to the last checkpoint. Frostlings are beaten like any minion.

### World 4: Lagoon
- **Mechanics:** **water** areas (swim physics), **tides** that rise and fall on a timer, currents, bouncy jellyfish, sand that dig claws clear, air bubbles (just for show; you can't drown, because the game is forgiving).
- **Power-ups:** **Swim fins** (fast swimming in any direction), **Baby Arni** (tiny Arni in a diaper with a pacifier who fits through mouse holes into egg rooms), **Dig claws**.
- **Swimming without fins:** Arni can always doggy-paddle slowly (JUMP gives a weak stroke). Fins make you fast and agile, so levels never get stuck behind a power-up.
- **Levels:** Banana Beach · Coral Drop (a vertical fall down a reef) · Sunken Ship (keys, flooded rooms) · Tide Pools (the tide decides the route) · boss.
- **New minions:** *Peel Shark* (swims back and forth, then lunges), *Puffnana* (puffs up into spikes when you get close).
- **Boss: Captain Plantain.** A pirate banana on his ship who fires banana cannonballs, while the deck floods phase by phase. In phase 3 (fully underwater, him up in the crow's nest) he also drops slow, sinking **depth bananas** (one heart each). Each one starts at the surface after a short ripple, and only where Arni has time to sidestep, even swimming up at full speed; one he has swum under fizzles out.
- **Baby Arni's look (2026-12-08):** a big-head chibi with large glossy eyes and head spikes, so he reads as a baby dino rather than a fish in the water, in a puffy diaper brief with tape tabs. Goat mode's kid matches (horns instead of spikes).

### World 5: Sky
- **Mechanics:** **clouds** (one-way platforms, soft to land on), **wind gusts** that push you sideways or up, floating islands that bob, balloon platforms that pop, a falling level, and the airship deck.
- **Power-ups:** **Jet pack** (SPECIAL gives thrust from a fuel gauge), **Wings** (hold JUMP while falling to glide), **Mega Arni** (giant for about 10s and stomps everything, a power-up for fun rather than need).
- **Levels:** Cloud Steps · Skyfall (fall down through clouds while dodging) · Storm Tower (keys, vertical) · The Airship Chase (autoscroll) · **Rex's Airship** (the finale).
- **New minions:** *Bananacopter* (a flying patroller with a propeller), *Balloon Bunch* (minions floating on balloons; pop a balloon and they drop).
- **Final boss: Sky Rex.** He uses moves from all three earlier bosses in new combinations, has more phases, and the Golden Egg is the prize.
- **Decided 2026-12-09 (Milestone 7):**
  - **Clouds** (`+`) are one-way platforms you jump up through, like branches. Landing gives a small squash and a puff, with no bounce. There's no drop-through with ↓.
  - **Bobbing islands** (`Q`) are solid platforms that bob slowly up and down. **Balloon platforms** (`0`) wobble for about 1 s after Arni lands, pop, and grow back after about 4 s, like thin ice.
  - **Mega Arni** (amber `x`): twice the size for 10 s and invincible. Touching a minion beats it, and he smashes breakable blocks, never terrain. Against a boss, a stomp counts as one normal hit, so he can't skip a fight. He's always an optional reward (reachability never needs him), and he shrinks back early where the space is too tight for him.
  - **Bananacopter** (`e`) patrols the air in a wave. Stomp or whip it. **Balloon Bunch** (`9`) is a Bunchling under 1–2 balloons. Whip or roar to pop a balloon; once all are popped it drops and becomes a normal Bunchling. Both count for the All baddies trophy.
  - **The Airship Chase** (w5-4) reuses `chase.ts` with its own look: storm clouds close in from the left (Rex's cannon fire was dropped while building) while Arni chases the airship to the right. Sky has no secret exit.
  - **Sky Rex** borrows from **v1 Rex, Banana Split and Captain Plantain** (not the Goat King, whom many kids won't have met). The fight is on the airship deck, in 3 phases. Each phase adds one borrowed move to Rex's own: a split dash (built as a plain fast dash), then cannonballs you whip back, then both. He reuses the `K` letter.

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

**Reworked in an interview on 2026-12-08** (the egg rescue rework, Milestone 5.5). Why: picking up an egg was too easy, so every level fed 3 hatches back to back and each one mattered less. And the mechanic was never really introduced.

### Earning an egg: 3 accolades per level

Each level awards **one hatchable egg per accolade**, at most 3:

| Accolade | How | Notes |
| --- | --- | --- |
| **Goal** | Finish the level its way (exit gate, or beat the boss) | Always the first egg |
| **Clutch** | Find **all 3 eggs in one run** | The 3 eggs in the level are one clutch: "a clutch only hatches when it's together". The HUD shows the clutch count as today, and 3/3 flashes "Clutch complete!". Eggs found on an earlier run don't count. |
| **Enemies** | Defeat **every placed minion in one run** | New. Counts every beatable minion placed in the level map. It doesn't count respawns, summons, icicles, harmless fainting goats, Cutie or the guard. On boss levels it's the boss plus any minions placed in the arena. |

- The **40+ coins trophy is dropped** in Arni 2: coins fill the wallet now, so the enemies accolade takes its slot.
- **No crowded HUD for enemies.** There's no permanent counter. When the number left reaches **10**, "10 left!" flashes. At **5**, "5 left!" flashes. The **last minion standing** gets a "LAST ONE!" marker over its head until it's beaten. (If a level starts with fewer than 10, the first flash is at 5.)
- Per world: 5 levels × 3 = 15 eggs, as before. Goat Keep: K1–K3 × 3 = 9; the throne (K4) has no eggs. **84 babies** in total, unchanged.
- An accolade is earned once, for good. Replays are for the accolades you're missing.

### Which baby: hybrid draw

The roster already fits exactly: every world has **10 commons + 4 rares + 1 super-rare** (the Keep has 6 + 2 + 1).
- **Goal and clutch eggs** (2 per level, 10 per world) hatch into a **random common** from that world's commons not hatched yet. They're always a surprise.
- **Each level's enemies egg is pinned** to one rare or super-rare. **The boss level's enemies egg is the world's super-rare** (in the Keep, K3's). (The level list showed it as a framed silhouette at first; that was dropped for the trophy medals below, decided 2026-12-08.)
- No duplicates and no luck: earning every accolade in a world completes its set.

### Hatching: tap the trophy, on the end screen

- The end screen shows the 3 trophy medals (below). An earned accolade whose egg hasn't hatched shows the egg on its medal, **wobbling, with "Tap to hatch!" under it**. Tapping the medal plays the full hatch moment for that egg (tap to skip ahead), then the card comes back with the baby popping onto the medal. Enter or Space hatches the next waiting egg, then takes the main button once none are left. Missing medals are greyed out with a hint ("2 of 3 eggs this run", "3 bananas got away").
- **Decided 2026-12-08** (replacing "hatch right away"): the hatch started by itself a second after the card opened, so the card was barely seen and the hatch wasn't the player's choice. Now the card is read first and the player starts the reward. Any of the level's waiting eggs can hatch here, a new one or one left at the nest on an earlier visit.
- **Left without tapping, skipped or interrupted** (Next or Map, Skip, or quitting the game) → the egg waits at the nest. The nest keeper hatches waiting eggs any time, and "Hatch them all!" plus the group photo stays for a backlog of more than 3.

### Showing what's left

- **One look everywhere** (decided 2026-12-08, after the first build): each accolade is a **trophy medal**, a round badge with one icon: **Clear** (the exit gate), **3/3 eggs** (an egg) and **All baddies** (a banana). Earned: a gold ring, full colour and a green check. Missing: a dim ring and a grey icon. Players never see the word "clutch". Code: `trophyRow.ts` and `scenes/systems/TrophyMedal.ts`.
- **Level list** (each door's world list): the 3 medals above every level, so what's left shows at a glance.
- **Level start:** the level's 3 medals with their one- or two-word labels at the top, for a few seconds, until the level has all 3.
- **End screen** and the intro's "Bring them home!" card: the same medals, bigger.

### Buddies and perks

- **Any hatched baby can be the buddy.** The 3-of-a-species unlock is gone (decided 2026-12-06, already built). The save's `buddy` holds the baby's id.
- **One perk per species, stronger with rarity.** Which baby you pick now matters, and there are still only 6 perks to tune. Rocco (legendary) keeps his roar beam.
- **Buddies never interact with levels** (decided 2026-12-08): no buddy-only routes or spots. Perks stay passive and general, so no-gates still holds.

Built with these numbers in Milestone 5.5 (tune in Milestone 9). Checkpoint perks (regrowths, catches, the heart comeback) trigger only the first time each checkpoint lights. "Amber" for the super raptor means the power-up bubbles that pop out of amber.

| Species | Common | Rare | Super-rare |
| --- | --- | --- | --- |
| Raptor: **coin magnet** | pulls coins within 3 tiles | 5 tiles | 7 tiles, and pulls amber too |
| Bolt-baby: **egg radar** | chirps when a clutch egg is on screen | also points to the nearest clutch egg off screen | also points to the last minion standing |
| Woolly: **fluff guard** | blocks the first hit in each level | blocks 2 hits | blocks 1 hit, and it grows back at every checkpoint |
| Plesiosaur: **long powers** | timed powers last 25% longer | 40% | 60% |
| Pterodactyl: **catch** | catches 1 fall per level | 2 falls | 1 fall per checkpoint |
| Goat kid: **head-start** | 1 golden bonus heart | the golden heart comes back once, at a checkpoint, if Arni is at full hearts | 2 golden hearts |

### Moving in and v1 carry-over (rule decided 2026-12-08)

The same rule applies on moving in (preview, replacing today's `moveIn` rule of one kept egg per full-clutch v1 level, max 10) and to the v1 save at release (built in Milestone 9). Past progress turns into accolades: **goal** for each level beaten, **clutch** where the v1 best was 3 eggs (v1 keeps the best count *per run*, and the preview save's All Eggs trophy is per run too, so this matches the one-run rule), and **enemies never** (v1 didn't track it). That's at most **20 eggs**, so all 10 enemies eggs, including both worlds' rares and super-rares, are a reason to replay Worlds 1–2. Coins and unlocks are still decided in Milestone 9. The preview dev shortcut `dev=beat10` marks the 10 goal accolades.

### The move-in intro

**Story cards** (tap to continue):
1. **Rex escaped!** He ran out the back of his factory… (as today)
2. **…with the whole clutch!** He snuck into the World Hub and grabbed every egg in the nest.
3. **Eggs everywhere!** As he fled over the mountains, the eggs tumbled out of his sack and scattered across the land. Silhouettes: a raptor, a bolt-baby, a woolly, a plesiosaur, a pterodactyl and a "?" — "…and they're not all dinos!"
4. **Bring them home.** "Earn 3 eggs in every level!" The 3 trophy medals (Clear, 3/3 eggs, All baddies) light up one at a time.

**Then a playable walkthrough in the hub**, which grows today's first-visit tour (`tour.ts`: an arrow to the nest, then to the World 1 door). It's led by the **nest keeper**, with one-line speech bubbles:
1. An arrow leads Arni to the nest. "You brought eggs home! Let's hatch one."
2. A guided hatch of the **first earned egg** (a random common; every save that can move in has at least 10 goal eggs, so no fallback is needed).
3. On the name card, **Make buddy** is highlighted, and you have to tap it. Then the perk card: "Pip pulls coins to you. Every kind of baby has its own trick, and rarer babies do it better."
4. "You've got 9 more eggs!" Then **Hatch them all!** and the group photo.
5. "3 eggs to earn in every level! Check the trophies behind each door. Try the World 1 door!" Then the arrow leads to the World 1 door, as today.

**Total eggs: 84 babies to rescue**: Worlds 1–5 give 15 each (5 levels × 3 accolades) and Goat Keep gives 9. All of them = 100% completion.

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

Every decoration still to earn has a **"?" signpost** where it will stand: walking up to it shows what unlocks it ("Someday… Rescue 25 babies"), and walking past an unlocked decoration shows the achievement it marks. Secret ones (the goat statue) get no signpost until they're found (built 2026-12-08).

## Goats 🐐

### Goat Keep (secret bonus dungeon)
- **How you get in:** in *Avalanche Pass* (World 3, level 4), a hidden climb starts past the nest: hidden ledges, a cliff shelf and scaffolds up to a cave on a summit, out of sight from the nest. Cutie hops it ahead of Arni, a coin trail marks it, and the cave bleats from afar. Going in opens Goat Keep's door in the hub (beside World 3's) and puts the goat statue there. Layout: `arni-keep-levels.md` section 3.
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
- **Reward:** **goat mode** unlocks, plus the goat-kid buddy, goat-horn hats in the shop, and the golden goat statue. Leaving the Keep after the King goes straight to the statue, which taunts **"BAAAAAH. HIT ME IF YOU DARE."**, so the player knows to whip it for goat mode.
- **Goats baa a lot.** Every goat baas on its own every few seconds near Arni, one at a time, in its own voice (deep rams, high kids), and when pawing, hit or beaten.

### Goat mode (a skin swap only)
- Switch it by whipping the hub goat statue. It's saved, and can be on or off for any level, including hard mode.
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
   - `eggs: Record<levelId, boolean[3]>` (which eggs, not how many). *From Milestone 5.5: per level, the accolades earned (`goal`, `clutch`, `enemies`), and `hatched` keys become `"w1-2#goal"` etc.*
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
- `LevelSelectScene` gets reused as each door's world level list (with 3 trophy medals per level and gold or hard-mode trophies).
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
| 2 ✅ | **Hub and meta** | "Move into the World Hub" button on the level map after the 10 levels (preview only), then `HubScene` as the start screen, doors, the nest and hatching, buddies and perks, shop (cosmetics and upgrades), auto decorations, intro cards |
| 3 ✅ | **Movement powers and mechanics** | Wings, claws, jet pack, dig (they last the whole level); vertical camera and parallax; keys, doors and switches; snow and sand; reachability with abilities. *Ice, icicles and wind moved to Milestone 4, clouds to Milestone 7 (decided 2026-12-06).* |
| 4 ✅ | **World 3: Frozen Peaks** | Ice and thin ice, icicles, wind gusts; the **avalanche chase** in Avalanche Pass (a scrolling chase, reused for Sky's airship chase); ice breath; Frostling and Snowpeel; 5 levels with Banana Split; music. The secret goat trail waits for Milestone 5 (decided 2026-12-06). *First real playtest of the new level shapes.* |
| 5 ✅ | **Goat Keep and goat mode** | The secret goat trail in Avalanche Pass (its own milestone, not part of World 3's), 5 goat enemies plus Cutie, 3 levels, Goat King, goat mode skin swap and bleats. *Built 2026-12-07 (#55–#69); the real-iPad check is still to do.* Decided while building: the Keep is its own secret world 3-B with a hub door; stomping a fainting goat bounces Arni; Cutie scouts the trail when Arni walks up to her (not when the avalanche stops); the goat statue toggles goat mode; the King's rewards are goat-horn hats and a golden statue. *Added 2026-12-08 (#72):* Cutie guides Arni out of the Ram Halls' dead end (once he has key 1 and lingers there, or he walks right up to her), shouts "COWABUNGAAAH!" and dives down the chute. *Reworked 2026-12-08 after playing it:* the secret cave moved from a ledge over the nest to a summit at the top of a hidden climb (with a coin trail, Cutie leading the whole way, and the cave bleating from afar); leaving the Keep after the King goes to the statue, which taunts "BAAAAAH. HIT ME IF YOU DARE."; goats baa on their own. Level details: `arni-keep-levels.md`. |
| 5.5 ✅ | **Egg rescue rework** | Decided 2026-12-08 (see "Eggs → babies → buddies"): 3 accolade eggs per level (goal, clutch in one run, every minion), the hybrid draw (random commons, pinned rares and super-rares), eggs hatch on the end screen, the enemies-left flashes and LAST ONE marker, trophy medals (Clear, 3/3 eggs, All baddies) on the level map, end screen and level start, perks by rarity, the nest keeper and the new move-in intro with a walkthrough. Built before the Lagoon, so new worlds are made with accolades from the start. *Built and merged 2026-12-08 (#75–#83, #86); the real-iPad check is still to do, and so are the user's checks of the keeper's name, the perk numbers and the Skip button size.* Decided while building: on boss levels every placed minion counts, and "N bananas left behind!" flashes before the arena gate closes (LAST ONE! never points past a closed gate or at the boss); the common raptor reaches 3 tiles (192 px); the rare and super bolt-baby point to the nearest off-screen egg with no range limit; a baby is saved at the pop, and Skip or quitting leaves the egg waiting at the nest; the very first baby still becomes the buddy by itself, except in the walkthrough, where Make buddy is required; trophy medals also show on locked levels as a teaser, and the throne keeps its old badges; the 3 egg slots and the level-start banner were swapped for those medals after the first look (too confusing, too wordy); the nest keeper is "Nana Tess" (a placeholder in `NEST_KEEPER_NAME`), her walkthrough lines sit in a bubble pinned to the top of the screen (her own greeting stays hidden until the walkthrough ends), and she stays a dino in goat mode; her art (a triceratops in profile, apron tied at her back, monocle) was signed off after two rounds. |
| 6 ✅ | **World 4: Lagoon** | Water and tides, swim fins, Baby Arni, 2 minions, 5 levels, Captain Plantain, music. *Mechanics, minions, boss and music merged by #91; the 5 levels (Banana Beach, Coral Drop, Sunken Ship, Tide Pools, and the ship with a new 3-egg dock) built 2026-12-08, the real-iPad check is still to do.* Decided while building: the reachability lint now opens locked doors (it doesn't play the keys; `enoughKeys` checks they exist), a fall's nest may sit at the bottom of a tall level, and Goat Keep's play numbers moved to 21–24 to make room. |
| 7 ✅ | **World 5: Sky and the ending** | Clouds (wind and the scrolling chase come from Milestone 4), Mega Arni, 2 minions, 5 levels, Sky Rex, ending, credits. *Decided 2026-12-09 (see "World 5: Sky" and "Story"); built 2026-12-09 (#97–#108) on the milestone branch `claude/arni-v2-milestone-7-dbf866` and merged to `main` by #109; the real-iPad check is still to do, and so is a hand playtest of the Sky levels (Storm Tower's updraft floors, the Airship Chase's balloon gauntlet) and filling in the kids' names (`CREDITS_TESTERS` in `ending.ts`).* Decided while building: Sky Rex's split dash is a plain fast dash (capped at 900 px/s, wind-up at least 400 ms); he runs at difficulty 8; the airship deck has its own `airship` theme (its run-up plays the Sky tune); the chase has the storm only, no cannon fire; Goat Keep's play numbers moved to 26–29; Mega Arni is invincible to spikes too (pits and lava still count), smashes only what he runs into (never what he stands on, never transform amber), and a Mega bubble waits for Baby Arni to reach room; a shattered frozen Balloon Bunch pops both balloons; the dropped Bunchling ignores hits for 400 ms; the ending's first viewing can't skip the hatch or the credits, later ones skip with one tap; an interrupted ending plays again when the hub loads; Rocco is a goat kid in goat mode; the Nest Book has a Golden Egg page; Sky Rex's victory card has only "The ending"; a preview save unlocks the level after every beaten one when it loads; bosses can't be carried out of their arena on a long frame. The crumble and thin-ice regrow hitbox bug is fixed in live levels too (#108, it changes v1 play: a regrown tile is solid all the way across again). Left for later: in Cloud Steps (w5-1) the start Bunchling can still reach an idle Arni after about 13 s by dropping cloud to cloud (cols 20–22, then 15–18, then the start floor); `walkersNearStart` in `skyLint.ts` should follow chained drops and drop spawns placed in the air to where they land, and w3-2 should come off its known list (the lint does not flag it). |
| 8 | **Hard mode** | Overlay format, 25 overlays, night color scheme, boss scaling, gold trophies and rewards |
| 9 | **Polish and release** | **Build v1 → v2 carry-over** (the egg rule is decided in 5.5; decide unlocks and coins), balancing (prices, difficulty), performance pass on the old iPad, PWA cache bump, update `arni-design.md`, release |

### Milestone 5.5 build order

Small PRs, tests first, all preview only:

| # | PR | What |
| --- | --- | --- |
| 1 | **Accolades core** | Save v2: per-level accolades, `hatched` keyed `w1-2#goal`, a small conversion of existing preview saves. `trophies()` becomes goal, clutch (all 3 eggs in one run) and enemies (`placedMinions(level)` counts beatable placed minions). The coin trophy goes. `waitingEggs` reads accolades. `moveIn` uses the new rule (goal per beaten level, plus clutch where the All Eggs trophy was won). `dev=beat10` sets goal accolades. |
| 2 | **Hybrid draw** | `PINNED_RARE: Record<levelId, babyId>` (enemies eggs), with the boss level → the super-rare; goal and clutch draw from commons only. Tests: every rare and super-rare is pinned exactly once, and each world has 2 × levels commons. |
| 3 | **Buddies by rarity** | `PerkState` takes the baby's rarity (table above). |
| 4 | **Enemies left** | "10 left!" and "5 left!" flashes and the LAST ONE marker (pure `enemiesLeftCue(before, after)` plus a thin scene system). |
| 5 | **End screen hatching** | Victory screen: 3 trophy medals, newly earned eggs hatch in place, skip → waits at the nest. Hints for missing accolades. |
| 6 | **Level list and banner** | 3 trophy medals per level (built first as egg slots with the pinned silhouette, and a start banner; both swapped for the medals). |
| 7 | **Nest keeper and intro** | Nest keeper sprite and spot, the 4 new story cards (scattered eggs, "not all dinos" silhouettes, the 3 trophies; they replace today's "Arni held onto N eggs" card), and the walkthrough added to `tour.ts`: first hatch → make buddy → perk card → hatch all → World 1 door. |
| 8 | **Wrap** | Changelog, `arni-babies.md`, a browser check of the whole move-in flow, then the real iPad. |

Art that can be made alongside PR 1: the nest keeper (idle and talking poses), card 3's scattered eggs, the LAST ONE marker, and the trophy medal icons.

### Milestone 7 build order

Decided 2026-12-09. Small PRs, tests first, all preview only. They target the milestone branch `claude/arni-v2-milestone-7-dbf866`, which merges to `main` as one PR at the end. Agent rules: `arni-m7-build-brief.md`.

| # | PR | What | Needs |
| --- | --- | --- | --- |
| A | **Sky terrain** | Clouds `+`, bobbing islands `Q`, balloon platforms `0`; the `sky` theme's tiles and backdrop; a sandbox; `arni-sky-lab.html` | — |
| B | **Mega Arni** | Amber `x`, the transform, its pose and badge, the boss rule, shrinking in tight spaces | — |
| C | **Sky minions** | Bananacopter `e`, Balloon Bunch `9`, their art, sounds and goat looks | — |
| D | **Sky Rex** | `skyRex` in the boss framework (3 phases borrowing Rex, Banana Split and Captain Plantain), the airship-deck arena, art, voice, a sandbox | — |
| E | **Music** | Sky, the final boss and the ending tunes, in the `music.ts` format | — |
| F | **The 5 Sky levels** | World 5 in `WORLDS`, Cloud Steps, Skyfall, Storm Tower, The Airship Chase, Rex's Airship; pinned rares; reachability | A–E |
| G | **The ending** | The Golden Egg hatch, Rocco and his roar beam, party cards, credits, `hardUnlocked`, the hard mode "coming soon" door, statues for Banana Split, Captain Plantain and Sky Rex | D (and F for the real trigger) |

Checkpoint 1 (after A–E) and checkpoint 2 (after F–G): a browser smoke test and an adversarial review, at most 2 review rounds each.

*Done 2026-12-09:* A–G merged as #97–#103, then fixes from the reviews and playtests: #104 (Sky Rex stays in his arena), #105 (Sky art polish), #106 (ending polish), #107 (Sky levels polish: start spots clear of minions, updraft signs, the airship deck's ground) and #108 (the regrow hitbox fix, live). The milestone merged to `main` as #109.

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

## Tasks to add

- **Best time per level** (asked for 2026-12-08). Keep each level's best time locally (in the save, per level id, preview save only until release) and show it on the end card beside this run's time ("Time: 0:57 · Best: 0:49"), with a little "New best!" when you beat it. Only a finished run counts (the goal or the secret exit), and a dev sandbox never records one.
