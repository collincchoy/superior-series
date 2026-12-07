# Goat Keep: level design drafts (Arni 2, Milestone 5)

Drafts for review **before anything is built**. Nothing here is code yet: the ASCII uses the real legend (`src/lib/arni/level/legend.ts`) plus a few **proposed** letters, flagged below. Written 2026-12-07 against the decisions in `arni-2-plan.md` ("Goats 🐐") and the user's notes from the World 3 playtest.

## 1. Overview

Goat Keep is a mountain fortress at the top of the Frozen Peaks, and the whole dungeon is one long climb to the Goat King's throne. **The Goat Trail** (K1) comes out of the secret cave in Avalanche Pass, crosses two bramble pens of fainting goats, climbs a cliff shaft and ends at the Keep's main door, where Cutie and the guard live. **The Ram Halls** (K2) is the keys level: rams in long halls, a tower climb in the middle, a one-way chute into a lower hall, a key behind a Screamer's pen, a switch and a lift. **The Screaming Tower** (K3) is the hardest: goat stairs that only work in rhythm with a caged Screamer, a glide between two towers, then a belfry puzzle that chains key, door, switch, gate and scream. **The Goat King's Throne** (K4) is a short approach and the arena. Difficulty ramps through the goats rather than through precision. K1 teaches each goat alone and lets you startle fainters yourself. K2 combines two at once, such as a ram with a fainter, or a Screamer whose scream both helps and pushes. K3 makes you **use** goats as machinery: a scream you must let out, platforms on a timer. Every level **weaves vertical and sideways**: K1 goes sideways, up, sideways; K2 goes sideways, up, sideways, down, sideways, up; K3 goes up, sideways, up. Each Keep level is about 2–3× a World 3 level, so they carry 4–5 checkpoints (World 3 has 1–3).

| Level | Size (cols × rows) | Shape | Checkpoints | Eggs | Powers (amber) | New goats | Est. play (first clear) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K1 The Goat Trail | 132 × 36 | sideways → up → sideways | 4 | 3 | claws `k` | all four, one at a time; Cutie + guard | 4–5 min |
| K2 The Ram Halls | 150 × 30 | sideways → up → sideways → down → sideways → up | 5 | 3 | ground pound `p`, fire `f`, heart `h` | rams + fainters together; keys, switch, gate, lift | 6–8 min |
| K3 The Screaming Tower | 64 × 60 | up → sideways → up | 4 | 3 | wings `v` | rhythm stairs; caged Screamers; belfry puzzle | 6–8 min |
| K4 The Goat King's Throne | 100 × 16 | sideways + arena | 2 | 3 | heart `h` | kid stampede; the King | 2 min + fight |
| *for comparison: World 3* | 22×64 to 184×14 | | 1–3 | 3 | | | 1.5–3 min |

