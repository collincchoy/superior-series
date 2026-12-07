# Goat Keep: level design drafts (Arni 2, Milestone 5)

These are drafts for review **before anything is built**; nothing here is code yet. The ASCII uses the real legend (`src/lib/arni/level/legend.ts`) plus a few **proposed** letters, flagged below. The drafts follow:

- the decisions in `arni-2-plan.md` ("Goats 🐐");
- the user's notes from the World 3 playtest;
- the user's answers to the first draft's open questions (section 7);
- the goats as built in PR #55 (`src/lib/arni/goats.ts`, `enemyAi.ts`).

## 1. Overview

Goat Keep is a mountain fortress at the top of the Frozen Peaks. It is **its own secret world** (world 6), and the whole dungeon is one long climb to the Goat King's throne. Each level does a different job:

- **The Goat Trail** (K1) comes out of the secret cave in Avalanche Pass, crosses two bramble pens of fainting goats and climbs a cliff shaft. It ends at the Keep's main door, where Cutie and the guard live.
- **The Ram Halls** (K2) is the keys level. It has rams in long halls, a tower climb in the middle, a one-way chute into a lower hall, a key past a Screamer's pen, a switch and a lift.
- **The Screaming Tower** (K3) is the hardest level. It has a stomp stair, a stair a Screamer shoves you off, a glide between two towers, and a belfry puzzle that chains key, door, switch, gates and goats.
- **The Goat King's Throne** (K4) is a short approach and the arena.

**Difficulty** ramps through the goats rather than through precision:

- K1 teaches each goat alone.
- K2 puts two together: a ram against a stiff fainter, or a Screamer shoving you while you're on the goats.
- K3 makes you *use* goats as machinery. The goats have to be let out of their stalls before the stairs exist, and they're platforms on a timer.

Every level **weaves vertical and sideways**:

- K1 goes sideways, up, sideways.
- K2 goes sideways, up, sideways, down, sideways, up.
- K3 goes up, sideways, up.

Each Keep level is about 2–3× a World 3 level, so they carry 4–5 checkpoints (World 3 has 1–3). There is one **right before each bottomless pit**.

| Level (id) | Size (cols × rows) | Shape | Checkpoints | Eggs | Powers (amber) | Goats | Est. play (first clear) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K1 The Goat Trail (`w6-1`) | 132 × 36 | sideways → up → sideways | 4 | 3 | claws `k` | all four, one at a time; Cutie + guard | 4–5 min |
| K2 The Ram Halls (`w6-2`) | 150 × 30 | sideways → up → sideways → down → sideways → up | 5 | 3 | ground pound `p`, fire `f`, heart `h` | rams + fainters together; keys, switch, gate, lift | 6–8 min |
| K3 The Screaming Tower (`w6-3`) | 64 × 60 | up → sideways → up | 5 | 3 | wings `v` | stomp stair, brace stair, goat stalls | 6–8 min |
| K4 The Goat King's Throne (`w6-4`) | 100 × 16 | sideways + arena | 2 | **0** | heart `h` | kid stampede; the King | 2 min + fight |
| *for comparison: World 3* | 22×64 to 184×14 | | 1–3 | 3 | | | 1.5–3 min |

**9 eggs in all** (3 each in K1–K3; the throne level has none).

