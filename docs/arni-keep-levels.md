# Goat Keep: level design drafts (Arni 2, Milestone 5)

These are drafts for review **before anything is built**; nothing here is code yet. The ASCII uses the real legend (`src/lib/arni/level/legend.ts`) plus a few **proposed** letters, flagged below. The drafts follow:

- the decisions in `arni-2-plan.md` ("Goats 🐐");
- the user's notes from the World 3 playtest;
- the user's answers to the first draft's open questions (section 7);
- the goats as built in PR #55 (`src/lib/arni/goats.ts`, `enemyAi.ts`, final at 9805b29);
- an adversarial review of the second draft (fixes listed in section 7).

## 1. Overview

Goat Keep is a mountain fortress at the top of the Frozen Peaks. It is **its own secret world** (world 3-B), and the whole dungeon is one long climb to the Goat King's throne. Each level does a different job:

- **The Goat Trail** (K1) comes out of the secret cave in Avalanche Pass, crosses two bramble pens of fainting goats and climbs a cliff shaft. It ends at the Keep's main door, where Cutie and the guard live.
- **The Ram Halls** (K2) is the keys level. It has rams in long halls, a two-row crawl under the floor where a fainted goat is your only shield, a tower climb, a one-way chute into a lower hall with an egg vault, a key past a Screamer's pen, a switch and a lift.
- **The Screaming Tower** (K3) is the hardest level. It has a stomp stair, a stair a Screamer shoves you off, a glide between two towers, and a belfry: key, door, switch, then a gate opens into a shaft whose only footholds are grazing goats.
- **The Goat King's Throne** (K4) is a short approach and the arena.

**Difficulty** ramps through the goats rather than through precision:

- K1 teaches each goat alone.
- K2 puts two together: a ram against a stiff fainter, or a Screamer shoving you while you're on the goats.
- K3 makes you *use* goats as machinery: a whole shaft whose only footholds are goats, each one a platform on a 4-second timer.

Every level **weaves vertical and sideways**:

- K1 goes sideways, up, sideways.
- K2 goes sideways, up, sideways, down, sideways, up.
- K3 goes up, sideways, up.