Size check against the old-iPad budget: the largest v1 level (Rex's Throne) has 611 non-empty cells. K1 has 557, K3 559 and K4 341. **K2 has 1067**, mostly the thick hall floors and roofs. When building it, thin those to one row or draw them as backdrop (see open questions).

## 2. New letters and goat rules (proposals)

| Letter | Thing | Status |
| --- | --- | --- |
| `B` | Billy Ram | tentative (orchestrator) |
| `Y` | Screamer | tentative |
| `Z` | Fainting goat | tentative |
| `j` | Kid goat | tentative |
| `u` | **Cutie** (in Avalanche Pass: the scout who shows the trail) | proposed |
| `M` | **Main door + guard**: marks the door's bottom-left tile. The door is 2×3 and solid, and the guard (2 tiles wide) always stands just left of it | proposed |
| `@` | **Secret exit**: a cave mouth that ends the level another way (marks Goat Keep found) | proposed |
| `K` | the Goat King (reuses the boss letter, `boss: "goatKing"`, `bossOnThrone: true`) | proposed |
| `#` `=` `^` | with `theme: "keep"`: brick, wooden scaffold (one-way), and **brambles** (keep art for `^`, which goats graze on) | proposed (brambles need one new tile sprite) |

Goat behaviour that the puzzles below rely on (please confirm; open question 3):

- **Fainting goat `Z`.** Harmless to touch, can't be beaten, and doesn't count for the "beat every baddie" trophy. It stands and grazes, turning now and then, and the ones in K1's second pen wander slowly. It is **startled** by any of these:
  - Arni landing within 3 tiles of it.
  - A whip.
  - A fire roar shot.
  - A ground-pound thump within 4 tiles.
  - **Any Screamer's scream ring that reaches it.**
  - The Goat King's roar.
  
  Startled, it goes stiff for **4 s** and is a solid block about 1.5 tiles wide and 1 tile tall. It shakes from 3 s as a warning, then stands up and pops a rider up a little (no damage).
- **Goats don't mind brambles.** A fainter grazing on a bramble patch (`^`) is the core building block: you can't stand on brambles, so the goat is the only platform there.
- **A stiff fainter is a wall to a Billy Ram**: a ram that runs into one is stunned, the same as hitting a wall.
- **Billy Ram `B`.** It paws (a ~0.8 s warning), then charges along the floor. It **skids to a stop at ledges** instead of running off them, so a bridge ram doesn't kill himself. A wall or stiff fainter stuns it; stomp it then.
- **Screamer `Y`.** It puffs up (a ~1 s warning), then its rings expand about 10 tiles. The push is strong close up (2–3 tiles) and a nudge far away. **Walls block the rings.** A one-tile slot lets them through but not Arni (he is 1.2 tiles tall). That's how puzzle Screamers live in **cages** and keep screaming forever, so a stair can never be soft-locked by stomping its Screamer. Free Screamers take one stomp.
- **Kid goat `j`.** Hops toward Arni in a wave; one hit.

## 3. The secret trail entrance (Avalanche Pass, w3-4)

**When:** after the chase stops. The avalanche stops at column 172 (`chase.stopCol`) and the nest is at 178, so everything secret sits at **x ≥ 173**. Nothing in it is behind the start or needs running back, so `chaseProblems` stays happy (checked).

**What happens:**
1. **Teaser, during the chase** (optional, art and script only, no level change): as Arni passes the egg ledge `====` at x 158–161, a small goat peeks over the ridge above it, bleats, and darts off to the right. There's no detour, so the chase's fairness is untouched.
2. **The find, on the safe ground:** the same kid `u` waits at x 174, in front of the nest. When Arni comes within about 4 tiles she bleats, does a little hoof-wave ("this way!", a one-line bubble), and hops up two hidden scaffold ledges to a cave mouth in a new rock face right of the nest. She waits on each ledge until Arni is close, and never goes back left.
3. Touching the cave mouth `@` ends Avalanche Pass as **beaten** (the same as the nest, with eggs and coins kept). It plays a "You found a secret trail!" card, sets `goatKeepFound` (the hub's goat statue appears), and starts **K1 The Goat Trail**, which begins at the other end of that cave. Goat Keep then shows on World 3's level list.

**The w3-4 change** (columns 140–183 only; rows unchanged; *w3-4.ts not edited*):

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

The ledges are scaffold `=` at (173–174, 10) and (176–177, 8). The cave floor is at row 6 and the mouth opens left at rows 4–5. The nest is untouched, and players who don't notice the kid just finish as before. Wanted in `LevelDef`: `secretExit: { to: "w6-1" }`, plus the scout kid's script (the waypoints are the two ledges and the cave).

**Why not a trail level of its own?** The detour is the "found it!" moment, and the Keep's first level *is* the trail (K1 starts with outdoor mountain path before the walls). That keeps to 3 levels plus the boss.

## 4. The levels

Coordinates are `(x, y)`: column from 0, row from 0 at the top. "s27" means "standing in row 27". Rulers over each map give the column, and the leading number is the row; strip the 4-character prefix to get the level rows. Jump numbers are the ones reachability uses: a normal jump climbs 2 rows, a charged jump 4, a level jump crosses 4 columns, and claws climb about 8 tiles before tiring.

### K1: The Goat Trail

*Out of the cave and up to the Keep's front door. Meet every goat one at a time, then find Cutie so the guard lets you in.*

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
33  ##.P..........j.j.j...........Z...........Z..Z.....C........Z..Z..Z..Z........B..#######################............................
34  ######################^^^###############^^^^^^^^##########^^^^^^^^^^^^^#################################............................
35  ######################^^^###############^^^^^^^^##########^^^^^^^^^^^^^#################################............................
```

**Sections:** sideways trail along the mountain (x 0–80, s33) → **vertical** cliff shaft (x 83–101, s31 up to s10, 21 rows) → sideways plank bridge and courtyard (rows 7–10).

**Step by step**
1. **Kids (x 14–18).** A herd of three hops at you: stomp them or hop them.
2. **Fainter lesson (x 30).** The egg ledge (x 31–35, s28) is 5 rows up, one more than a charged jump. Land near the goat or whip it and it goes stiff; stand on it and charge-jump. This teaches "a goat is a step" with an egg as the reward, off the main path.
3. **Pen 1 (x 40–47).** It is 8 brambles wide, more than a level jump of 4. Landing on the edge at x 39 is within 3 tiles of the first goat (x 42), so it goes stiff. Landing on it startles the next (x 45, 3 away). Hop, hop, out. The main path needs it (without goats, the model can't get past it).
4. **Checkpoint (51, 33).**
5. **Pen 2 (x 58–70), four goats that wander.** The same chain, but they drift. Wait until they're bunched (3 apart or less) or the chain breaks halfway. It's the first timing test, but a slip only costs a heart in the brambles.
6. **The ram's patch (x 71–80).** The first Billy Ram paws, then charges. Jump him. Better: stand by the 2-tile step into the shaft and jump onto it as he comes, so he hits the step, is stunned, and you stomp him.
7. **The shaft.** Claws in the amber at (85, 28). The climb zig-zags: scaffold a (s28), then a fainter on a's right end is the step to the right jut b (s23; 5 rows, or claws on the right wall), then scaffold c with **checkpoint (91, 20)**. A fainter on c's left end steps up to jut d (s15), then e (s12), f (s10, **checkpoint (99, 10)**), and the wall top.
8. **The bridge.** Planks over a bottomless chasm, with a ram at the far end (112, 8). He skids to a stop at the bridge end instead of falling. Jump him on the planks. It's the first real "don't fall" moment of the Keep.
9. **The courtyard.** **Checkpoint (115, 7).** A Screamer (118, 7) shows that rings only push: they shove you back toward the planks, and you stomp it. The **guard** stands in front of the main door `M` (122–123, rows 5–7). Walk up and he stamps and bleats "No dinos!" (one line), and you bounce off.
10. **Cutie** is stuck on the top scaffold above the courtyard (115, 1): three easy scaffold hops (s5, s3, s1). Reach her and she hops onto your trail.
11. **Back to the guard**, just by dropping: walk off the scaffolds to the courtyard. **The guard melts** (hearts, a happy bleat, the camera holds still about 2 s), steps aside, and the door opens. Inside is the nest (127, 7).

**How Cutie can't be lost:** the route from her to the guard is **drops only, no puzzles**, about 8 tiles. She uses the buddy's follow (she trails Arni's path and can't be hurt). If she's ever more than about 8 tiles behind or off-screen, or Arni respawns, she pops in next to him with a heart puff. A checkpoint remembers that she's following. And she sits *above* the courtyard, so the door's guard and Cutie are on one screen: the kid sees the problem and the answer together.

**Eggs:**
1. (34, 28), the fainter lesson.
2. (83, 10), a perch beside the shaft's left wall. Only claws reach it: climb the wall from jut d. (The model agrees: without claws it's unreachable.)
3. (128, 3), on the gatehouse roof: hop right from Cutie's top scaffold (5 columns, dropping 2 rows).

**Checkpoints:** 4, at (51, 33), (91, 20), (99, 10) and (115, 7).

**Powers:** claws (amber `k` at the shaft's foot; it lasts the level).

### K2: The Ram Halls

*The Keep's barracks: long halls of rams, a tower, a key behind a Screamer's pen, and a lift you have to switch on.*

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

**Sections:** sideways west hall (s27) → **vertical** tower (x 56–73, s27 up to s9) → sideways upper hall (s9) → one-way chute **down** (x 95–97) → sideways lower east hall (s27) → **vertical** lift (x 131–136) → landing, locked door, nest (s7).

**Step by step**
1. **Ground pound** in the amber at (9, 24). Its thump startles fainters within 4 tiles. It's a helper, never needed.
2. **Kids, then the first ram (34, 27).** The hall roof is high, so jump him. The knee-high wall at x 22 is there to bait him into a stun. **Checkpoint (38, 27).**
3. **The Low Hall (x 40–53, only 3 rows tall).** Too low to jump the ram at (51, 27). The fainter at (44, 27) is the answer: whip it so it goes stiff, and the ram charges, **hits the stiff goat** and is stunned. Hop on the goat and stomp him. If you're slow the goat stands back up, but the ram just paws again: retry, no death. This is the first "two goats together" puzzle.
4. **The tower.** **Checkpoint (59, 27).** A rising slab (57, 27) leads to L1, then L2, where a **Screamer** (72, 19) pushes you off back down to the tower floor (annoying, not deadly; stomp it). Then L3 and L4 to the top. **Egg 1**: the fainter at the left end of L3 (63, 15) is the step to the perch at (57–59, 10), 5 rows up.
5. **Upper hall.** **Checkpoint (77, 9).** Kids again. You pass the **chute** (a 3-wide hole, x 95–97) and the **egg vault** (locked door `L` at x 110, egg at (105, 9)).
6. **The key shelf (x 117–121, s4) with a ram.** The shelf is 5 rows up; the fainter at (118, 9) is the step. But the ram at (126, 9) charges whenever you're on the floor. The clean solution: startle the goat, and the ram, if he charges, is stunned on it. Stomp him, then use the goat. **Key 1.** Spend it on the vault now (**egg 2**) or keep it.
7. **Dead end:** the wall at x 130 blocks the upper hall. You can see the lift landing and the locked nest door beyond it (the landing's ledge `==` and the wall's open top let you come *back* this way later, but not go in). So you go back to the chute and **drop**.
8. **Lower east hall.** **Checkpoint (99, 27).** A heart amber at (90, 24). The **bramble pen** (x 106–118) has four fainters 3 apart, so the landing chain works on its own. But a free **Screamer** (123, 27) beyond it screams every few seconds. Its scream **stiffens the whole pen at once** (handy) and **pushes you** back toward the pen (dangerous). The block at x 102–103 is a shield: get pushed into it, not off a goat. **Egg 3** is on the post (111–112, s22) above the middle goat: a charged jump from a stiff goat, then hop back down before the goats stand up (or wait for the next scream). A fire roar amber (121, 24) lets the older kid startle the far goats from a distance.
9. **Key 2** at (126, 27). Whip the **switch** (128, 27): the gate (x 130) opens into the lift shaft. Four rising slabs, alternating sides, take you up to the landing. **Checkpoint (138, 9).** The **locked door** (x 140) opens, and the nest is on the dais (145, 7).

**Why it can't soft-lock:** there are two keys and two doors, in any order. Key 2 is always picked up on the way to the lift, so even if key 1 went into the vault, you arrive at the nest door with a key. The chute is one-way down, but the landing's `==` and the wall top give a one-way path back into the upper hall, so a missed vault egg is still reachable in the same run. The Screamer is free here, but the pen's goats also chain by landing, so stomping it never strands you.

**Eggs:**
1. (57, 10), tower: the fainter step.
2. (105, 9), the vault: a key.
3. (112, 22), over the pen: timing.

**Checkpoints:** 5, at (38, 27), (59, 27), (77, 9), (99, 27) and (138, 9).

**Powers:** ground pound `p` (9, 24), heart `h` (90, 24), fire roar `f` (121, 24). All are timed helpers; none is needed.

### K3: The Screaming Tower

*The King's own tower: stairs of goats that only stand still when a Screamer screams, a glide between towers, and a belfry where you have to **let the scream out**.*

```
    0         1         2         3         4         5         6   
    0123456789012345678901234567890123456789012345678901234567890123
 0  ..........................................##..................##
 1  ..........................................##..................##
 2  ..........................................##..................##
 3  ..........................................##..................##
 4  ..........................................##....o.o.o........E##
 5  ..........................................##................####
 6  ..........................................##..N...............##
 7  ..........................................###########.........##
 8  ..........................................##..........Z.....Z.##
 9  ..........................................##..........^^....^^##
10  ..........................................##..................##
11  ..........................................##.............Z....##
12  ..........................................##....Z........^^...##
13  ..........................................##....^^.####.......##
14  ..........................................##C......#..#.......##
15  ..........................................####.....G..G.......##
16  ..........................................##..Z....#..#.......##
17  ..........................................##..^^...#Y.#.......##
18  ..........................................##.....Z.####.......##
19  ..........................................##.....^^...........##
20  ..........................................##........Z.........##
21  ..........................................##........^^........##
22  ..........................................##...........Z......##
23  ..........................................##...........^^.....##
24  ..........................................#########.........q.##
25  ..........................................##......L.......######
26  ########################....E.............##......L...........##
27  ##.......................v..##............##.S....L...........##
28  ##........................................###############.....##
29  ##.................................o......##..................##
30  ##................C.......j.j.j..B........##..................##
31  ##E...........========############........##..............######
32  ####..................############............................##
33  ##....................##..................o...................##
34  ##....................##.....................C..j.j.j.j.......##
35  ##......#####.........##..................######################
36  ##..Z.................##..................######################
37  ######..#.Y.#.........##........................................
38  ##......#####.........##........................................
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

**Sections:** **vertical** tower A (x 2–21, s57 up to s30) → sideways battlements and a **glide** (s30, x 22–43) → **vertical** tower B (x 44–61, s34 up to s6).

**Step by step**
1. **Stair 1, the chain (tower A, x 8–17).** Five fainters on bramble perches, each 2 across and 2 up. Land on the floor beside the first and each landing startles the next. Five quick normal jumps to safe ledge 1, then **checkpoint (20, 46)**. If you fall, you land on the tower floor; nothing below is deadly.
2. **Stair 2, the rhythm (x 6–15).** Four perches 3 across and 2 up, too far apart to chain. The only thing that stiffens them is the **caged Screamer** (10, 37), whose cage has a one-tile slot each side. The cycle: it puffs up, SCREAMS, rings push you (be standing on the safe ledge, back to the wall), every goat goes stiff for 4 s, and you **go**: four hops to safe ledge 2 before they stand up. This is the level's signature rhythm. You can't beat the caged Screamer, so the stair always works.
3. **Egg 1:** a fainter grazes on safe ledge 2 itself (4, 36). It's the step up to the perch at (2, 31), 5 rows up.
4. Up over the cage roof (s34) to the exit scaffold, then **checkpoint (18, 30)**.
5. **The battlements.** **Wings** in the amber at (25, 27). The hanging beam (28–29, s26) holds **egg 2** (a charged jump). A kid stampede comes at you along the walk, and a **ram at the edge** (33, 30) charges whenever you're on the walk: jump him, or he knocks you off the edge.
6. **The glide.** From the battlement edge to tower B's door is 11 columns and 4 rows down: impossible by jumping (the most is 8), easy with wings. The gap is bottomless.
7. **Tower B, the belfry puzzle.** **Checkpoint (45, 34).** Kids on the floor. Then:
   1. Climb the right side (R1 s30, then R2 s27) to the **key** (60, 24).
   2. Back on R2, the **locked door** (x 50) opens into the switch room. Whip the **switch** (45, 27).
   3. The switch opens the **gates** `G`, which here are the two one-tile **windows of a cage** in mid-tower (51–54, rows 13–18) holding Screamer 2. You could hear it muffled all along. Now its rings get out.
   4. **Flight 1** (four perches, rising left under the cage) only stiffens on Screamer 2's rhythm. That brings you to safe ledge B1 and **checkpoint (44, 14)**.
   5. **Flight 2:** one perch, then the cage roof is a rest (s12), two more perches, then the top floor and the **nest (46, 6)**.
   6. **Egg 3:** one extra perch off to the right (60, 8) leads to the corner (61, 4). It's a charged jump inside the 4 s window.
   
   The steps are a chain the kid can see: they hear the screaming goat behind glass, the stairs don't work, the key opens the door, the switch opens the windows, the stairs work.

**Why no claws here:** with claws, both towers' walls (juts every ≤ 9 rows) could be climbed straight past every goat puzzle. K1 gives claws; K3 deliberately doesn't (open question 6).

**Eggs:**
1. (2, 31), tower A: a fainter on a ledge.
2. (28, 26), the battlements beam.
3. (61, 4), the belfry's extra perch.

**Checkpoints:** 4, at (20, 46), (18, 30), (45, 34) and (44, 14).

**Powers:** wings `v` (needed for the glide; it's on the path, and it drifts to Arni like every power-up).

### K4: The Goat King's Throne

*A last run past the Keep's goats, then the King on his mountain throne.*

```
    0         1         2         3         4         5         6         7         8         9         
    0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789
 0  .................................................................................................###
 1  .................................................................................................###
 2  .................................................................................................###
 3  .................................................................................................###
 4  .................................................................................................###
 5  ............#######################.........................E...............======...............###
 6  ............#######################........................===...................................###
 7  .................................................................................................###
 8  .......................E.....................E...................................................###
 9  ......................==....................###............===........=====.......=====..........###
10  ........................................................h........................................###
11  .......o.o.o......==......==.....................................................................###
12  .................................................................................................###
13  ...P..........j.j.j.j.j.j...........C.....Z..Z..Z....Y.........C..|........................K.....###
14  ########################################^^^^^^^^^^^#################################################
15  ########################################^^^^^^^^^^^#################################################
```

**Approach (x 0–65, s13):**
1. **The stampede corridor (x 12–34)** has a low roof (rows 5–6). Six kids hop in waves toward you. Hop on the crates (`==` at x 18 and x 26) and over each wave. **Egg 1** is on the high crate (23, 8).
2. **Checkpoint (36, 13).**
3. **The last pen (x 40–50)**, three fainters (chain), with a free Screamer just beyond (53, 13). It's the K2 pen in miniature. **Egg 2** is on the block over the middle goat (45, 8).
4. Heart amber (56, 10). **Egg 3** is up two scaffolds (60, 5).
5. **Checkpoint (63, 13)**, then the gate `|` (66, 13).

The arena and the fight are in section 5.

**Eggs:** (23, 8), (45, 8), (60, 5). **Checkpoints:** 2 (plus the arena restart).

## 5. The Goat King fight

**Arena** (x 67–96, floor s13, 30 wide; `findArena` passes):

- The gate `|` drops behind you at x 66.
- Two wooden scaffolds at s8: left (x 70–74) and right (x 82–86).
- A high beam at s4 (x 76–81), above where the King's head will be.
- The throne at the right wall (x 92–96). The King starts **seated on it** (`bossOnThrone`) and stands up when the gate shuts.
- No pits: the King's arena is about the goats, not falling.

**The weak spot:** the King is about 3 tiles tall, and you hurt him **only by stomping his crown while he's dizzy or out of breath**. His head is just out of reach of a normal jump (about 3.2 tiles, against a 2.9-tile jump). Standing on a stiff fainter (+1 tile) makes it an easy normal jump. A charged jump also works, for the older kid who's quick. So **the fainters he summons are the intended way up to his head.**

**Phases** (2 crown hits each, 6 in all; numbers to tune in `bossConfig`, difficulty 8):

1. **"The Charge."**
   - He paws (the same tell as a Billy Ram, but bigger) and charges the length of the arena. Jump over him, or get onto a scaffold.
   - He **crashes into the arena wall** and is dizzy for about 2.4 s.
   - At the start of the phase, and after each hit, he stamps and **2 fainters drop in** from the throne.
   - **The trick:** startle a fainter in the middle of the floor and his next charge **hits the stiff goat** and stops early. He's dizzy right there, next to a perfect step. The kid discovers that the K2 Low Hall lesson works on the boss.
2. **"The Scream."**
   - He goes back to the throne dais and **screams**: big rings across the arena (strong push, can knock you off a scaffold, no damage).
   - Between screams he **calls a kid herd** that hops in from the right in a wave of 4–6.
   - Every scream also **stiffens every fainter in the arena**. He summons them **onto the scaffolds and the floor**, so each scream builds a 4-second stair up to the high beam.
   - After every second scream he's **out of breath** (about 2 s, head down, panting). Drop from the high beam onto his crown, or step off a stiff goat.
3. **"The King's Rage."**
   - He mixes everything, faster: charge, scream, herd, in a random order, with shorter tells.
   - The fainters arrive in a row across the floor. A charge knocks *standing* fainters aside but crashes into *stiff* ones.
   - So the rhythm is: wait for a scream (everyone stiff), let him charge into the stiff row, stomp.
   - Last hit: his crown flies off and he sits down with a bewildered bleat. The goats wander off happily. Then: **goat mode unlocked**, the goat-kid buddy, goat-horn hats in the shop, and the golden goat statue in the hub.

**Fairness:** there's always at least one fainter in the arena, because he resummons when there are fewer than 2, so there's always a step to his head. Kid herds are 1 hit each and never more than 6 at once. Rings push but never hurt. Losing all hearts restarts at the arena checkpoint (63, 13).

## 6. Reachability check (what passed)

A throwaway script ran each draft through the real `parseLevel` and `unreachableThings` / `abilitiesInReach` (from `src/lib/arni/level/reachability.ts`, via the repo's vitest). It also ran `enoughKeys`, `findArena`, the nest-position rule, the updraft limit, `chaseProblems` for w3-4, and counted eggs and checkpoints. The new letters were **mapped to stand-ins**:

- `Z` fainter becomes `=`, a one-way ledge in its own cell. That's "a stiff goat is a step 1 tile up", and it assumes one 4-second window is enough per hop.
- `B` `Y` `j` become a bunchling `g` (an enemy that must be reachable).
- `u` Cutie and `@` the secret exit become a coin `o` (they must be reachable).
- `M` the door becomes empty (the model ignores walls anyway).

Results:

| Draft | Parses, rows equal | 3 eggs | Checkpoints | Goal rule | Keys ≥ doors | Everything reachable (with goats as steps) | Without fainters | Without movement powers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w3-4 + trail | ✅ 184×14 | ✅ | 2 | nest (178, 11) ✅, `chaseProblems` = [] ✅ | ✅ | ✅ | ✅ | ✅ |
| K1 | ✅ 132×36 (tall) | ✅ | 4 | nest (127, 7), row < 8 ✅ | ✅ | ✅ (claws found) | everything after pen 1 unreachable: the pen gates the level ✅ | only egg (83, 10), the claws egg ✅ |
| K2 | ✅ 150×30 (tall) | ✅ | 5 | nest (145, 7) ✅ | ✅ 2 keys, 2 doors | ✅ | key 1 and egg 1 need fainters ✅ | ✅ (no movement power used) |
| K3 | ✅ 64×60 (tall) | ✅ | 4 | nest (46, 6) ✅ | ✅ 1 key, 1 door | ✅ (wings found) | everything above stair 1 unreachable ✅ | tower B unreachable without wings, the glide ✅ |
| K4 | ✅ 100×16 | ✅ | 2 | arena 67–96, width 29 ≥ 14 ✅ | ✅ | ✅ | the pen gates the arena ✅ | ✅ |

The model can't check what isn't in it:

- **Walls.** It ignores walls, so locked doors, the K2 lift gate, the one-way chute and the K3 cage windows were checked by hand, as written above.
- **Goat behaviour.** Ram charges and stuns, Screamer pushes and its rhythm, fainter wandering and the 4 s timer are design assumptions. They need playtesting once the goats exist.
- **Claw tiring.** It models claws without tiring. That's why K3 has no claws: the real game would still let a kid climb past the goat stairs on walls with juts every ≤ 9 rows.

When these become real levels, the stand-ins become real rules in `reachability.ts`: a fainter is a step at its spawn (like ice breath's frozen minion), only if something in the level can startle it.

## 7. Open questions

1. **Is the scout goat in Avalanche Pass Cutie herself?** (Proposed: yes. She shows you the trail, runs ahead into the Keep and gets stuck on the scaffold in K1, which gives the guard a reason to love her.) Or is it a nameless kid?
2. **Eggs:** the level tests want 3 eggs in *every* level, including the boss level (World 3's boss level has 3), so the Keep has **12 eggs**, not the plan's 9 (84 babies become 87). Is that OK, or should the throne level be exempt?
3. **Goat rules:** fainters are harmless and unbeatable, goats stand on brambles, and a stiff fainter stuns a ram. A ram skids at ledges, and caged Screamers can't be stomped. All OK?
4. **Bottomless falls:** K1's bridge and K3's glide gap are real pits (a heart and back to the checkpoint). World 3 has thorn pits but no bottomless ones. OK for the older kid, or put a catch ledge under them?
5. **Where the Keep lives:** proposed as a secret world 6 ("Goat Keep", ids `w6-1`…`w6-4`, `theme: "keep"`) shown as an extra row on World 3's door once found. `def()` derives ids from the play number, so these need explicit ids, and the "each world has ≤ 5 levels" test still holds.
6. **No claws in K3** (they'd skip the goat stairs). OK, or give claws and have keep brick be "too smooth to grip" (a new rule)?