**Size check** against the old-iPad budget: the largest v1 level (Rex's Throne) has 611 non-empty cells. K1 has 558, K3 634 and K4 343. **K2 has 1067**, mostly thick hall floors and roofs. When building, thin those to one row or draw them as backdrop. K3's pillar can also be 4 wide instead of 5.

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

### What the puzzles use from #55, as built

- **Fainting goat `Z`.** It wanders slowly and turns at edges. It is harmless and can't be beaten (hits only startle it).
  - **Startled by:**
    - Arni landing within **2.5 tiles on its own floor**;
    - a **whip**;
    - a **stomp** (jumping on its head);
    - fire;
    - a ground pound;
    - ice breath.
  - **When startled** it goes stiff, then faints for **4 s**. It shakes near the end, then gets up.
  - **The platform:** its back is a step **¾ of a tile** high. A normal jump from it clears 3 rows; a charged jump clears 5, one more than from the floor.
  - In practice, **"stomp-hopping" is how you cross a pen.** You jump on each goat's head, it faints under you, and you hop to the next. That works without any new rule, so no pen can soft-lock.
- **Billy Ram `B`.**
  - He sees 8 tiles ahead and paws for 0.7 s, then charges.
  - He **charges right off ledges**: he falls and keeps charging until he hits a wall, which stuns him. A charge on flat ground ends in a skid after 2.2 s.
  - He can only be hurt while stunned. A charging ram knocks Arni back hard (2.2×).
  - **Baiting a ram into a pit is now a trick** the levels use.
- **Screamer `Y`.**
  - It wakes when Arni is within 6 tiles. It screams every 3 s after a 0.65 s wind-up (the warning).
  - Its rings reach **5 tiles**, push only, and never hurt.
  - **Crouching on the ground braces** you, so the shove is a quarter as strong. Free Screamers take one stomp.
- **Kid goat `j`.** Kids hop in a ripple, about one hop a second, and go down in one hit.

### Rules to add to the goats (for #55)

The drafts need **only one** new rule for the main path (b). A second (d) is used once, by a helper that's never required. The Goat King has his own boss rules (section 5).

| Rule | Used by | Needed? |
| --- | --- | --- |
| **(b) A charging ram that hits a fainted (stiff) goat is stunned, as if it were a wall.** | K2 Low Hall (main path); K2 key shelf (one solution); the Goat King's charge in K4 | **yes** |
| (d) A ground pound startles fainters within 4 tiles | K2's ground pound amber (a helper, never needed) | nice to have |
| (a) A scream ring startles fainters it reaches | not needed by K1–K3 any more; the King's own scream does it in K4, as a boss rule | no |
| (c) Walls block scream rings | not needed any more (the first draft's caged Screamers are gone) | no |

**For the level tests**, rather than the goats:

1. A **boss-level egg exemption** for K4: `levels.test.ts` wants exactly 3 eggs in every level, and the throne level has none.
2. **Reachability needs to treat a fainting goat as a step** at its spawn, ¾ tile high, the way ice breath treats a frozen minion. Every Keep fainter can be stomped, so no "is there a way to startle it" check is needed.
3. **K3's stall goats** count from their shelf, not their stall (see K3).

## 3. The secret trail entrance (Avalanche Pass, w3-4)

**When:** after the chase stops. The avalanche stops at column 172 (`chase.stopCol`) and the nest is at 178, so everything secret sits at **x ≥ 173**. Nothing in it is behind the start or needs running back, so `chaseProblems` stays happy (checked).

**What happens:**

1. **Teaser, during the chase** (optional; art and script only, no level change). As Arni passes the egg ledge `====` at x 158–161, Cutie peeks over the ridge above it, bleats, and darts off to the right. There's no detour, so the chase's fairness is untouched.
2. **The find, on the safe ground.** Cutie (`u`) waits at x 174, in front of the nest. When Arni comes within about 4 tiles she bleats and does a little hoof-wave ("this way!", a one-line bubble). Then she hops up two hidden scaffold ledges to a cave mouth in a new rock face right of the nest. She waits on each ledge until Arni is close, and never goes back left.
3. **The cave.** Touching the cave mouth `@` ends Avalanche Pass as **beaten** (the same as the nest; eggs and coins are kept). A "You found a secret trail!" card plays and `goatKeepFound` is set. Then **K1 The Goat Trail** (`w6-1`) starts at the other end of that cave. Back in the hub, the Keep's own door and the goat statue have appeared (section 6).

**The w3-4 change** affects columns 140–183 only; the rows are unchanged, and *w3-4.ts is not edited*:

```
      BEFORE                                         AFTER
      140       150       160       170       180      140       150       160       170       180
 0    ............................................     ............................................
 1    ............................................     ............................................
 2    ............................................     .......................................#####
 3    ............................................     .......................................#####
 4    ............................................     ...........................................#
 5    ............................................     .........................................@.#
 6    ............................................     .......................................#####
 7    ....................E.......................     ....................E..................#####
 8    ..................====......................     ..................====..............==.#####
 9    .............W..............................     .............W.........................#####
10    ............###..........o.o.o..............     ............###..........o.o.o...==....#####
11    ............###.......................N.....     ............###...................u...N#####
12    #####^^^####################################     #####^^^####################################
13    #####^^^####################################     #####^^^####################################
```

- The ledges are scaffold `=` at (173–174, 10) and (176–177, 8).
- The cave floor is at row 6, and the mouth opens left at rows 4–5.
- The nest is untouched; players who don't notice Cutie finish as before.
- Wanted in `LevelDef`: `secretExit: { to: "w6-1" }`, plus Cutie's scout script. Her waypoints are the two ledges and the cave.

**Why not a trail level of its own?** The detour is the "found it!" moment, and the Keep's first level *is* the trail: K1 starts with outdoor mountain path before the walls. That keeps the Keep at 3 levels plus the boss.

## 4. The levels

**Reading the maps:**

- Coordinates are `(x, y)`: column from 0, row from 0 at the top.
- "s27" means "standing in row 27".
- Rulers over each map give the column, and the leading number is the row. Strip the 4-character prefix to get the level rows.

**Jump numbers** are the ones reachability uses: a normal jump climbs 2 rows, a charged jump 4, and a level jump crosses 4 columns. Claws climb about 8 tiles before tiring. A fainted goat adds ¾ of a tile.

### K1: The Goat Trail (`w6-1`)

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
 7  ...................................................................................................................C..Y...M....N..##
 8  .................................................................................##.............................B.##################
 9  .................................................................................##.....................==========##################
10  .................................................................................##E.......o.o.....C..............##################
11  .................................................................................####............====.##..........##################
12  .................................................................................##...................##............................
13  .................................................................................##.......=====.......##............................
14  .................................................................................##...................##............................
15  .................................................................................##...................##............................
16  .................................................................................######...............##............................
17  .................................................................................##...................##............................
18  .................................................................................##...................##............................
19  .................................................................................##...................##............................
20  .................................................................................##......Z.C..........##............................
21  .................................................................................##......=====........##............................
22  .................................................................................##...............o.o.##............................
23  .................................................................................##...................##............................
24  ##...............................................................................##..............#######............................
25  ##...............................................................................##...................##............................
26  ##...............................................................................##...................##............................
27  ##...............................................................................##...................##............................
28  ##..............................o.E..................................................k.......Z........##............................
29  ##.............................#####........................o..o..o..o..................======........##............................
30  ##.......................................o.o.o.o......................................................##............................
31  ##....o.o.o...............o.o............................................o.o..........................##............................
32  ##...............................................................................#######################............................
33  ##.P..........j.j.j...........Z...........Z..Z.....C........Z..Z..Z..Z.#......B..#######################............................
34  ######################^^^###############^^^^^^^^##########^^^^^^^^^^^^^#################################............................
35  ######################^^^###############^^^^^^^^##########^^^^^^^^^^^^^#################################............................
```

**Sections:** a sideways trail along the mountain (x 0–80, s33) → a **vertical** cliff shaft (x 83–101, s31 up to s10, 21 rows) → a sideways plank bridge and courtyard (rows 7–10).

**Step by step**

1. **Kids (x 14–18).** A herd of three ripples toward you. Stomp them or hop them.
2. **Fainter lesson (x 30).** The egg ledge (x 31–35, s28) is 5 rows up, one more than a charged jump. Make the goat faint: land right beside it, whip it, or stomp it. Then stand on its back and charge-jump. This teaches "a goat is a step", with an egg as the reward, off the main path.
3. **Pen 1 (x 40–47).** It is 8 brambles wide, more than a level jump of 4. Stomp the first goat (x 42): it faints under you, so stomp-hop to the second (x 45) and out. If one has wandered right up to the edge, landing next to it does the job. The main path needs this: without goats the model can't get past.
4. **Checkpoint (51, 33).**
5. **Pen 2 (x 58–70)** has four goats that wander. It's the same stomp-hop, but they drift: a gap of more than 4 between two goats means waiting for them to bunch. This is the first timing test, and a slip only costs a heart in the brambles.
6. **The ram's patch (x 72–80).** The first Billy Ram paws, then charges you.
   - There's a stone **post at the pen's edge (71, 33)** on his left and the 2-tile step into the shaft on his right. Whichever way he charges, he hits stone and is stunned: jump him, then stomp him.
   - If he somehow gets past the post, he charges into pen 2 and on along the trail until a wall stops him. That's harmless to the goats.
7. **The shaft.** Claws are in the amber at (85, 28). The climb zig-zags:
   1. Scaffold a (s28). A fainter on a's right end is the step to the right jut b (s23, 5 rows up), or climb the right wall with claws.
   2. Scaffold c, with **checkpoint (91, 20)**. A fainter on c's left end steps up to jut d (s15).
   3. Then e (s12) and f (s10), with **checkpoint (99, 10)**: the checkpoint right before the bridge.
8. **The bridge** is planks over a **bottomless chasm**, with a ram at the far end (112, 8).
   - When he sees you he charges along the planks and **right off the end**. He drops past the wall top into the shaft and charges about down there until a wall stuns him.
   - So: stand near the bridge's left end, hop up as he comes (a charged jump clears him), and he sails off. It's the "bait a ram into a pit" trick, and its first appearance. A hit from him on the planks can knock you off, which is why the checkpoint is right there.
9. **The courtyard.** **Checkpoint (115, 7).**
   - A Screamer (118, 7) teaches the brace: when it winds up, crouch and the shove is small. Then stomp it.
   - The **guard** stands in front of the main door `M` (122–123, rows 5–7). Walk up and he stamps and bleats "No dinos!" (one line), and you bounce off.
10. **Cutie** is stuck on the top scaffold above the courtyard (115, 1). It's three easy scaffold hops up (s5, s3, s1). Reach her and she hops onto your trail.
11. **Back to the guard** is just drops: walk off the scaffolds down to the courtyard. **The guard melts**: hearts, a happy bleat, and the camera holds still about 2 s. He steps aside, the door opens, and the nest is inside (127, 7).

**How Cutie can't be lost:**

- The route from her to the guard is **drops only, no puzzles**, about 8 tiles.
- She uses the buddy's follow: she trails Arni's path and can't be hurt.
- If she's ever more than about 8 tiles behind or off-screen, or Arni respawns, she pops in next to him with a heart puff. A checkpoint remembers that she's following.
- She sits *above* the courtyard, so the guard and Cutie are on one screen: the kid sees the problem and the answer together.
- The courtyard Screamer is between them. If it's still screaming, it shoves Arni, not Cutie.

**Eggs:**

1. (34, 28), the fainter lesson.
2. (83, 10), a perch beside the shaft's left wall. Only claws reach it: climb the wall from jut d. The model agrees that without claws it's unreachable.
3. (128, 3), on the gatehouse roof. Hop right from Cutie's top scaffold (5 columns, dropping 2 rows).

**Checkpoints:** 4, at (51, 33), (91, 20), (99, 10) (before the bridge) and (115, 7).

**Powers:** claws (amber `k` at the shaft's foot; they last the level).

### K2: The Ram Halls (`w6-2`)

*The Keep's barracks: long halls of rams, a tower, a key past a Screamer's pen, and a lift you have to switch on.*

```
    0         1         2         3         4         5         6         7         8         9         0         1         2         3         4         
    012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789
 0  ......................................................##....................##########################################################################
 1  ......................................................##....................##########################################################################
 2  ......................................................##....................................................................................#.......##
 3  ......................................................##....................................................................................#.......##
 4  ......................................................##...............................................########........q....................#.......##
 5  ......................................................##......................................................#......#####........#.........#.......##
 6  ......................................................##......................................................#...................#.==......#.......##
 7  ......................................................##......................................o...o...........L...................#.........L....N..##
 8  ......................................................##..................................................o.o.L...................#.........L..####.##
 9  ......................................................##.....................C......j.j.j.j..............E....L.......Z.......B...#.......C.L..####.##
10  ......................................................##.E................#####################...#################################......#############
11  ......................................................##.###..............#####################...#################################......#############
12  ......................................................##.............####.##......................................................#......###..........
13  ......................................................##.........o.o......##......................................................#......###..........
14  ......................................................##..................##......................................................#......###..........
15  ......................................................##.......Z..........##......................................................#...V..###..........
16  ......................................................##.......=====......##......................................................#......###..........
17  ......................................................##..................##......................................................#......###..........
18  ########################################################..................##......................................................#......###..........
19  ########################################################................Y.##......................................................#V.....###..........
20  ##......................................################..............######......................................................#......###..........
21  ##......................................################..................##......................................................#......###..........
22  ##......................................################..................##....................................E.................G......###..........
23  ##......................................################..................##...................................##.................G...V..###..........
24  ##.......p..............................################......#####.......##..o.o.o.......h..............................f........G......###..........
25  ##........................o.o.o...........................................##......................................................G......###..........
26  ##....................#.......................o.o.........................##..........................##..........................G......###..........
27  ##.P.........j.j.j.j..#...........B...C.....Z......B.....V.C..............##....j.j.j.j............C..##....Z..Z..Z..Z.....Y..q.S.GV.....###..........
28  ##########################################################################################################^^^^^^^^^^^^^###############################
29  ##########################################################################################################^^^^^^^^^^^^^###############################
```

**Sections:** a sideways west hall (s27) → the **vertical** tower (x 56–73, s27 up to s9) → the sideways upper hall (s9) → a one-way chute **down** (x 95–97) → the sideways lower east hall (s27) → the **vertical** lift (x 131–136) → the landing, a locked door, and the nest (s7).

There are no bottomless pits in K2: every fall lands on a floor.

**Step by step**

1. **Ground pound** is in the amber at (9, 24). It's a helper, never needed: with rule (d), its thump startles fainters within 4 tiles.
2. **Kids, then the first ram (34, 27).** The hall roof is high, so jump him. The knee-high wall at x 22 is there to stun him if he chases you back. **Checkpoint (38, 27).**
3. **The Low Hall (x 40–53)** is only 3 rows tall, too low to jump the ram at (51, 27).
   - The fainter at (44, 27) is the answer. Whip it and it faints. The ram charges, **hits the fainted goat and is stunned** (rule (b)), and you stomp him from the goat's back.
   - If you're slow, the goat gets up and the ram just paws again. You can retry; nobody dies.
   - This is the first "two goats together" puzzle.
4. **The tower.** **Checkpoint (59, 27).**
   - A rising slab (57, 27) takes you to L1, then L2.
   - On L2 a **Screamer** (72, 19) shoves you back down to the tower floor if you don't crouch as it winds up. That's annoying, not deadly: brace, then stomp it.
   - Then L3 and L4 to the top.
   - **Egg 1**: the fainter at the left end of L3 (63, 15) is the step to the perch at (57–59, 10), 5 rows up.
5. **The upper hall.** **Checkpoint (77, 9).**
   - Kids again.
   - You pass the **chute**, a 3-wide hole (x 95–97).
   - You pass the **egg vault**: a locked door `L` at x 110, with the egg at (105, 9).
6. **The key shelf (x 117–121, s4) and its ram.** The shelf is 5 rows up, and the fainter at (118, 9) is the step. The ram at (126, 9) charges whenever you're on the floor in his sight. There are two solutions:
   - **Make the goat faint first.** The ram's charge stops dead on it (rule (b)), so stomp him, then climb.
   - **Bait him west.** He charges right past you and **off into the chute**. You'll meet him stunned against the tower wall in the lower hall later.
   
   Either way you get **Key 1**. Spend it on the vault now (**egg 2**), or keep it.
7. **A dead end.** The wall at x 130 blocks the upper hall, but you can see the lift landing and the locked nest door beyond it. The landing's ledge `==` and the wall's open top let you come *back* this way later, but not go in. So you go back to the chute and **drop**.
8. **The lower east hall.** **Checkpoint (99, 27).** There's a heart amber at (90, 24).
   - The **bramble pen** (x 106–118) holds four fainters, 3 apart: stomp-hop them.
   - Beyond the pen a free **Screamer** (123, 27) screams every 3 s. Its rings reach the last goats, so on the far end of the pen, **crouch on a goat's back** while it winds up, or get shoved into the brambles.
   - The block at x 102–103 is a resting spot at the near end.
   - **Egg 3** is on the post (111–112, s22) over the middle goat. It's a charged jump from a fainted goat (5 rows), then hop back down before the goats get up.
   - The fire roar amber (121, 24) lets the older kid faint the far goats from a distance.
9. **The lift.** **Key 2** is at (126, 27). Whip the **switch** (128, 27) and the gate (x 130) opens into the lift shaft. Four rising slabs, alternating sides, take you up to the landing. **Checkpoint (138, 9).** The **locked door** (x 140) opens, and the nest is on the dais (145, 7).

**Why it can't soft-lock:**

- There are two keys and two doors, opened in any order. Key 2 is always picked up on the way to the lift, so even if key 1 went into the vault, you reach the nest door with a key.
- The chute is one-way down, but the landing's `==` and the wall top give a one-way path back into the upper hall. A missed vault egg is still reachable in the same run.
- A ram that falls down the chute ends up stunned against a wall, and can be stomped.

**Eggs:**

1. (57, 10) in the tower: the fainter step.
2. (105, 9) in the vault: needs a key.
3. (112, 22) over the pen: timing.

**Checkpoints:** 5, at (38, 27), (59, 27), (77, 9), (99, 27) and (138, 9).

**Powers:** ground pound `p` (9, 24), heart `h` (90, 24) and fire roar `f` (121, 24). All are timed helpers; none is needed.

### K3: The Screaming Tower (`w6-3`)

*The King's own tower: a stomp stair, a stair a Screamer shoves you off, a glide between towers, and a belfry where the goats are locked in their stalls until you let them out.*

```
    0         1         2         3         4         5         6   
    0123456789012345678901234567890123456789012345678901234567890123
 0  ..........................................##.................###
 1  ..........................................##................E###
 2  ..........................................##...............#####
 3  ..........................................##.................###
 4  ..........................................##....o.o.o........###
 5  ..........................................##.................###
 6  ..........................................##..N..............GZ#
 7  ..........................................################.^^###
 8  ..........................................##.........#####...###
 9  ..........................................##.........###ZG...###
10  ..........................................##.........#####^^.###
11  ..........................................##.........#####...###
12  ..........................................##.........#####...GZ#
13  ..........................................##.........#####.^^###
14  ..........................................##.........#####...###
15  ..........................................##.........###ZG...###
16  ..........................................##.........#####^^.###
17  ..........................................##.........#####...###
18  ..........................................##.........#####...GZ#
19  ..........................................##.........#####.^^###
20  ..........................................##.........#####...###
21  ..........................................##.........###ZG...###
22  ..........................................##.........#####^^.###
23  ..........................................##.................###
24  ..........................................#########.......C.q###
25  ..........................................##......L.......######
26  ########################....E.............##......L..........###
27  ##.......................v..##............##.S....L..........###
28  ##........................................###############....###
29  ##.................................o......##.................###
30  ##................C.....j.jB...C..........##.................###
31  ##E...........========############........##..............######
32  ####..................############...........................###
33  ##....................##..................o..................###
34  ##......=====.........##.....................C..j.j.j.j......###
35  ##....................##..................######################
36  ##Y.Z.................##..................######################
37  ######................##........................................
38  ##....................##........................................
39  ##....Z...............##........................................
40  ##....^^..............##........................................
41  ##.......Z............##........................................
42  ##.......^^...........##........................................
43  ##..........Z.........##........................................
44  ##..........^^........##........................................
45  ##.............Z......##........................................
46  ##.............^^...C.##........................................
47  ##................######........................................
48  ##..............Z.....##........................................
49  ##..............^^....##........................................
50  ##.......o.o..Z.......##........................................
51  ##............^^......##........................................
52  ##..........Z.........##........................................
53  ##..........^^........##........................................
54  ##........Z...........##........................................
55  ##........^^..........##........................................
56  ##......Z.............##........................................
57  ##..P...^^............##........................................
58  ########################........................................
59  ########################........................................
```

**Sections:** the **vertical** tower A (x 2–21, s57 up to s30) → the sideways battlements and a **glide** (s30, x 22–43) → the **vertical** tower B (x 44–60, s34 up to s6).

**Step by step**

1. **Stair 1, the stomp stair (tower A, x 8–17).** Five fainters graze on bramble perches, each 2 across and 2 up. Jump on the first one's head; it faints under you. Then hop up and stomp the next, five times, to safe ledge 1 and **checkpoint (20, 46)**. A fall lands you on the tower floor, and nothing in tower A is deadly.
2. **Stair 2, the brace stair (x 6–15).**
   - Four perches 3 across and 2 up, with a free **Screamer** on safe ledge 2 at the top (2, 36).
   - Its rings reach the last two perches, so the rhythm is: hop, hop. Then, when it winds up (0.65 s), **crouch on the goat's back** and the shove shrinks to a nudge. Hop, hop, stomp it.
   - It's the level's signature move and needs no new rule.
3. **Egg 1.** A fainter grazes on safe ledge 2 itself (4, 36). It's the step up to the perch at (2, 31), 5 rows up.
4. Next comes the scaffold at s33 and the exit scaffold, with **checkpoint (18, 30)**.
5. **The battlements.**
   - **Wings** are in the amber at (25, 27).
   - The hanging beam (28–29, s26) holds **egg 2** (a charged jump).
   - Two kids are on the walk. A **ram** (27, 30) charges whenever he sees you: jump him and he runs on into the tower A doorway until a wall stops him.
   - The trick: once you're past him, **let him turn and charge you at the edge**. Hop, and he flies off into the gap.
   - **Checkpoint (31, 30)**, right before the glide.
6. **The glide.** From the battlement edge to tower B's door is 11 columns and 4 rows down. That's impossible by jumping (the most is 8) and easy with wings. The gap is bottomless.
7. **Tower B, the belfry.** **Checkpoint (45, 34).** There are kids on the floor.
   - The goat shaft (x 58–60) runs up between the pillar and the thick right wall.
   - **Every foothold in it is a goat.** Each shelf is a bramble patch with a **stall** cut into the stone behind it, closed by a gate `G`. The goats are drawn in their stalls at x 56 and x 62.
   - While the gates are shut the goats are penned, so the shaft is bare brambles and stone, and there is no way up.
   
   The chain:
   1. Climb the right side (R1 s30, then R2 s27) to the **key** (60, 24) at the shaft's foot. **Checkpoint (58, 24).**
   2. Back on R2, the **locked door** (x 50) opens into the switch room. Whip the **switch** (45, 27).
   3. The switch opens **every gate**: six goats wander out of their stalls onto their shelves (they turn at the shelf's edge, so they stay put).
   4. **Climb the shaft by stomp-hopping** the goats, alternating sides, 3 rows apart. Each one is a charged jump past the goat and a stomp on the way down, and it's the next one's turn while this one is still fainted. Five goats bring you to the top floor and the **nest (46, 6)**.
   5. **Egg 3**: the sixth goat (off the top, right side, row 6) is the step to the egg ledge (60, 1), 5 rows up.
   
   The kid can see the chain: goats bleating behind bars with no way up, the key opens the door, the switch opens the bars, and the goats are the ladder.
   
   If you whip the switch again, the gates shut. A gate never closes on a goat that's out, so it waits until the goat wanders back in. Whip it once more to reopen.

**No claws in K3** (decided). Claws would let a kid climb the towers' walls past every goat puzzle.

**Eggs:**

1. (2, 31) in tower A: a fainter on a ledge.
2. (28, 26) on the battlements beam.
3. (60, 1) via the belfry's extra goat.

**Checkpoints:** 5, at (20, 46), (18, 30), (31, 30) (before the glide), (45, 34) and (58, 24).

**Powers:** wings `v`. They're needed for the glide; the amber is on the path, and it drifts to Arni like every power-up.

### K4: The Goat King's Throne (`w6-4`)

*A last run past the Keep's goats, then the King on his mountain throne. No eggs here (decided). The spots that held them in the first draft hold coins.*

```
    0         1         2         3         4         5         6         7         8         9         
    0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789
 0  .................................................................................................###
 1  .................................................................................................###
 2  .................................................................................................###
 3  .................................................................................................###
 4  .................................................................................................###
 5  ............#######################........................o.o..............======...............###
 6  ............#######################........................===...................................###
 7  .................................................................................................###
 8  ......................oo.....................o...................................................###
 9  ......................==....................###............===........=====.......=====..........###
10  ........................................................h........................................###
11  .......o.o.o......==......==.....................................................................###
12  .................................................................................................###
13  ...P..........j.j.j.j.j.j...........C.....Z..Z..Z....Y.........C..|........................K.....###
14  ########################################^^^^^^^^^^^#################################################
15  ########################################^^^^^^^^^^^#################################################
```

**The approach (x 0–65, s13):**

1. **The stampede corridor (x 12–34)** has a low roof (rows 5–6). Six kids ripple toward you. Hop onto the crates (`==` at x 18 and x 26) and over each wave. There are coins on the high crate (22–23, 8).
2. **Checkpoint (36, 13).**
3. **The last pen (x 40–50)** has three fainters to stomp-hop. A free Screamer just beyond it (53, 13) shoves you on the last goat, so brace. It's the K2 pen in miniature.
4. A heart amber (56, 10).
5. **Checkpoint (63, 13)**, then the gate `|` (66, 13).

## 5. The Goat King fight

**The arena** (x 67–96, floor s13, 30 wide; `findArena` passes):

- The gate `|` drops behind you at x 66.
- Two wooden scaffolds at s8: left (x 70–74) and right (x 82–86).
- A high beam at s4 (x 76–81), above where the King's head will be.
- The throne at the right wall (x 92–96). The King starts **seated on it** (`bossOnThrone`) and stands up when the gate shuts.
- No pits: the King's arena is about the goats, not falling.

**The weak spot.** The King is about 3 tiles tall, and you hurt him **only by stomping his crown while he's dizzy or out of breath**.

- His head is just out of reach of a normal jump: about 3.2 tiles, against a 2.9-tile jump.
- Standing on a fainted goat (+¾ of a tile) makes it an easy normal jump.
- A charged jump also works, for the older kid who's quick.

So **the fainters he summons are the intended way up to his head.**

**Boss rules** (part of the King, not the goats; numbers to tune in `bossConfig`, difficulty 8): his roar/scream startles every fainter in the arena, and his charge is stopped by a fainted goat the same way rule (b) stops a ram.

**Phases** (2 crown hits each, 6 in all):

1. **"The Charge."**
   - He paws (the same tell as a Billy Ram, but bigger) and charges the length of the arena. Jump over him, or get onto a scaffold.
   - He **crashes into the arena wall** and is dizzy for about 2.4 s.
   - At the start of the phase, and after each hit, he stamps and **2 fainters drop in** from the throne.
   - **The trick:** faint a goat in the middle of the floor, and his next charge **hits it and stops early**. He's dizzy right there, next to a perfect step. The kid finds out that the K2 Low Hall lesson works on the boss.
2. **"The Scream."**
   - He goes back to the throne dais and **screams**: big rings across the arena, with a strong push that can knock you off a scaffold, but no damage. Crouching braces, as with any Screamer.
   - Between screams he **calls a kid herd** that hops in from the right in a wave of 4–6.
   - His scream also **faints every goat in the arena**. He summons them **onto the scaffolds and the floor**, so each scream builds a 4-second stair up to the high beam.
   - After every second scream he's **out of breath**: about 2 s, head down, panting. Drop from the high beam onto his crown, or step off a fainted goat.
3. **"The King's Rage."**
   - He mixes everything, faster: charge, scream and herd in a random order, with shorter tells.
   - The fainters arrive in a row across the floor. His charge knocks *standing* fainters aside but crashes into *fainted* ones.
   - So the rhythm is: wait for a scream (everyone faints), let him charge into the row, stomp.
   - Last hit: his crown flies off and he sits down with a bewildered bleat, and the goats wander off happily.
   - The rewards: **goat mode unlocked**, the goat-kid buddy, goat-horn hats in the shop, and the golden goat statue in the hub.

**Fairness:**

- There's always at least one fainter in the arena, because he resummons when there are fewer than 2. So there's always a step to his head.
- Kid herds are 1 hit each, and never more than 6 at once.
- Rings push but never hurt.
- Losing all hearts restarts at the arena checkpoint (63, 13).

## 6. Goat Keep as world 6 (what the hub needs)

The Keep is **its own secret world**, not a row on World 3's list.

**`WORLDS`:**

- Add `{ id: 6, name: "Goat Keep", theme: "keep" }`, marked secret.
- Worlds 4–5 (Lagoon, Sky) aren't built yet, so the list and anything indexing it need to tolerate a gap. Alternatively, give the Keep a non-numeric key.

**`LEVELS`:**

- Add `w6-1` … `w6-4` with **explicit ids**. `def()` derives ids from the play number, so it would call them `w4-*`.
- They have `theme: "keep"`, with `goal: "nest"` for 1–3 and `boss: "goatKing"` for 4.
- Four levels keeps the "≤ 5 levels per world" test green.
- `nextLevelId` should stop at `w6-4`.
- w3-4's `secretExit` points at `w6-1`. The normal next level after w3-4 is still w3-5.

**The hub:**

- A **sixth world door** that is hidden until `goatKeepFound`. It doesn't open on "previous world's boss beaten"; it simply appears, opened, once found.
- Put it near the goat statue, which appears at the same moment, perhaps behind a little rock arch. The door uses the Keep door art.
- Its level list is the normal `LevelSelectScene` filtered to world 6 (4 entries, one row).
- After the Goat King: the golden goat statue, goat mode, and the goat-kid buddy (already in the plan).

**The save** already has `goatKeepFound`. Nothing else is stored: the door's visibility is a pure function of the save (`hub.ts`).

## 7. Decisions and checks

**Decided by the user (2026-12-07), on the first draft's questions:**

1. Cutie is the scout in Avalanche Pass.
2. The throne level has **no eggs**, so the Keep has **9**. The level tests need a boss-level egg exemption.
3. The goat rules are as built in #55, plus the "rules to add" table in section 2.
4. Bottomless pits (K1's bridge, K3's glide) are OK, with a **checkpoint right before each one**: (99, 10) and (31, 30).
5. The Keep is its **own secret world** with its own hub door.
6. K3 has **no claws**, and there is no brick-grip rule.

**Changes after #55:**

- **Rams charge off ledges.** K1's bridge and K3's battlements now use "bait the ram into the pit". K1's ram patch got a stone post at the pen's edge, so he still stuns.
- **The fainter landing radius is 2.5 tiles on its own floor.** The first draft's "landing on one goat startles the next" chains don't happen under this rule. Pens are now **stomp-hopped**: a stomp startles the goat, and it faints under you.
- **The fainted step is ¾ tile.** All the "5 rows via a goat" spots are charged jumps, which #55 tuned for exactly this.
- **Screamer rings reach 5 tiles, and crouching braces.**
  - The first draft's caged rhythm Screamers are gone, so rules (a) and (c) aren't needed.
  - K3's tower A stair 2 became a **brace stair**.
  - K3's belfry now locks its **goats** behind the switch's gates, instead of locking up the Screamer.

## 8. Reachability check (re-run on these drafts)

A throwaway script ran each draft through the real `parseLevel` and `unreachableThings` / `abilitiesInReach`, using the repo's vitest. It also checked `enoughKeys`, `findArena`, the nest-position rule, the updraft limit and `chaseProblems` (for w3-4), and counted eggs and checkpoints. The new letters were **mapped to stand-ins**:

- `Z` fainter becomes `=`, a one-way ledge in its own cell. That's a goat as a step one tile up; the real step is ¾, which the charged jumps clear.
- `B`, `Y` and `j` become a bunchling `g`, so they must be reachable.
- `u` Cutie and `@` the secret exit become a coin `o`, so they must be reachable.
- `M` the door becomes empty (the model ignores walls anyway).

K3 was checked twice: once with the goats in their stalls, as drawn, and once with them out on their shelves, which is what the switch does.

| Draft | Parses, rows equal | Eggs | Checkpoints | Goal rule | Keys ≥ doors | All reachable (goats as steps) | Without fainters | Without movement powers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w3-4 + trail | ✅ 184×14 | 3 ✅ | 2 | nest (178, 11) ✅; `chaseProblems` = [] ✅ | ✅ | ✅ | ✅ | ✅ |
| K1 | ✅ 132×36 (tall) | 3 ✅ | 4 | nest (127, 7), row < 8 ✅ | ✅ | ✅ (claws found) | everything after pen 1 unreachable: the pen gates the level ✅ | only egg (83, 10), the claws egg ✅ |
| K2 | ✅ 150×30 (tall) | 3 ✅ | 5 | nest (145, 7) ✅ | ✅ (2 and 2) | ✅ | key 1 and egg 1 need fainters ✅ | ✅ (no movement power used) |
| K3, goats out | ✅ 64×60 (tall) | 3 ✅ | 5 | nest (46, 6) ✅ | ✅ (1 and 1) | ✅ (wings found) | everything above stair 1 unreachable ✅ | tower B unreachable without wings (the glide) ✅ |
| K3, goats penned | ✅ | 3 | 5 | | ✅ | **the shaft top, nest and egg 3 are unreachable**: the gates really gate the climb ✅ | | |
| K4 | ✅ 100×16 | **0** (needs the boss exemption) | 2 | arena 67–96, width 29 ≥ 14 ✅ | ✅ | ✅ | the pen gates the arena ✅ | ✅ |

**What the model doesn't check** (it isn't in the model):

- **Walls.** The model ignores walls, so these were checked by hand as written above: locked doors, the K2 lift gate, the one-way chute, and K3's stall gates (apart from the penned run).
- **Goat behaviour.** These are design assumptions: ram charges and falls, Screamer shoves and braces, fainter wandering, and the 4 s window. They need a playtest with #55's goats.