Each Keep level is about 2–3× a World 3 level, so they carry 4–5 checkpoints (World 3 has 1–3). The budget keeps any two at least 35 tiles apart on either axis (columns or rows), so each level carries the few that fit (see each level's list). A **bottomless pit gets its own checkpoint right before it** where the spacing allows; K1's bridge does. K3's glide cannot (see K3).

| Level (id) | Size (cols × rows) | Shape | Checkpoints | Eggs | Powers (amber) | Goats | Est. play (first clear) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K1 The Goat Trail (`w3b-1`) | 132 × 36 | sideways → up → sideways | 2 | 3 | claws `k` | all four, one at a time; Cutie + guard | 4–5 min |
| K2 The Ram Halls (`w3b-2`) | 150 × 35 | sideways → up → sideways → down → sideways → up | 3 | 3 | ground pound `p`, fire `f`, heart `h` | rams + fainters together; keys, switch, gate, lift | 6–8 min |
| K3 The Screaming Tower (`w3b-3`) | 64 × 60 | up → sideways → up | 2 | 3 | wings `v` | stomp stair, brace stair, the goat shaft | 6–8 min |
| K4 The Goat King's Throne (`w3b-4`) | 100 × 16 | sideways + arena | 2 | **0** | heart `h` | kid stampede; the King | 2 min + fight |
| *for comparison: World 3* | 22×64 to 210×20 | | 1–3 | 3 | | | 1.5–3 min |

**9 eggs in all** (3 each in K1–K3; the throne level has none).

**Size check** against the old-iPad budget: the largest v1 level (Rex's Throne) has 611 non-empty cells. K1 has 562, K3 543 and K4 343. **K2 has 1050**, mostly thick hall floors and roofs. When building, thin those to one row or draw them as backdrop.

## 2. Letters and goat rules

| Letter | Thing | Status |
| --- | --- | --- |
| `B` | Billy Ram | built in #55 |
| `Y` | Screamer | built in #55 |
| `Z` | Fainting goat | built in #55 |
| `j` | Kid goat | built in #55 |
| `u` | **Cutie**. In Avalanche Pass she is the scout who shows the trail (decided: yes, she's the scout) | proposed |
| `M` | **Main door + guard**. It marks the door's bottom-left tile. The door is 2×3 and solid, and the guard (2 tiles wide) always stands just left of it | proposed |
| `@` | **Secret exit**: a cave mouth that ends the level another way and marks Goat Keep found | proposed |
| `K` | The Goat King. It reuses the boss letter, with `boss: "goatKing"` and `bossOnThrone: true` | proposed |
| `#` `=` `^` | With `theme: "keep"`: brick, wooden scaffold (one-way) and **brambles** (keep art for `^`; goats graze on them) | proposed (brambles need one new tile sprite) |

### Goat rules: built in #55, and to build with the levels

**Built in #55** (final at 9805b29):

- **Fainting goat `Z`.** On stone it wanders slowly and turns at edges. It's harmless, and hits only startle it.
  - **Startled by:**
    - Arni landing within **2.5 tiles on its own floor**;
    - a whip, a **stomp**, fire or ice breath;
    - a ground pound (with line of sight);
    - **(a)** a scream ring that reaches it (with line of sight).
  - **When startled** it goes stiff, then faints for **4 s**. It shakes near the end, then gets up.
  - **The platform:** its back is a step **56 px** (about ⅞ of a tile) high. Reachability lets a goat step rise **5 rows**, assuming a charge that's 85% full; that's the limit, with 1 px to spare.
  - When it topples under Arni, he's popped onto its back **only if there's headroom**, otherwise beside it.
  - **Stomp-hopping** is how you cross a pen: jump on a goat's head and **bounce off it**, the same bounce as any stomp. The bounce keeps Arni in the air through the goat's stiff beat (0.35 s), so he comes down on its fainted back rather than in the brambles under it. Then hop on to the next. (Before this rule, a stomp had no bounce, so Arni fell into the brambles and lost a heart.) Every other startle keeps the stiff beat with no bounce.
- **(b)** A charging ram that hits a fainted goat is stunned, the same as hitting a wall.
- **(c)** Walls block scream rings.
- **(d)** A ground pound startles fainters within 4 tiles, with line of sight.
- **Billy Ram `B`.**
  - He sees 8 tiles ahead and paws for 0.7 s, then charges.
  - He **charges right off ledges** and keeps charging until a wall stuns him. On flat ground the charge ends in a skid after 2.2 s.
  - He can only be hurt while stunned. He is 62 px tall, and a charging ram knocks Arni back hard (2.2×).
- **Screamer `Y`.** It wakes within 6 tiles and screams every 3 s, after a 0.65 s wind-up. Its rings reach **5 tiles** and only push. **Crouching on the ground braces** you, so the shove is a quarter as strong.
- **Kid goat `j`.** Kids hop in a ripple, about one hop a second, and go down in one hit.

**To build with the Keep levels** (not in #55):

| Rule | Why |
| --- | --- |
| **Grazing:** a fainter whose floor is **brambles** (`^`) stands in place, facing its spawn direction, with no patrol, until startled. After it gets up it grazes again. | Every bramble pen, tuft and shelf in K1–K4 relies on it: the goats stay exactly where the map puts them. |
| **Reachability:** a grazing fainter is a goat step at **its own cell**, the same as #55's goat step but on brambles. | #55 only counts goats on standable floor, so every bramble goat reads as unreachable today. The checks in section 8 patch this in. |
| **Level tests:** a boss-level egg exemption | K4 has no eggs. |

**Design limits the drafts keep to:**

- **Main-path goat steps are at most 4 rows.**
- **5-row goat steps are only for eggs** (and K2's optional vault key), with the goat **at the ledge's edge**, never under it.
- **Nothing overhangs a grazing goat.** One accepted exception is in K3's goat shaft: each left shelf's corner reaches 12 px over the edge of the right goat's back below it. It is 166 px above the back, so Arni still has room to stand there (134 px).
- Goats sit on bramble tufts so they stay at their step.

## 3. The secret trail entrance (Avalanche Pass, w3-4)

**When:** after the chase stops. The avalanche stops at column 172 (`chase.stopCol`) and the nest is at 178, so everything secret sits at **x ≥ 173**. Nothing in it is behind the start or needs running back, so `chaseProblems` stays happy (checked).

**What happens:**

1. **Teaser, during the chase** (optional; art and script only, no level change). As Arni passes the egg ledge `====` at x 158–161, Cutie peeks over the ridge above it, bleats, and darts off to the right. There's no detour, so the chase's fairness is untouched.
2. **The find, on the safe ground.** Cutie the scout (`LevelDef.cutieScout`) waits at **x 173**, the first safe column, 5 tiles before the nest.
   - She starts bleating and hoof-waving ("this way!", a one-line bubble) as soon as Arni walks up to her (within about 8 tiles), whether or not the avalanche has stopped, so a kid who outruns it still sets her off.
   - When he comes within about 4 tiles she hops the whole **secret climb**, waiting at each stop until Arni is close, and never going back left: two hidden scaffold ledges, the cliff shelf behind the nest, three scaffolds up, the summit, then into the cave.
   - The camera's look-ahead puts her on screen well before the nest. Even so, a kid sprinting right can still touch the nest first; that's the nature of a secret.
3. **The climb.** The cave is **not** just a ledge over the nest (the first version was, and it didn't feel like a find). It sits on a summit about 28 tiles past the nest and 14 rows above it, out of sight from the nest. Three things lure Arni up:
   - **Cutie**, hopping ahead (above).
   - **A coin trail**: 15 coins up the ledges, along the shelf, up each scaffold and across the summit to the cave.
   - **The cave bleats.** While Arni is within about 32 tiles (from the nest, and before it), the cave lets out a hollow, far-off baa every 3.8 s, with a faint "Baa…?" drifting out of its mouth (`goatBaas.ts` `CAVE_ECHO`, played by `ExitGate`).
   - A fall off a scaffold lands on the shelf, so a missed jump is never a dead end.
4. **The cave.** Touching the cave mouth `@` ends Avalanche Pass as **beaten** (the same as the nest; eggs and coins are kept). A "You found a secret trail!" card plays and `goatKeepFound` is set. Then **K1 The Goat Trail** (`w3b-1`) starts at the other end of that cave. Back in the hub, the Keep's own door and the goat statue have appeared (section 6).

**The w3-4 layout** (as built 2026-12-08). Six rows of sky were added on top and 26 columns on the right, so the level is now **210 × 20** (it was 184 × 14). Everything left of column 179 is the old level, moved down 6 rows. Columns 160–209:

```
      160       170       180       190       200      209
 0    .................................................#
 1    .................................................#
 2    .................................................#
 3    ......................................o.o.o...@..#
 4    ....................................##############
 5    ................................oo..##############
 6    ................................==..##############
 7    .............................oo.....##############
 8    .............................==.....##############
 9    ..........................oo........##############
10    ..........................==........##############
11    .....................o.o............##############
12    ...................###############################
13    E...............oo.###############################
14    ==..............==.###############################
15    .............oo....###############################
16    .....o.o.o...==....###############################
17    ..................N###############################
18    ##################################################
19    ##################################################
```

- The nest is at (178, 17), untouched; players who don't notice Cutie finish as before.
- The hidden ledges are scaffold `=` at (173–174, 16) and (176–177, 14). They lead onto the **shelf** (x 179–195, top at row 12), a cliff right behind the nest.
- The climb is three scaffolds, each 2 rows up and a short hop right: (186–187, 10), (189–190, 8) and (192–193, 6).
- The **summit** (x 196–209, top at row 4) has the cave mouth `@` at (206, 3).
- Every hop fits a plain jump (2 rows up, at most 4 across); `unreachableThings` and `chaseProblems` are both clean.
- In `LevelDef`: `secretExit: { to: "w3b-1" }` and `cutieScout`. Her stops are (173, 17), the ledges above, the shelf (180, 12), the three scaffolds, the summit (198, 4), then the cave.

**Why not a trail level of its own?** The detour is the "found it!" moment, and the Keep's first level *is* the trail: K1 starts with outdoor mountain path before the walls. That keeps the Keep at 3 levels plus the boss.

## 4. The levels

**Reading the maps:**

- Coordinates are `(x, y)`: column from 0, row from 0 at the top.
- "s27" means "standing in row 27".
- Rulers over each map give the column, and the leading number is the row. Strip the 4-character prefix to get the level rows.

**Jump numbers** are the ones reachability uses (#55):

- A normal jump climbs 2 rows, a charged jump 4, and a level jump crosses 4 columns.
- From a goat's back, a jump climbs 5 rows (at the limit).
- Claws climb about 8 tiles before tiring.

**Height maths.** The model treats standing at a goat's cell as standing on its shelf, so every goat step below was also worked out by hand, in pixels (T = 64):

| Move | Needs | Available |
| --- | --- | --- |
| Floor up to a ledge n rows up | n·64 | normal 185, charged 265 (85%) to 281 (full) |
| Floor onto a goat on a shelf n rows up (stomp) | n·64 + 55 | 3 rows: 247 (charged ✓); 4 rows: 311 ✗ |
| Fainted back (+56) up to a ledge n rows above the goat's floor | n·64 − 56 | 3 rows: 136 (normal ✓); 4 rows: 200 (charged ✓); 5 rows: 264 (charged, 1 px at 85%: **eggs only**) |
| Goat back onto the next goat, n rows higher (stomp) | n·64 − 1 | 2 rows: 127 (normal ✓); 4 rows: 255 (charged ✓) |
| Standing on a fainted back | 56 + 78 = 134 px of headroom | |

**No overhang.** A fainted back is 87 px wide (±44 from the goat's centre). Every ledge and post next to a goat starts at least a column clear of the goat's own column, so nothing is over its back.

### K1: The Goat Trail (`w3b-1`)

*Out of the cave and up to the Keep's front door. Meet every goat one at a time, then bring Cutie so the guard lets you in.*

```
    0         1         2         3         4         5         6         7         8         9         0         1         2         3 
    012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901
 0  ..................................................................................................................................##
 1  ...................................................................................................................u..............##
 2  ..................................................................................................................===.............##
 3  .............................................................................................................................o.oE.##
 4  .....................................................................................................................===.###########
 5  ..................................................................................................................................##
 6  ...................................................................................................................===............##
 7  ...................................................................................E...............................C..Y...M....N..##
 8  .................................................................................####.............................##################
 9  .................................................................................##...............................##################
10  .................................................................................##.......o.o......C............B.##################
11  .................................................................................##...........=======.##...=======##################
12  .................................................................................##...................##............................
13  .................................................................................##.....======........##............................
14  .................................................................................##...................##............................
15  .................................................................................##...................##............................
16  .................................................................................##...................##............................
17  .................................................................................##.####..............##............................
18  .................................................................................##...................##............................
19  .................................................................................##...................##............................
20  .................................................................................##........C..........##............................
21  .................................................................................##.....======........##............................
22  .................................................................................##...................##............................
23  .................................................................................##...............o.o.##............................
24  ##...............................................................................##...................##............................
25  ##...............................................................................##...........#######.##............................
26  ##...............................................................................##...................##............................
27  ##...............................................................................##...................##............................
28  ##...............................o.E.................................................k................##............................
29  ##..............................#####...................................................======........##............................
30  ##.......................................o.o.o.o......................................................##............................
31  ##....o.o.o...............o.o...............................o..o..o..o...o.o..........................##............................
32  ##...............................................................................#######################............................
33  ##.P..........j.j.j...........Z...........Z..Z.....C........Z..Z..Z..Z.#.j.j..B..#######################............................
34  ######################^^^#####^#########^^^^^^^^##########^^^^^^^^^^^^^#################################............................
35  ######################^^^###############^^^^^^^^##########^^^^^^^^^^^^^#################################............................
```

**Sections:** a sideways trail along the mountain (x 0–80, s33) → a **vertical** cliff shaft (x 83–101, s31 up to s10) → a sideways plank bridge and courtyard (rows 7–10).

**Step by step**

1. **Kids (x 14–18).** A herd of three ripples toward you. Stomp them or hop them.
2. **Fainter lesson (x 30).** A goat grazes on a bramble tuft (30, 34) in the trail. Hop the tuft.
   - The egg ledge (x 32–36, s28) starts a column clear of the goat. It's 5 rows up: 320 px from the floor, too much, but 264 from the goat's back, a full charged jump.
   - Faint the goat (land beside it, whip it, or stomp it), stand on its back and charge-jump.
   - It teaches "a goat is a step", with an egg as the reward, off the main path.
3. **Pen 1 (x 40–47).** It is 8 brambles wide, more than a level jump of 4, with two goats grazing 3 apart. **Stomp-hop**: stomp the first (x 42), it faints under you, then hop and stomp the second (x 45), and out. The main path needs it: without goats, nothing past the pen can be reached.
4. **Checkpoint (51, 33).**
5. **Pen 2 (x 58–70)** has four grazing goats, 3 apart: the same stomp-hop, four times.
   - The twist is **two kids on the far bank** (x 73–75) hopping toward you as you come off the last goat.
   - Land on them, or wait on a goat's back for the ripple to pass. You have 4 s, so don't dawdle.
6. **The ram's patch (x 72–80).** The first Billy Ram paws, then charges you.
   - There's a stone **post at the pen's edge (71, 33)** on his left and the 2-tile step into the shaft on his right. Whichever way he charges, he hits stone and is stunned: jump him, then stomp him.
7. **The shaft** is a charged-jump zig-zag. The claws amber is on the path (85, 28).
   - The ledges step up 4 rows at a time (256 px, inside a charged jump's 265): scaffold a (top row 29, 3 rows off the floor), right jut b (25), scaffold c (21), left jut d (17), e (13), and f (11, **checkpoint (99, 10)**), which is level with the wall top.
   - Each ledge starts the column after the last one ends, so every hop is straight up with one column of drift.
   - The juts stand **one column off the walls**, so claws can climb either wall past them, the easy way up for a kid who has trouble with charged jumps.
   - There are no goats in the shaft any more.
8. **The bridge.** Planks (x 107–113) **level with the wall top** (s10) cross a **bottomless chasm**. A ram waits at the far end (112, 10).
   - Between the wall top and the planks is a **3-column gap** (x 104–106). Arni's level jump covers 4.
   - The ram charges west along the planks and **straight off the end**. At 520 px/s he falls more than a tile before covering the 3 columns, so he hits the wall's face below its top and drops into the chasm. He can't land back near the checkpoint.
   - So: stand on the wall top, let him see you, and let him go. If you're on the planks when he comes, hop him (the planks are a long one-way ledge).
   - A hit can knock you off, which is why **checkpoint (99, 10)** is right before.
   - From the planks it's a charged jump (3 rows) up into the courtyard.
9. **The courtyard.** (No checkpoint here: the budget allows only one of the shaft and courtyard spots, and (99, 10) is the one right before the bridge pit.)
   - A Screamer (118, 7) teaches the brace: when it winds up, crouch, and the shove is small. Then stomp it.
   - The **guard** stands in front of the main door `M` (122–123, rows 5–7). Walk up and he stamps and bleats "No dinos!" (one line), and you bounce off.
10. **Cutie** is stuck on the top scaffold above the courtyard (115, 1). It's three easy scaffold hops (s5, s3, s1). Reach her and she hops onto your trail.
11. **Back to the guard** is just drops: walk off the scaffolds down to the courtyard. **The guard melts**: hearts, a happy bleat, and the camera holds still about 2 s. He steps aside, the door opens, and the nest is inside (127, 7).

**How Cutie can't be lost:**

- The route from her to the guard is **drops only, no puzzles**, about 8 tiles.
- She uses the buddy's follow: she trails Arni's path and can't be hurt.
- If she's ever more than about 8 tiles behind or off-screen, or Arni respawns, she pops in next to him with a heart puff. A checkpoint remembers that she's following.
- She sits *above* the courtyard, so the guard and Cutie are on one screen.

**Eggs:**

1. (35, 28), the fainter lesson: a 5-row goat step, with the goat at the ledge's edge.
2. (83, 7), on the left wall's top beside the shaft. Only claws reach it: it's 5 rows above e and 9 above d, so climb the left wall from d. Reachability agrees that without claws it can't be reached.
3. (128, 3), on the gatehouse roof. It's a **bonus for climbing up to Cutie**: from her top scaffold, drop right onto the roof (5 columns, 2 rows down). Easy once you're up there; the climb to Cutie is the work.

**Checkpoints:** 2, at (51, 33) and (99, 10) (right before the bridge). The old (91, 20) and (115, 7) are gone: they sit within 35 tiles of (99, 10) on both axes.

**Powers:** claws (amber `k` at the shaft's foot, on the path; they last the level).

### K2: The Ram Halls (`w3b-2`)

*The Keep's barracks: long halls of rams, a tower, a key past a Screamer's pen, and a lift you have to switch on.*

```
    0         1         2         3         4         5         6         7         8         9         0         1         2         3         4         
    012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789
 0  ......................................................##....................##########################################################################
 1  ......................................................##....................##########################################################################
 2  ......................................................##....................................................................................#.......##
 3  ......................................................##....................................................................................#.......##
 4  ......................................................##..................................................................q.................#.......##
 5  ......................................................##................................................................#####.....#.........#.......##
 6  ......................................................##..........................................................................#.==......#.......##
 7  ......................................................##......................................o...o...............................#.........L....N..##
 8  ......................................................##..........................................................................#.........L..####.##
 9  ......................................................##.....................C......j.j.j.j...........................Z.......B...#.......C.L..####.##
10  ......................................................##...E..............#####################...####################^############......#############
11  ......................................................##...###............#####################...#################################......#############
12  ......................................................##.............####.##......................................................#......###..........
13  ......................................................##.........o.o......##......................................................#......###..........
14  ......................................................##..................##......................................................#......###..........
15  ......................................................##.......Z..........##......................................................#...V..###..........
16  ......................................................##.......^====......##......................................................#......###..........
17  ......................................................##..................##......................................................#......###..........
18  ########################################################..................##......................................................#......###..........
19  ########################################################................Y.##......................................................#V.....###..........
20  ##....................................................##..............######......................................................#......###..........
21  ##....................................................##..................###########.............................................#......###..........
22  ##....................................................##...........==.....##........#..................................E..........G......###..........
23  ##....................................................##..................##........#..................................##.........G...V..###..........
24  ##.......p............................................##......#####.......##........#.....h..............................f........G......###..........
25  ##........................o.o.o.......................##..................##........L.............................................G......###..........
26  ##....................#...............................##..................##.o...o..L.................##..........................G......###..........
27  ##.P.........j.j.j.j..#...........B..C................##....C.............##...E....L.j.j.j.j......C..##....Z..Z..Z..Z.....Y..q.S.GV.....###..........
28  ########################################..##############...###############################################^^^^^^^^^^^^^###############################
29  ########################################..##############...###############################################^^^^^^^^^^^^^###############################
30  .......................................#..#####...######...#..........................................................................................
31  .......................................#...o.o......o......#..........................................................................................
32  .......................................#........Z.....B..V.#..........................................................................................
33  .......................................########^^^#########...........................................................................................
34  .......................................####################...........................................................................................
```

**Sections:** a sideways west hall (s27) → **down** into the Low Hall, a 2-row crawl under the floor (s32) → the **vertical** tower (x 56–73, s27 up to s9) → the sideways upper hall (s9) → a one-way chute **down** (x 95–97) → the sideways lower east hall (s27) → the **vertical** lift (x 131–136) → the landing, a locked door, and the nest (s7).

There are no bottomless pits in K2: every fall lands on a floor.

**Step by step**

1. **Ground pound** is in the amber at (9, 24). It's a helper, never needed: its thump faints goats within 4 tiles.
2. **Kids, then the first ram (34, 27).** The hall roof is high, so jump him. The knee-high wall at x 22 stuns him if he chases you back. **Checkpoint (37, 27).**
3. **The Low Hall.** The west hall ends at the tower's wall (x 54). The only way on is a **2-wide hole at x 40–41**, flagged by a goat-skull sign and a draught of straw. Drop 5 rows into a hall **2 rows tall** (x 40–58, s32), with no way back up.
   - **The layout:**
     - west stone (x 40–46);
     - a 3-wide **bramble strip** (x 47–49) with a goat grazing in it (48, 32), under a **one-row pocket** in the roof (x 47–49, row 30);
     - the ram's pen (x 50–56);
     - the rising slab (57, 32) that lifts you up the well into the tower.
   - The ram (54, 32, 2 HP) is penned: he turns at the brambles and at the slab's step. You land 9 tiles from his pen, out of his 8-tile sight.
   - In 2 rows Arni can't jump the 62 px ram (78 + 62 > 128). He can't cross the strip without being hurt or landing in the pen in front of a charge.
   - **Solution:**
     1. Walk to the strip's edge (x 46) and **whip the goat**. It's within reach (52 px).
     2. It goes stiff at 0.35 s and lies fainted until ~4.35 s. Hop onto its back: the pocket gives the headroom (134 of 192 px).
     3. The ram sees you, paws (0.7 s) and charges 6 tiles (~0.75 s). He arrives about 1.45 s in, **hits the fainted goat and is stunned** (rule (b)) for 1.8 s, until ~3.25 s.
     4. From the back, **whip him twice** (he's next to the back's edge, inside 52 px), and he's beaten. Or hop down past him: a stunned ram is harmless.
     5. Then walk on to the slab.
   - Every timing fits inside the goat's 4.35 s with about a second to spare.
   - If you're late, the ram's charge goes through the standing goat and costs a heart, and you try again (he walks back to his pen).
   - A fall into the well from the tower floor (x 56–58) drops you back into the Low Hall. That's harmless: the slab brings you up again.
4. **The tower.** (No checkpoint here: (60, 27) would be 23 columns from (37, 27).)
   - L1, then a small one-way **step** (67–68, s21), then L2, where a **Screamer** (72, 19) shoves you back down if you don't crouch as it winds up. Then stomp it. The step is there because L1 to L2 is 4 rows up and 3 columns across: a full charged jump with almost no margin, which was too hard. Now each hop is a normal jump.
   - Then L3 and L4 to the top.
   - **Egg 1**: a goat grazes on the tuft at L3's left end (63, 15). From its back (264 px), a 5-row step reaches the perch at (59–61, 10), which ends a column clear of the goat.
5. **The upper hall.** **Checkpoint (77, 9).** Kids again, then the **chute**, a 3-wide hole in the floor (x 95–97).
6. **The key shelf (x 120–124, s4).** It's 5 rows up from the floor; a goat grazes on a tuft at the shelf's edge (118, 9).
   - The ram (126, 9) charges whenever he sees you on the floor. There are two solutions:
     - **Faint the goat first.** His charge stops dead on it, so stomp him, then climb.
     - **Bait him west.** A charge skids out after 2.2 s (about 17 tiles), so this only works from close to the chute. Stand just east of the chute (x 98–100), and when he comes within 8 tiles and charges, hop. He goes **off into the chute** and lands in the lower hall, where he'll be stunned against the vault wall or grumpy. From further out he skids to a stop first.
   - **Key 1** only matters for the egg vault, so the 5-row goat step stays an egg-only step.
7. **A dead end.** The wall at x 130 blocks the upper hall, but you can see the lift landing and the locked nest door beyond. The landing's ledge `==` and the wall's open top let you come *back* this way later, but not go in. So you go back to the chute and **drop**.
   - **Cutie the guide** (`cutieGuide` on the level, cutieGuide.ts) sits in the dead end's corner (129, 9). Playtesting, the view past the wall read as a way on and Arni got stuck. Once Arni has key 1, if he spends 6 s in the dead end (x 119–129, rows 2–9, the key shelf included; leaving resets it), she bleats "this way!", leaves the corner, and hops west (122, 114, 106, 100), waiting at each stop until Arni is within 4 tiles. Before he has the key she leaves him be: she's a guide, and shouldn't hurry him off. But walking right up to her (within 1.5 tiles, on her floor) wakes her at once, key or no key. Key 1 is optional (one key opens the nest door), so a player who can't reach the shelf can still ask her. On the last ledge (100) she shouts **"COWABUNGAAAH!"**, growing and wiggling, then dives down the chute all the way to the lower hall's floor (96, 27), lands in a puff and is gone. If Arni drops down the chute ahead of her, she slips away quietly.
8. **The lower east hall.** (The old checkpoint (99, 27) is gone: it's 22 columns and 18 rows from (77, 9).)
   - The **egg vault** is at the hall's west end (x 76–83). It's closed on every side: the tower wall on the west, a roof at row 21, and its own **locked door `L` in its east wall** (x 84, rows 25–27).
   - **Egg 2 needs a key.**
   - There's a heart amber at (90, 24).
9. **The bramble pen** (x 106–118) has four grazing goats, 3 apart: stomp-hop them.
   - Beyond the pen a free **Screamer** (123, 27) screams every 3 s. Its rings reach the last goat, so on the far end **crouch on a goat's back** while it winds up, or get shoved into the brambles.
   - The block at x 102–103 is a resting spot at the near end.
   - **Egg 3** is on the post (119–120, s22) just past the last goat (117). It starts a column clear of the goat's back. From the back it's a 5-row step (264 px); from the stone floor it's 320, too much. Hop back down before the goats get up.
   - The fire roar amber (121, 24) lets the older kid faint the far goats from a distance.
10. **The lift.** **Key 2** is at (126, 27). Whip the **switch** (128, 27) and the gate (x 130) opens into the lift shaft. Six rising slabs ride the column beside the right wall (rest rows 27, 24, 21 … 12), each carrying you 3 rows to a ledge across the shaft's left side (rows 24 … 12, x 131–134), and the last one ends beside the landing. Slabs all move in step and a plain jump does not inherit their speed, so lift-to-lift hops miss at some phase (a 2-row hop clears -7 px at its worst); each lift therefore hands you to a ledge instead. `peelPlantShaft.test.ts` (the lift lint) and `keepK2.test.ts` pin it. **Checkpoint (138, 9).** The **locked door** (x 140) opens, and the nest is on the dais (145, 7).

**Why it can't soft-lock:**

- There are two keys and two doors, opened in any order. Key 2 is always picked up on the way to the lift, so you always reach the nest door with a key.
- Used key 2 on the vault? Then go back for key 1: the landing → the upper hall (one way) → the shelf → the chute → the lift.
- The Low Hall can't trap you: the ram is penned, and the slab is always there.
- A ram that falls down the chute charges until a wall stuns him.

**Eggs:**

1. (59, 10) in the tower: a goat step.
2. (79, 27) in the vault: needs a key.
3. (119, 22) on the pen post: timing.

**Checkpoints:** 3, at (37, 27) (past the first ram, not in front of him), (77, 9) and (138, 9).

**Powers:** ground pound `p` (9, 24), heart `h` (90, 24) and fire roar `f` (121, 24). All are timed helpers; none is needed.

### K3: The Screaming Tower (`w3b-3`)

*The King's own tower: a stomp stair, a stair a Screamer shoves you off, a glide between towers, and a belfry shaft whose only footholds are grazing goats.*

```
    0         1         2         3         4         5         6   
    0123456789012345678901234567890123456789012345678901234567890123
 0  ..........................................##..................##
 1  ..........................................##..................##
 2  ..........................................##..................##
 3  ..........................................##..................##
 4  ..........................................##....o.o.o.........##
 5  ..........................................##..................##
 6  ..........................................##..N.......#..Z....##
 7  ..........................................#############^^^....##
 8  ..........................................##..........#.......##
 9  ..........................................##..........#.......##
10  ..........................................##..........#...Z...##
11  ..........................................##..........#...^^^^##
12  ..........................................##..........#.......##
13  ..........................................##..........#.......##
14  ..........................................##..........#..Z....##
15  ..........................................##..........#^^^....##
16  ..........................................##..........#.......##
17  ..........................................##..........#.......##
18  ..........................................##..........#...Z...##
19  ..........................................##..........#...^^^^##
20  ..........................................##..........#.......##
21  ..........................................##..........#.......##
22  ..........................................##E.........#..Z....##
23  ..........................................####........#^^^....##
24  ..........................................##..........#.......##
25  ..........................................##..........#.......##
26  ########################....E.............##..........G...Z...##
27  ##.......................v..##............##q..Z......G...^^^^##
28  ##........................................#####^^.....G.......##
29  ##...............................o........##.......C..G.......##
30  ##................C...#.j.jB..C...................##############
31  ##E...........========##########.......................L......##
32  ###...................##########..........o...###......L......##
33  ##....................##...............................L......##
34  ##......=====.........##.....................C.j.j.j...L....S.##
35  ##....................##..................######################
36  ##Y.Z.................##..................######################
37  ####^#................##........................................
38  ##....................##........................................
39  ##....Z...............##........................................
40  ##....^^..............##........................................
41  ##........Z...........##........................................
42  ##.......^^...........##........................................
43  ##...........Z........##........................................
44  ##..........^^........##........................................
45  ##..............Z.....##........................................
46  ##.............^^...C.##........................................
47  ##................######........................................
48  ##..............Z.....##........................................
49  ##..............^^....##........................................
50  ##............Z.......##........................................
51  ##........o.o.^^......##........................................
52  ##..........Z.........##........................................
53  ##..........^^........##........................................
54  ##........Z...........##........................................
55  ##........^^..........##........................................
56  ##......Z.............##........................................
57  ##..P...^^............##........................................
58  ########################........................................
59  ########################........................................
```

**Sections:** the **vertical** tower A (x 2–21, s57 up to s30) → the sideways battlements and a **glide** (s30, x 22–41) → the **vertical** tower B (x 44–61, s34 up to s6).

**Step by step**

1. **Stair 1, the stomp stair (tower A, x 8–17).** Five fainters graze on bramble perches, each 2 across and 2 up.
   - Stomp the first; it faints under you. Hop up and stomp the next, five times, to safe ledge 1.
   - A fall lands you on the tower floor; nothing in tower A is deadly.
2. **Stair 2, the brace stair (x 6–16).** Four perches, 3 across and 2 up (stomp-hops of 127 px, a normal jump).
   - The lower three goats (16, 45), (13, 43) and (10, 41) stand on the **right** tile of their 2-wide perch, the side you come from. A hop that comes up a little short still lands on the goat, not on bare brambles. The top goat stays on the left tile (6, 39), inside the Screamer's reach.
   - A free **Screamer** stands on safe ledge 2 at the top (2, 36). Its rings reach 5 tiles, which is **only the top perch** (6, 39) and the egg goat beside it.
   - Rule (a) means its scream faints those goats every 3 s. So the top goat is usually already lying down: a ready-made platform you didn't start.
   - The same rings shove you there. On the top perch, **crouch on the back** as it winds up (0.65 s), then hop up onto ledge 2 (136 px) and stomp it.
   - The lower perches are plain stomp-hops.
3. **Egg 1.** A fainter grazes on a tuft on safe ledge 2 (4, 36). The one-column egg perch (2, s31) is a column clear of its back, 5 rows up (264 px from the back).
4. Next come the scaffold at s33 and the exit scaffold, with **checkpoint (16, 30)**.
5. **The battlements.**
   - **Wings** are in the amber at (25, 27).
   - The hanging beam (28–29, s26) holds **egg 2** (a charged jump).
   - Two kids are on the walk, and a **ram** (27, 30) charges whenever he sees you.
   - A **sill** in the doorway (22, 30) stuns him if he charges west, so he can't run you back into tower A.
   - Jump him going east, and when he turns and charges you at the edge, **hop**: he flies off into the gap.
   - No checkpoint right before the glide: the 35-tile rule leaves no room for one at (30, 30) next to any other (see the list below). (16, 30) is 14 columns back.
6. **The glide.** The gap is **8 columns** (x 32–41). Tower B's door is a **5-row** slot (rows 30–34). Landing in it means 11 columns and 4 rows down from the edge: impossible by jumping (the most is 8), easy with wings. The gap is bottomless.
7. **Tower B, the belfry.** There are kids on the floor.
   1. **The key.** Hop up the step (46–48, s31) to the entry ledge (50–53, s29), with **checkpoint (51, 29)**. From there it's a short hop to the key ledge (44–46, s27) and the **key** (44, 27).
   2. **The door.** The **switch room** is at the bottom right, behind a **locked door** (x 55, rows 31–34). Open it and whip the **switch** (60, 34).
   3. **The gate.** The switch opens the **gate** (x 54, rows 26–29) between the entry ledge and the **goat shaft** (x 55–61). You could see the goats inside bleating all along.
   4. **The shaft.** Its floor is the switch room's roof (s29), and its only footholds are **six goats grazing on bramble shelves**.
      - The shelves stick out of alternate walls: the right ones are 4 wide (x 58–61) and the left ones 3 wide (x 55–57). The goats are **1 column apart** (x 58 and x 57), so each 4-row jump needs only a small sideways steer. In a headless trace, steering 150–450 ms after takeoff landed it (with the goats 2 columns apart, only 0–250 ms did).
      - Each left shelf's corner reaches 12 px over the edge of the right goat's back below it, 166 px up (an accepted exception; Arni still has room to stand). Steering in the first instant of the jump can catch that corner, so rise first, then steer.
      - The **first shelf is 3 rows up** (row 27): floor onto a goat is 3·64 + 55 = 247 px, a charged jump.
      - The rest are **4 rows apart** (rows 23, 19, 15, 11, 7): goat to goat is 255 px, a charged jump.
   5. **Up.** Stomp a goat, stand on its back, charge-jump to the next one and stomp it, and so on. The last left shelf (row 7) puts you level with the shaft wall's top (row 6). Step over it onto the top floor and the **nest (46, 6)**.
   
   - The steps the kid can see: goats behind a gate, the key, the door, the switch, the gate opens, and the goats are the ladder.
   - Whip the switch again and the gate shuts (it never closes on Arni). Whip it once more to reopen it.
   - **Egg 3**: a goat grazes on a tuft at the key ledge's edge (47, 27). From its back, a 5-row step (264 px) reaches the egg ledge (44–45, s22), which ends a column clear of the goat.

**No claws in K3** (decided). Claws would let a kid climb the towers' walls past every goat puzzle.

**Eggs:**

1. (2, 31) in tower A: a goat step on ledge 2.
2. (28, 26) on the battlements beam.
3. (44, 22) in the belfry: the goat by the key ledge.

**Checkpoints:** 2, at (16, 30) (the exit scaffold, 14 columns before the glide) and (51, 29) (the foot of the goat shaft). The level is 64 × 60, so a checkpoint at (30, 30) would leave no spot 35 tiles from it on either axis: it could only be the level's one checkpoint, with the goat shaft unprotected. The old (20, 46), (30, 30) and (45, 34) are gone. Wings survive a fall, so a glide miss only costs the walk back.

**Powers:** wings `v`. They're needed for the glide; the amber is on the path, and it drifts to Arni like every power-up.

### K4: The Goat King's Throne (`w3b-4`)

*A last run past the Keep's goats, then the King on his mountain throne. No eggs here (decided). The spots that held them in the first draft hold coins.*

```
    0         1         2         3         4         5         6         7         8         9         
    0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789
 0  .................................................................................................###
 1  .................................................................................................###
 2  .................................................................................................###
 3  .................................................................................................###
 4  .................................................................................................###
 5  ............#######################........................o.o...................................###
 6  ............#######################........................===.......................======......###
 7  .................................................................................................###
 8  ......................oo.....................o...................................................###
 9  ......................==....................###............===...................................###
10  ........................................................h.............=====.......=====..........###
11  .......o.o.o......==......==.....................................................................###
12  .................................................................................................###
13  ...P..........j.j.j.j.j.j...........C.....Z..Z..Z....Y.........C..|........................K.....###
14  ########################################^^^^^^^^^^^#################################################
15  ########################################^^^^^^^^^^^#################################################
```

**The approach (x 0–65, s13):**

1. **The stampede corridor (x 12–34)** has a low roof (rows 5–6). Six kids ripple toward you. Hop onto the crates (`==` at x 18 and x 26) and over each wave. There are coins on the high crate (22–23, 8).
2. **Checkpoint (28, 13).**
3. **The last pen (x 40–50)** has three fainters to stomp-hop. A free Screamer just beyond it (53, 13) shoves you on the last goat, so brace. It's the K2 pen in miniature.
4. A heart amber (56, 10).
5. **Checkpoint (63, 13)**, then the gate `|` (66, 13).

## 5. The Goat King fight

**The arena** (x 67–96, floor s13, 30 wide; `findArena` passes):

- The gate `|` drops behind you at x 66.
- Two wooden scaffolds at s9: left (x 70–74) and right (x 82–86). They're 4 rows up, so a charged jump from the floor reaches them (256 px, inside 265).
- A high beam at s5 (x 85–90), over the throne dais, 4 rows above the scaffolds (a goat step from a fainter on the right scaffold). Walk off its right end and you drop onto the King's crown at the dais (x 91).
- The throne at the right wall (x 92–96). The King (`K`, x 91) starts **seated in front of it** (`bossOnThrone`) and stands up when the gate shuts.
- No pits: the King's arena is about the goats, not falling.

**The weak spot.** The King is about 3 tiles tall, and you hurt him **only by stomping his crown while he's dizzy or out of breath**.

- His head is just out of reach of a normal jump: about 3.2 tiles, against a 2.9-tile jump.
- Standing on a fainted goat (+56 px, about ⅞ of a tile) makes it an easy normal jump.
- A charged jump also works, for the older kid who's quick.

So **the fainters he summons are the intended way up to his head.**

**Boss rules** (part of the King, not the goats; numbers to tune in `bossConfig`, difficulty 8): his roar/scream startles every fainter in the arena, and his charge is stopped by a fainted goat the same way rule (b) stops a ram.

**Phases** (2 crown hits each, 6 in all):

1. **"The Charge."**
   - He paws (the same tell as a Billy Ram, but bigger) and charges the length of the arena. Charge-jump over him, or onto a scaffold.
   - He **crashes into the arena wall** and is dizzy, standing, for a short while (60% of a full dizzy, at least 1.5 s). His crown is still high.
   - At the start of the phase, and after each hit, he stamps and **2 fainters drop in** from the throne.
   - **The trick:** faint a goat in the middle of the floor, and his next charge **hits it and knocks him to his knees**: open for a full dizzy plus 1.5 s, with his crown low enough for a normal jump. The kid finds out that the K2 Low Hall lesson works on the boss.
   - **Taught, not hidden:** the fight's very first stamp drops one of its goats already fainted in the middle of the floor, so the first charge crashes into it ("Oof! A goat?!"). After his first wall crash he gives the trick away once: "Ha! No goat to stop me!"
2. **"The Scream."**
   - He goes back to the throne dais and **screams**: big rings across the arena, with a strong push that can knock you off a scaffold, but no damage. Crouching braces, as with any Screamer; each scream windup shows a "⬇ Brace!" prompt over Arni until he has braced once, and a braced hit puffs dust at his feet.
   - After each scream and his breath he **calls a kid herd** that hops in from the right in a wave of 4–6: windup, scream, breath, herd, windup.
   - His scream also **faints every goat in the arena**. He summons them **onto the scaffolds and the floor**, so each scream builds a 4-second stair up toward the high beam.
   - After **every** scream he's **out of breath**: at least 3.2 s, head down, panting (phase 3: after every second scream). Drop off the high beam's right end onto his crown, or step off a fainted goat by the dais.
3. **"The King's Rage."**
   - He mixes everything, faster: charge, scream and herd in a random order, with shorter tells.
   - The fainters arrive in a row across the floor. His charge knocks *standing* fainters aside but crashes into *fainted* ones.
   - So the rhythm is: wait for a scream (everyone faints), let him charge into the row, stomp.
   - Last hit: his crown flies off and he sits down with a bewildered bleat, and the goats wander off happily.
   - The rewards: **goat mode unlocked**, the goat-kid buddy, goat-horn hats in the shop, and the golden goat statue in the hub.
   - **Out of the Keep.** The victory card's main button is **Exit the Keep ▶**. It takes Arni straight to the hub, standing just left of the (now golden) goat statue. The statue shudders and bleats three times, deeper each time, the screen shakes, and it booms **"BAAAAAH."** then **"HIT ME IF YOU DARE."** Whipping it switches goat mode, so the reward explains itself (`goatStatue.ts` `GOAT_STATUE_TAUNT`, `Decorations.taunt()`).

**Fairness:**

- There's always at least one fainter in the arena, because he resummons when there are fewer than 2. So there's always a step to his head.
- Kid herds are 1 hit each, and never more than 6 at once.
- Rings push but never hurt.
- Losing all hearts restarts at the arena checkpoint (63, 13).

## 6. Goat Keep as world 3-B (what the hub needs)

The Keep is **its own secret world**, not a row on World 3's list.

**`WORLDS`:**

- Add `{ id: KEEP_WORLD, name: "Goat Keep", label: "3-B", theme: "keep", secret: true }`, where `KEEP_WORLD = 3.5`. The id is not a whole number, so a real world 4, 5, 6… can never collide with it; players see it as "World 3-B".
- Worlds 4–5 (Lagoon, Sky) aren't built yet, so the list and anything indexing it need to tolerate a gap.

**`LEVELS`:**

- Add `w3b-1` … `w3b-4` with **explicit ids**. `def()` derives ids from the play number, so it would call them `w4-*`.
- They have `world: KEEP_WORLD` and `theme: "keep"`, with `goal: "nest"` for 1–3 and `boss: "goatKing"` for 4.
- Four levels keeps the "≤ 5 levels per world" test green.
- `nextLevelId` should stop at `w3b-4`.
- w3-4's `secretExit` points at `w3b-1`. The normal next level after w3-4 is still w3-5.

**The hub:**

- A **sixth world door** that is hidden until `goatKeepFound`. It doesn't open on "previous world's boss beaten"; it simply appears, opened, once found.
- Put it near the goat statue, which appears at the same moment, perhaps behind a little rock arch. The door uses the Keep door art.
- Its level list is the normal `LevelSelectScene` filtered to world 3-B (4 entries, one row).
- After the Goat King: the golden goat statue, goat mode, and the goat-kid buddy (already in the plan). Leaving the Keep from the King's victory card puts Arni in front of the statue for its taunt (section 5).

**The save** already has `goatKeepFound`. Nothing else is stored: the door's visibility is a pure function of the save (`hub.ts`).

## 7. Decisions and checks

**Decided by the user (2026-12-07), on the first draft's questions:**

1. Cutie is the scout in Avalanche Pass.
2. The throne level has **no eggs**, so the Keep has **9**. The level tests need a boss-level egg exemption.
3. The goat rules are as built in #55, plus grazing (section 2).
4. Bottomless pits (K1's bridge, K3's glide) are OK, with a **checkpoint right before each one** where the 35-tile spacing allows: (99, 10) for K1's bridge. K3's glide has none (see K3).
5. The Keep is its **own secret world** with its own hub door.
6. K3 has **no claws**, and there is no brick-grip rule.

**Fixed after round 2 of the review (every goat step re-done by hand in pixels, section 4):**

- **K3 belfry:** the first shelf is 3 rows above the shaft floor (247 px, where it needed 311), then 4 rows apart.
- **K2 Low Hall:**
  - A one-row pocket over a 3-wide bramble strip lets Arni stand on the fainted goat and whip the stunned ram twice. The timings are in K2 step 3.
  - The ram is penned by the brambles and the slab's step.
  - The drop hole is 2 wide, signposted, and 9 tiles from his pen.
- **K1 bridge:** the planks are level with the wall top, with a 3-column gap, so the ram falls into the chasm.
- **K3 brace stair:** the Screamer is on ledge 2. Its rings reach only the top perch (and fainting those goats on its rhythm is now part of the stair). No perch overhangs a goat.
- **K1 shaft:** no goats. The ledges are 4 rows apart with one column of drift, and the juts stand a column off the walls so claws can climb past.
- **K2:**
  - Bait-into-the-chute works only within ~17 tiles (the skid). Falls in the tower's well land back in the Low Hall.
  - Egg 3's post moved past the last goat.
- **Nits:** egg ledges and perches start a column clear of goats (K1's lesson ledge, K3's ledge-2 perch); K4's goat step is 56 px.

**Fixed after round 1 of the review:**

- **K3 belfry.** The stall goats could never leave their 1-tile stalls. It's now a 7-wide shaft behind one gate, with grazing goats on bramble shelves.
- **Grazing everywhere.** Every pen, perch and tuft uses grazing goats, and K1's pen 2 no longer relies on wandering (its twist is the kids on the far bank).
- **K2's egg vault** moved into the lower hall. It's closed on every side, with its door in its own wall, so egg 2 really needs a key. The upper hall is open, and "bait the ram into the chute" works.
- **K3 battlements:** a sill at (22, 30) stops the ram at the doorway.
- **K1 bridge:** a 2-column gap at x 104–105, so a charging ram falls into the chasm, not into the shaft near the checkpoint.
- **Goat steps:**
  - Main-path goat steps are 4 rows. K1's shaft is now 4-row ledges, effectively a claws climb.
  - 5-row goat steps are for eggs only (and K2's optional vault key), with the goat at the ledge's edge. K2's egg-3 post moved beside its goat.
- **K2 Low Hall** is now a 2-row crawl you drop into, so it can't be skipped. The ram is penned, and the stunned ram is whipped.
- **Nits:**
  - K3's Screamer now sits mid-stair, so its rings reach the middle hops.
  - K1's egg 3 is described as the easy bonus it is.
  - K3's glide gap is 8 columns, with a 5-row door slot.
  - Cutie waits at x 173 and bleats as soon as Arni comes within about 8 tiles (not when the avalanche stops).

**Decided 2026-12-08, after playing it:**

- The secret was too easy to stumble into and didn't feel like a find, sitting one ledge over the nest. The cave moved to a summit at the top of a hidden climb past the nest (section 3), with a coin trail and Cutie leading the way, and the cave bleats from afar.
- After the Goat King, the player has to be told goat mode is theirs: leaving the Keep goes to the statue, which taunts "BAAAAAH. HIT ME IF YOU DARE." (section 5).
- Goats baa more. Each goat baas on its own every 2.6–6.5 s while Arni is within about 11 tiles, one goat at a time, each in its own voice (a deep ram, a high kid) with a word over its head. They also baa when a ram paws, and when a goat is hit or beaten (`goatBaas.ts`).

## 8. Reachability check (re-run with #55's model)

Each draft was run through **#55's own** `parseLevel` and `unreachableThings` / `abilitiesInReach` (final 9805b29, copied read-only into a scratch folder). Fainters are real `Z` goat steps there: a 5-row rise at the goat's cell.

The copy has one patch: **the grazing rule**. A fainter standing on brambles is a goat step at its own cell, as the Keep build will add.

The run also checked `enoughKeys`, `findArena`, the nest-position rule, the updraft limit and `chaseProblems` (w3-4), and counted eggs and checkpoints. Only three new letters were stood in for: `u` Cutie and `@` the secret exit as coins (they must be reachable), and `M` the door as empty.

| Draft | Parses, rows equal | Eggs | Checkpoints | Goal rule | Keys ≥ doors | All reachable | Without fainters | Without movement powers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w3-4 + trail (first version; the 2026-12-08 climb, 210×20, passes the same checks in the level tests) | ✅ 184×14 | 3 ✅ | 2 | nest (178, 11) ✅; `chaseProblems` = [] ✅ | ✅ | ✅ | ✅ | ✅ |
| K1 | ✅ 132×36 (tall) | 3 ✅ | 2 | nest (127, 7), row < 8 ✅ | ✅ | ✅ (claws found) | everything after pen 1 unreachable ✅ | only egg (83, 7), the claws egg ✅ |
| K2 | ✅ 150×35 (tall) | 3 ✅ | 3 | nest (145, 7) ✅ | ✅ (2 and 2) | ✅ | key 1 and egg 1 need goats ✅ | ✅ (no movement power used) |
| K3 | ✅ 64×60 (tall) | 3 ✅ | 2 | nest (46, 6) ✅ | ✅ (1 and 1) | ✅ (wings found) | everything above stair 1 unreachable ✅ | tower B unreachable without wings (the glide) ✅ |
| K4 | ✅ 100×16 | **0** (needs the boss exemption) | 2 | arena 67–96, width 29 ≥ 14 ✅ | ✅ | ✅ | the pen gates the arena ✅ | ✅ |

**What the model doesn't check** (it isn't in the model):

- **Walls.** The model ignores walls, so these were checked by hand as written above: locked doors, the gates (K2's lift, K3's shaft), the one-way chute, the Low Hall's one-way drop, and headroom.
- **Goat behaviour and timing.** Ram charges and falls, Screamer shoves and braces, and the 4 s windows are design assumptions. They need a playtest with #55's goats.
