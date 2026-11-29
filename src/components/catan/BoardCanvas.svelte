<script lang="ts">
  import type {
    GameState,
    PlayerId,
    VertexId,
    EdgeId,
    HexId,
    GameAction,
  } from "../../lib/catan/types.js";
  import type {
    PendingAction,
    PendingAdminAction,
    ValidTargets,
  } from "../../lib/catan/validTargets.js";
  import {
    computeValidTargets,
    computeAdminTargets,
  } from "../../lib/catan/validTargets.js";
  import {
    bestKnightUpTo,
    canDisplaceKnight,
    canMoveKnight,
    canPromoteKnight,
    canRecruitKnight,
  } from "../../lib/catan/rules.js";
  import { store, type BoardChangeEvent } from "../../lib/catan/store.svelte.js";
  import { isPlayerActing } from "../../lib/catan/turnActors.js";
  import {
    HEX_SIZE,
    TERRAIN_GRADIENTS,
    TERRAIN_ICONS,
    NUMBER_DOTS,
    HARBOR_ICONS,
    hexPoints,
    hexCenter,
    getVertexPixel,
    getEdgePoints,
    metropolisOverlayLayout,
    pulseTint,
    SETTLEMENT_BOARD_SCALE,
    CATAN_HEX_COORDS,
    hexId,
  } from "../../lib/catan/svgHelpers.js";
  import { EVENT_COLORS } from "../../lib/catan/constants.js";
  import { pieceStrokeFor, roadCasingFor } from "../../lib/catan/playerColors.js";
  import { buildGraph } from "../../lib/catan/board.js";
  import { resolveRobberVictimChoice } from "../../lib/catan/robberVictims.js";
  import CatanPopover from "./CatanPopover.svelte";

  let {
    gameState,
    localPid,
    pendingAction,
    activeHexGlows = [],
    recentMoves = [],
  }: {
    gameState: GameState;
    localPid: PlayerId;
    pendingAction: PendingAction | null;
    activeHexGlows?: HexId[];
    /** Other players' just-made moves, pulsed so they're easy to follow. */
    recentMoves?: BoardChangeEvent[];
  } = $props();

  const graph = buildGraph();

  let targets: ValidTargets = $derived.by(() => {
    const base = computeValidTargets(gameState, localPid, pendingAction);
    const admin = computeAdminTargets(gameState, store.pendingAdminAction);
    return {
      validVertices: new Set([...base.validVertices, ...admin.validVertices]),
      validEdges: new Set([...base.validEdges, ...admin.validEdges]),
      validHexes: new Set([...base.validHexes, ...admin.validHexes]),
    };
  });
  let isMyTurn = $derived(isPlayerActing(gameState, localPid));

  const NUMBER_DOT_RADIUS = 3.8;
  const NUMBER_DOT_SPACING = 7;
  const NUMBER_DOT_Y_OFFSET = 19;

  const HARBOR_MARKER_RADIUS = 23;
  const HARBOR_MARKER_FONT_SIZE = 15;

  const ROAD_STROKE = 10;

  function knightFig(cx: number, cy: number, w: number, h: number): string {
    const hR = w * 0.30;
    const headCy = cy - h * 0.30;
    const k = hR * 0.552;
    return [
      `M ${cx - hR} ${headCy}`,
      `C ${cx - hR} ${headCy - k}  ${cx - k} ${headCy - hR}  ${cx} ${headCy - hR}`,
      `C ${cx + k} ${headCy - hR}  ${cx + hR} ${headCy - k}  ${cx + hR} ${headCy}`,
      `L ${cx + w * 0.16} ${cy - h * 0.06}`,
      `Q ${cx + w * 0.52} ${cy + h * 0.15}  ${cx + w * 0.46} ${cy + h * 0.42}`,
      `L ${cx - w * 0.46} ${cy + h * 0.42}`,
      `Q ${cx - w * 0.52} ${cy + h * 0.15}  ${cx - w * 0.16} ${cy - h * 0.06}`,
      `Z`,
    ].join(' ');
  }


  const TARGET_EDGE_CAPTURE_STROKE = 40;
  const TARGET_EDGE_VISIBLE_STROKE = 14;
  const TARGET_VERTEX_RADIUS = 20;

  type HarborType = (typeof gameState.board.harbors)[0]["type"];

  type HarborPopoverState = {
    key: string;
    type: HarborType;
    x: number;
    y: number;
  };

  let harborPopover = $state<HarborPopoverState | null>(null);

  function harborRateLabel(type: HarborType) {
    return type === "generic" ? "3:1" : "2:1";
  }

  function harborDescription(type: HarborType) {
    return type === "generic" ? "any resource" : type;
  }

  function closeHarborPopover() {
    harborPopover = null;
  }

  function toggleHarborDetail(
    event: MouseEvent | KeyboardEvent,
    key: string,
    type: HarborType,
  ) {
    event.stopPropagation();
    if (harborPopover?.key === key) {
      harborPopover = null;
      return;
    }

    const trigger = event.currentTarget as Element | null;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const width = 148;
    const x = Math.max(
      8,
      Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8),
    );
    const y = Math.max(8, rect.top - 46);
    harborPopover = { key, type, x, y };
  }

  function onKeyActivate(event: KeyboardEvent, action: () => void) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    action();
  }

  function onVertexClick(vid: VertexId) {
    const admin = store.pendingAdminAction;
    if (admin) {
      handleAdminVertexClick(admin, vid);
      return;
    }
    if (!isMyTurn) return;
    const pid = localPid;
    function s(action: GameAction) {
      store.setPendingAction(null);
      store.sendAction(action);
    }

    if (gameState.phase === "SETUP_R1_SETTLEMENT") {
      s({ type: "PLACE_BUILDING", pid, vid, building: "settlement" });
    } else if (gameState.phase === "SETUP_R2_CITY") {
      s({ type: "PLACE_BUILDING", pid, vid, building: "city" });
    } else if (
      gameState.phase === "KNIGHT_DISPLACE_RESPONSE" &&
      gameState.pendingDisplace?.displacedPlayerId === pid
    ) {
      s({
        type: "DISPLACED_MOVE",
        pid,
        from: gameState.pendingDisplace.displacedKnightVertex,
        to: vid,
      });
    } else if (pendingAction?.type === "build_settlement") {
      s({ type: "BUILD_SETTLEMENT", pid, vid });
    } else if (pendingAction?.type === "build_city") {
      s({ type: "BUILD_CITY", pid, vid });
    } else if (pendingAction?.type === "build_city_wall") {
      s({ type: "BUILD_CITY_WALL", pid, vid });
    } else if (pendingAction?.type === "knight_deploy") {
      const pl = gameState.players[pid]!;
      const k = gameState.board.knights[vid];
      if (k?.playerId === pid && canPromoteKnight(gameState.board, pl, vid)) {
        s({ type: "PROMOTE_KNIGHT", pid, vid });
      } else if (
        (!k || k.playerId !== pid) &&
        canRecruitKnight(gameState.board, graph, pl, vid)
      ) {
        s({ type: "RECRUIT_KNIGHT", pid, vid });
      }
    } else if (pendingAction?.type === "activate_knight") {
      s({ type: "ACTIVATE_KNIGHT", pid, vid });
    } else if (gameState.pendingTreasonOpponentRemoveKnight?.opponentPid === pid) {
      s({ type: "PROGRESS_TREASON_OPPONENT_REMOVE_KNIGHT", pid, vid });
    } else if (gameState.pendingKnightPromotions?.pid === pid) {
      s({ type: "PROGRESS_PROMOTE_FREE_KNIGHT", pid, vid });
    } else if (gameState.pendingTreason?.pid === pid) {
      const strength = bestKnightUpTo(gameState.players[pid]!, gameState.pendingTreason.maxStrength);
      if (strength)
        s({ type: "PROGRESS_PLACE_TREASON_KNIGHT", pid, vid, strength });
    } else if (pendingAction?.type === "progress_select_vertex") {
      s({ type: "PLAY_PROGRESS", pid, card: pendingAction.card, params: { vid } });
    } else if (pendingAction?.type === "progress_select_knight") {
      s({ type: "PLAY_PROGRESS", pid, card: pendingAction.card, params: { vid } });
    } else if (pendingAction?.type === "advance_knight_from") {
      store.setPendingAction({ type: "advance_knight_to", from: vid });
    } else if (pendingAction?.type === "advance_knight_to") {
      const fromVid = pendingAction.from;
      const board = gameState.board;
      const occ = board.knights[vid];
      if (
        occ &&
        occ.playerId !== pid &&
        canDisplaceKnight(board, graph, pid, fromVid, vid)
      ) {
        s({ type: "DISPLACE_KNIGHT", pid, from: fromVid, target: vid });
      } else if (canMoveKnight(board, graph, pid, fromVid, vid)) {
        s({ type: "MOVE_KNIGHT", pid, from: fromVid, to: vid });
      }
    } else if (pendingAction?.type === "chase_robber_from") {
      store.setPendingAction({ type: "chase_robber_hex", knight: vid });
    }
  }

  function onEdgeClick(eid: EdgeId) {
    const admin = store.pendingAdminAction;
    if (admin) {
      handleAdminEdgeClick(admin, eid);
      return;
    }
    if (!isMyTurn) return;
    const pid = localPid;
    function s(action: GameAction) {
      store.setPendingAction(null);
      store.sendAction(action);
    }

    if (
      gameState.phase === "SETUP_R1_ROAD" ||
      gameState.phase === "SETUP_R2_ROAD"
    ) {
      s({ type: "PLACE_ROAD", pid, eid });
    } else if (pendingAction?.type === "build_road") {
      s({ type: "BUILD_ROAD", pid, eid });
    } else if (gameState.pendingFreeRoads?.pid === pid) {
      s({ type: "PROGRESS_PLACE_FREE_ROAD", pid, eid });
    } else if (pendingAction?.type === "progress_select_edge") {
      s({ type: "PLAY_PROGRESS", pid, card: pendingAction.card, params: { eid } });
    }
  }

  function onHexClick(hid: HexId) {
    const admin = store.pendingAdminAction;
    if (admin) {
      handleAdminHexClick(admin, hid);
      return;
    }
    if (!isMyTurn) return;
    const pid = localPid;
    function s(action: GameAction) {
      store.setPendingAction(null);
      store.sendAction(action);
    }

    if (gameState.phase === "ROBBER_MOVE") {
      const victimChoice = resolveRobberVictimChoice(gameState, pid, hid, graph);
      if (victimChoice.kind === "immediate") {
        s({ type: "MOVE_ROBBER", pid, hid, stealFrom: victimChoice.stealFrom });
      } else {
        store.setPendingAction({ type: "robber_select_victim", hid, victims: victimChoice.victims });
      }
    } else if (pendingAction?.type === "chase_robber_hex") {
      const victimChoice = resolveRobberVictimChoice(gameState, pid, hid, graph);
      if (victimChoice.kind === "immediate") {
        s({
          type: "CHASE_ROBBER",
          pid,
          knight: pendingAction.knight,
          hid,
          stealFrom: victimChoice.stealFrom,
        });
      } else {
        store.setPendingAction({
          type: "chase_robber_select_victim",
          knight: pendingAction.knight,
          hid,
          victims: victimChoice.victims,
        });
      }
    } else if (pendingAction?.type === "progress_select_hex") {
      s({ type: "PLAY_PROGRESS", pid, card: pendingAction.card, params: { hid } });
    } else if (pendingAction?.type === "progress_select_hex_pair") {
      const picked = [...pendingAction.picked, hid];
      if (picked.length === 2) {
        s({ type: "PLAY_PROGRESS", pid, card: "Invention", params: { hid1: picked[0], hid2: picked[1] } });
      } else {
        store.setPendingAction({ type: "progress_select_hex_pair", card: "Invention", picked });
      }
    }
  }

  function finishAdminAction(action: GameAction) {
    store.sendAction(action);
    store.setPendingAdminAction(null);
    store.setMasterControlOpen(true);
  }

  function handleAdminVertexClick(admin: PendingAdminAction, vid: VertexId) {
    if (admin.type === "admin_move_building_pick_from") {
      const source = gameState.board.vertices[vid];
      if (!source) return;
      store.setPendingAdminAction({
        type: "admin_move_building_pick_to",
        from: vid,
        pid: source.playerId,
        unsafe: admin.unsafe,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_move_building_pick_to") {
      finishAdminAction({
        type: "ADMIN_MOVE_BUILDING",
        pid: admin.pid,
        fromVid: admin.from,
        toVid: vid,
        unsafe: admin.unsafe,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_move_knight_pick_from") {
      const source = gameState.board.knights[vid];
      if (!source) return;
      store.setPendingAdminAction({
        type: "admin_move_knight_pick_to",
        from: vid,
        pid: source.playerId,
        unsafe: admin.unsafe,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_move_knight_pick_to") {
      finishAdminAction({
        type: "ADMIN_MOVE_KNIGHT",
        pid: admin.pid,
        fromVid: admin.from,
        toVid: vid,
        unsafe: admin.unsafe,
        reason: admin.reason,
      });
    }
  }

  function handleAdminEdgeClick(admin: PendingAdminAction, eid: EdgeId) {
    if (admin.type === "admin_move_road_pick_from") {
      const source = gameState.board.edges[eid];
      if (!source) return;
      store.setPendingAdminAction({
        type: "admin_move_road_pick_to",
        from: eid,
        pid: source.playerId,
        unsafe: admin.unsafe,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_move_road_pick_to") {
      finishAdminAction({
        type: "ADMIN_MOVE_ROAD",
        pid: admin.pid,
        fromEid: admin.from,
        toEid: eid,
        unsafe: admin.unsafe,
        reason: admin.reason,
      });
    }
  }

  function handleAdminHexClick(admin: PendingAdminAction, hid: HexId) {
    if (admin.type === "admin_swap_number_pick_a") {
      if (gameState.board.hexes[hid]?.number === null) return;
      store.setPendingAdminAction({
        type: "admin_swap_number_pick_b",
        hidA: hid,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_swap_number_pick_b") {
      finishAdminAction({
        type: "ADMIN_SWAP_NUMBER_TOKENS",
        hidA: admin.hidA,
        hidB: hid,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_swap_hex_pick_a") {
      store.setPendingAdminAction({
        type: "admin_swap_hex_pick_b",
        hidA: hid,
        reason: admin.reason,
      });
      return;
    }
    if (admin.type === "admin_swap_hex_pick_b") {
      finishAdminAction({
        type: "ADMIN_SWAP_HEXES",
        hidA: admin.hidA,
        hidB: hid,
        reason: admin.reason,
      });
    }
  }

  // Precompute harbor positions (pure derived data)
  let harborPositions = $derived(
    gameState.board.harbors
      .map((harbor) => {
        const [v1, v2] = harbor.vertices;
        if (!v1 || !v2) return null;
        const p1 = getVertexPixel(v1);
        const p2 = getVertexPixel(v2);
        if (!p1 || !p2) return null;
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const perpX1 = (-dy / len) * 30,
          perpY1 = (dx / len) * 30;
        const perpX2 = (dy / len) * 30,
          perpY2 = (-dx / len) * 30;
        const dist1 = (midX + perpX1) ** 2 + (midY + perpY1) ** 2;
        const dist2 = (midX + perpX2) ** 2 + (midY + perpY2) ** 2;
        const [perpX, perpY] =
          dist1 > dist2 ? [perpX1, perpY1] : [perpX2, perpY2];
        const key = `${v1}-${v2}`;
        return {
          key,
          harbor,
          p1,
          p2,
          outerX: midX + perpX,
          outerY: midY + perpY,
        };
      })
      .filter(Boolean) as Array<{
      key: string;
      harbor: (typeof gameState.board.harbors)[0];
      p1: { x: number; y: number };
      p2: { x: number; y: number };
      outerX: number;
      outerY: number;
    }>,
  );
</script>

<div class="board-area">
  <svg
    class="board-svg"
    viewBox="-420 -400 840 800"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <filter id="drop-shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-opacity="0.6" />
      </filter>
      {#each Object.entries(TERRAIN_GRADIENTS) as [terrain, [c1, c2]]}
        <radialGradient id={`grad-${terrain}`} cx="38%" cy="32%" r="70%" gradientUnits="objectBoundingBox">
          <stop offset="0%" stop-color={c1} />
          <stop offset="100%" stop-color={c2} />
        </radialGradient>
      {/each}
      <!-- Per-player piece shading gradients -->
      {#each Object.values(gameState.players) as player}
        <linearGradient id={`piece-shade-${player.color.replace('#', '')}`} x1="0%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%"   stop-color="white" stop-opacity="0.35" />
          <stop offset="100%" stop-color="black"  stop-opacity="0.25" />
        </linearGradient>
      {/each}
      <!-- Static metropolis track gradients -->
      <linearGradient id="piece-shade-2e9e4f" x1="0%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%"   stop-color="white" stop-opacity="0.35" />
        <stop offset="100%" stop-color="black"  stop-opacity="0.25" />
      </linearGradient>
      <linearGradient id="piece-shade-f1c232" x1="0%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%"   stop-color="white" stop-opacity="0.35" />
        <stop offset="100%" stop-color="black"  stop-opacity="0.25" />
      </linearGradient>
      <linearGradient id="piece-shade-2f6fe4" x1="0%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%"   stop-color="white" stop-opacity="0.35" />
        <stop offset="100%" stop-color="black"  stop-opacity="0.25" />
      </linearGradient>
    </defs>

    <!-- ── Hexes ── -->
    <g id="hexes">
      {#each CATAN_HEX_COORDS as coord}
        {@const hid = hexId(coord)}
        {@const hex = gameState.board.hexes[hid]}
        {#if hex}
          {@const { x, y } = hexCenter(coord)}
          {@const pts = hexPoints(x, y, HEX_SIZE - 2)}
          {@const isValidHex = targets.validHexes.has(hid)}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <polygon
            points={pts}
            fill={`url(#grad-${hex.terrain})`}
            stroke={isValidHex ? "#ffcc00" : "#3a2a1a"}
            stroke-width={isValidHex ? 4 : 2}
            class={isValidHex ? "valid-hex" : undefined}
            style={isValidHex ? "cursor:pointer" : undefined}
            role={isValidHex ? "button" : undefined}
            tabindex={isValidHex ? 0 : undefined}
            aria-label={isValidHex ? "Move robber here" : undefined}
            onclick={isValidHex ? () => onHexClick(hid) : undefined}
            onkeydown={isValidHex
              ? (event) => onKeyActivate(event, () => onHexClick(hid))
              : undefined}
          />
          <polygon
            points={hexPoints(x, y, HEX_SIZE - 8)}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            stroke-width="1.5"
            style="pointer-events:none"
          />
          <text
            {x}
            y={y - HEX_SIZE * 0.35}
            text-anchor="middle"
            dominant-baseline="middle"
            font-size="28"
          >
            {TERRAIN_ICONS[hex.terrain]}
          </text>
        {/if}
      {/each}
    </g>

    <!-- ── Transient Hex Glows ── -->
    <g id="event-glows">
      {#each activeHexGlows as hid (hid)}
        {@const coord = CATAN_HEX_COORDS.find((c) => hexId(c) === hid)}
        {#if coord}
          {@const { x, y } = hexCenter(coord)}
          <polygon
            points={hexPoints(x, y, HEX_SIZE - 5)}
            class="event-glow"
            fill="none"
            stroke="#ffd54f"
            stroke-width="6"
          />
        {/if}
      {/each}
    </g>

    <!-- ── Number Tokens ── -->
    <g id="numbers">
      {#each CATAN_HEX_COORDS as coord}
        {@const hid = hexId(coord)}
        {@const hex = gameState.board.hexes[hid]}
        {#if hex && hex.number !== null}
          {@const { x, y } = hexCenter(coord)}
          {@const isRed = hex.number === 6 || hex.number === 8}
          {#if hex.hasRobber}
            <g filter="url(#drop-shadow)" aria-label="Robber">
              <!-- body -->
              <ellipse cx={x} cy={y + 8} rx={12} ry={14} fill="#1e1e1e" stroke="#666" stroke-width="2"/>
              <!-- head -->
              <circle cx={x} cy={y - 8} r={8} fill="#1e1e1e" stroke="#666" stroke-width="2"/>
              <!-- hat brim -->
              <ellipse cx={x} cy={y - 14} rx={13} ry={3.5} fill="#2a2a2a" stroke="#666" stroke-width="1.5"/>
              <!-- hat top -->
              <rect x={x - 7} y={y - 26} width="14" height="13" rx="2" fill="#2a2a2a" stroke="#666" stroke-width="1.5"/>
            </g>
          {:else}
            <circle
              cx={x}
              cy={y}
              r="24"
              fill="#f5e6c8"
              stroke="#8b6914"
              stroke-width="1.5"
            />
            <text
              {x}
              y={y + 1}
              text-anchor="middle"
              dominant-baseline="middle"
              font-size="21"
              font-weight="bold"
              fill={isRed ? "#cc2200" : "#2c1a0a"}
            >
              {hex.number}
            </text>
            {#each Array.from({ length: NUMBER_DOTS[hex.number] ?? 0 }, (_, d) => d) as d}
              {@const dots = NUMBER_DOTS[hex.number] ?? 0}
              <circle
                cx={x + (d - (dots - 1) / 2) * NUMBER_DOT_SPACING}
                cy={y + NUMBER_DOT_Y_OFFSET}
                r={NUMBER_DOT_RADIUS}
                fill={isRed ? "#cc2200" : "#2c1a0a"}
              />
            {/each}
          {/if}
        {/if}
      {/each}
    </g>

    <!-- ── Harbors ── -->
    <g id="harbors">
      {#each harborPositions as hp}
        {@const showDetail = harborPopover?.key === hp.key}
        <g
          role="button"
          tabindex="0"
          aria-label={`Harbor ${harborDescription(hp.harbor.type)}, ${harborRateLabel(hp.harbor.type)}`}
          style="cursor:pointer"
          onclick={(event) => {
            toggleHarborDetail(event, hp.key, hp.harbor.type);
          }}
          onkeydown={(event) =>
            onKeyActivate(event, () =>
              toggleHarborDetail(event, hp.key, hp.harbor.type))}
        >
          <line
            x1={hp.p1.x}
            y1={hp.p1.y}
            x2={hp.outerX}
            y2={hp.outerY}
            stroke="#5dade2"
            stroke-width="1.8"
            stroke-dasharray="4 3"
            opacity="0.8"
          />
          <line
            x1={hp.p2.x}
            y1={hp.p2.y}
            x2={hp.outerX}
            y2={hp.outerY}
            stroke="#5dade2"
            stroke-width="1.8"
            stroke-dasharray="4 3"
            opacity="0.8"
          />
          <circle
            cx={hp.outerX}
            cy={hp.outerY}
            r={HARBOR_MARKER_RADIUS}
            fill="#1a5276"
            stroke={showDetail ? "#f8d972" : "#8bd2ff"}
            stroke-width={showDetail ? 3 : 2}
          />
          <text
            x={hp.outerX}
            y={hp.outerY + 1}
            text-anchor="middle"
            dominant-baseline="middle"
            font-size={HARBOR_MARKER_FONT_SIZE}
            fill="#ffffff"
            stroke="#0f2e43"
            stroke-width="1"
            paint-order="stroke"
          >
            {HARBOR_ICONS[hp.harbor.type] ?? "?"}
          </text>
        </g>
      {/each}
    </g>

    <!-- ── Roads ── -->
    <g id="roads">
      {#each Object.entries(gameState.board.edges) as [eid, road]}
        {#if road}
          {@const pts = getEdgePoints(eid as EdgeId)}
          {#if pts}
            {@const color = gameState.players[road.playerId]?.color ?? "#999"}
            {@const casing = roadCasingFor(color)}
            {#if casing}
              <line
                x1={pts[0].x}
                y1={pts[0].y}
                x2={pts[1].x}
                y2={pts[1].y}
                stroke={casing}
                stroke-width={ROAD_STROKE + 4}
                stroke-linecap="square"
              />
            {/if}
            <line
              x1={pts[0].x}
              y1={pts[0].y}
              x2={pts[1].x}
              y2={pts[1].y}
              stroke={color}
              stroke-width={ROAD_STROKE}
              stroke-linecap="square"
            />
          {/if}
        {/if}
      {/each}
    </g>

    <!-- ── Buildings ── -->
    <g id="buildings">
      {#each Object.entries(gameState.board.vertices) as [vid, building]}
        {#if building}
          {@const p = getVertexPixel(vid as VertexId)}
          {#if p}
            {@const color =
              gameState.players[building.playerId]?.color ?? "#999"}
            <g filter="url(#drop-shadow)">
              {#if building.type === "settlement"}
                <g transform={`translate(${p.x} ${p.y}) scale(${SETTLEMENT_BOARD_SCALE}) translate(${-p.x} ${-p.y})`}>
                  <!-- Base -->
                  <rect x={p.x - 11} y={p.y - 5} width="22" height="15" rx="1" fill={color} stroke={pieceStrokeFor(color)} stroke-width="2" />
                  <rect x={p.x - 11} y={p.y - 5} width="22" height="15" rx="1" fill={`url(#piece-shade-${color.replace('#','')})`} />
                  <!-- Roof -->
                  <polygon points={`${p.x},${p.y - 21} ${p.x + 13},${p.y - 5} ${p.x - 13},${p.y - 5}`} fill={color} stroke={pieceStrokeFor(color)} stroke-width="2" />
                  <polygon points={`${p.x},${p.y - 21} ${p.x + 13},${p.y - 5} ${p.x - 13},${p.y - 5}`} fill={`url(#piece-shade-${color.replace('#','')})`} />
                  <!-- Ridge shadow -->
                  <line x1={p.x - 11} y1={p.y - 5} x2={p.x + 11} y2={p.y - 5} stroke="rgba(0,0,0,0.18)" stroke-width="1.2" />
                </g>
              {:else if building.type === "city"}
                <!-- City body: single stepped path (base + left house + tower), no internal seams -->
                <path d={`M ${p.x-15},${p.y+8} L ${p.x+15},${p.y+8} L ${p.x+15},${p.y-21} L ${p.x-2},${p.y-21} L ${p.x-2},${p.y-10} L ${p.x-15},${p.y-10} Z`} fill={color} stroke={pieceStrokeFor(color)} stroke-width="2" stroke-linejoin="round" />
                <path d={`M ${p.x-15},${p.y+8} L ${p.x+15},${p.y+8} L ${p.x+15},${p.y-21} L ${p.x-2},${p.y-21} L ${p.x-2},${p.y-10} L ${p.x-15},${p.y-10} Z`} fill={`url(#piece-shade-${color.replace('#','')})`} />
                <!-- Right tower roof -->
                <polygon points={`${p.x + 6},${p.y - 30} ${p.x + 15},${p.y - 21} ${p.x - 2},${p.y - 21}`} fill={color} stroke={pieceStrokeFor(color)} stroke-width="2" stroke-linejoin="round" />
                <polygon points={`${p.x + 6},${p.y - 30} ${p.x + 15},${p.y - 21} ${p.x - 2},${p.y - 21}`} fill={`url(#piece-shade-${color.replace('#','')})`} />
                <line x1={p.x - 2} y1={p.y - 21} x2={p.x + 15} y2={p.y - 21} stroke="rgba(0,0,0,0.18)" stroke-width="1.2" />
                {#if building.hasWall}
                  <!-- City wall: flat platform below the city, city sits on top -->
                  <rect x={p.x - 18} y={p.y + 8} width="36" height="7" rx="2" fill={color} stroke={pieceStrokeFor(color)} stroke-width="1.5" />
                  <rect x={p.x - 18} y={p.y + 8} width="36" height="7" rx="2" fill={`url(#piece-shade-${color.replace('#','')})`} />
                {/if}
                {#if building.metropolis !== null}
                  <!-- Metropolis H-gate: straddles left wing; bridge at 2/3 pillar height -->
                  {@const mc = EVENT_COLORS[building.metropolis]}
                  {@const metro = metropolisOverlayLayout(p)}
                  <g>
                  <title>Metropolis</title>
                  <rect
                    x={metro.leftShaft.x}
                    y={metro.leftShaft.y}
                    width={metro.leftShaft.width}
                    height={metro.leftShaft.height}
                    fill={mc}
                    stroke="rgba(0,0,0,0.5)"
                    stroke-width="1.65"
                  />
                  <rect
                    x={metro.rightShaft.x}
                    y={metro.rightShaft.y}
                    width={metro.rightShaft.width}
                    height={metro.rightShaft.height}
                    fill={mc}
                    stroke="rgba(0,0,0,0.5)"
                    stroke-width="1.65"
                  />
                  <polygon
                    points={metro.leftRoofPoints}
                    fill={mc}
                    stroke="rgba(0,0,0,0.5)"
                    stroke-width="1.65"
                    stroke-linejoin="round"
                  />
                  <polygon
                    points={metro.rightRoofPoints}
                    fill={mc}
                    stroke="rgba(0,0,0,0.5)"
                    stroke-width="1.65"
                    stroke-linejoin="round"
                  />
                  <rect
                    x={metro.crossbar.x}
                    y={metro.crossbar.y}
                    width={metro.crossbar.width}
                    height={metro.crossbar.height}
                    fill={mc}
                    stroke="rgba(0,0,0,0.5)"
                    stroke-width="1.65"
                  />
                  <rect
                    x={metro.shadeRect.x}
                    y={metro.shadeRect.y}
                    width={metro.shadeRect.width}
                    height={metro.shadeRect.height}
                    fill={`url(#piece-shade-${mc.replace('#','')})`}
                  />
                  </g>
                {/if}
              {/if}
            </g>
          {/if}
        {/if}
      {/each}
    </g>

    <!-- ── Knights ── -->
    <g id="knights">
      {#each Object.entries(gameState.board.knights) as [vid, knight]}
        {#if knight}
          {@const p = getVertexPixel(vid as VertexId)}
          {#if p}
            {@const color = gameState.players[knight.playerId]?.color ?? "#999"}
            {@const fill = knight.active ? color : "#f0ede8"}
            {@const pieceStroke = pieceStrokeFor(color)}
            {@const stroke = knight.active ? pieceStroke : pieceStroke === "#fff" ? color : pieceStroke}
            <g filter="url(#drop-shadow)">
              <title>
                {`${gameState.players[knight.playerId]?.name ?? knight.playerId} level ${knight.strength} knight (${knight.active ? "active" : "inactive"})`}
              </title>
              {#if knight.strength === 1}
                <!-- lv1: single figure -->
                <path d={knightFig(p.x, p.y - 5, 15, 30)} {fill} {stroke} stroke-width="2" />
                {#if knight.active}
                  <path d={knightFig(p.x, p.y - 5, 15, 30)} fill={`url(#piece-shade-${color.replace('#','')})`} />
                {/if}
              {:else if knight.strength === 2}
                <!-- lv2: 2 figures -->
                {#each [p.x - 7, p.x + 7] as cx}
                  <path d={knightFig(cx, p.y - 5, 15, 30)} {fill} {stroke} stroke-width="2" />
                  {#if knight.active}
                    <path d={knightFig(cx, p.y - 5, 15, 30)} fill={`url(#piece-shade-${color.replace('#','')})`} />
                  {/if}
                {/each}
              {:else}
                <!-- lv3: 3 figures -->
                {#each [p.x - 13, p.x, p.x + 13] as cx}
                  <path d={knightFig(cx, p.y - 5, 15, 30)} {fill} {stroke} stroke-width="2" />
                  {#if knight.active}
                    <path d={knightFig(cx, p.y - 5, 15, 30)} fill={`url(#piece-shade-${color.replace('#','')})`} />
                  {/if}
                {/each}
              {/if}
            </g>
          {/if}
        {/if}
      {/each}
    </g>

    <!-- ── Tokens (Merchant) ── -->
    <g id="tokens">
      {#if gameState.board.merchantHex}
        {@const coord = CATAN_HEX_COORDS.find(
          (c) => hexId(c) === gameState.board.merchantHex,
        )}
        {#if coord}
          {@const { x, y } = hexCenter(coord)}
          <text x={x + 20} y={y - 20} font-size="18">🏪</text>
        {/if}
      {/if}
    </g>

    <!-- ── Recent moves by other players (keyed per event so the pulse replays) ── -->
    <g id="recent-moves">
      {#each recentMoves as move (move.id)}
        {#each move.edges as eid (eid)}
          {@const pts = getEdgePoints(eid)}
          {#if pts}
            {@const color = gameState.players[gameState.board.edges[eid]?.playerId ?? ""]?.color ?? "#fff"}
            <!-- Tinted halo, then the road redrawn on top so it keeps its own
                 shape instead of reading as a fatter road. -->
            <g class="recent-move">
              <line
                x1={pts[0].x}
                y1={pts[0].y}
                x2={pts[1].x}
                y2={pts[1].y}
                stroke={pulseTint(color)}
                stroke-width={ROAD_STROKE + 9}
                stroke-linecap="round"
                fill="none"
              />
              {#if roadCasingFor(color)}
                <line
                  x1={pts[0].x}
                  y1={pts[0].y}
                  x2={pts[1].x}
                  y2={pts[1].y}
                  stroke={roadCasingFor(color)}
                  stroke-width={ROAD_STROKE + 4}
                  stroke-linecap="square"
                />
              {/if}
              <line
                x1={pts[0].x}
                y1={pts[0].y}
                x2={pts[1].x}
                y2={pts[1].y}
                stroke={color}
                stroke-width={ROAD_STROKE}
                stroke-linecap="square"
              />
            </g>
          {/if}
        {/each}
        {#each move.vertices as vid (vid)}
          {@const p = getVertexPixel(vid)}
          {#if p}
            {@const owner = gameState.board.vertices[vid]?.playerId ?? gameState.board.knights[vid]?.playerId}
            <circle
              class="recent-move"
              cx={p.x}
              cy={p.y}
              r="22"
              fill="none"
              stroke={pulseTint(gameState.players[owner ?? ""]?.color ?? "#fff")}
              stroke-width="5"
            />
          {/if}
        {/each}
        {#each move.hexes as hid (hid)}
          {@const coord = CATAN_HEX_COORDS.find((c) => hexId(c) === hid)}
          {#if coord}
            {@const { x, y } = hexCenter(coord)}
            <circle class="recent-move" cx={x} cy={y} r="34" fill="none" stroke="#fff" stroke-width="5" />
          {/if}
        {/each}
      {/each}
    </g>

    <!-- ── Valid Targets (rendered last so they appear on top of all pieces) ── -->
    <g id="targets">
      {#each targets.validEdges as eid}
        {@const pts = getEdgePoints(eid)}
        {#if pts}
          <line
            x1={pts[0].x}
            y1={pts[0].y}
            x2={pts[1].x}
            y2={pts[1].y}
            stroke="#ffcc00"
            stroke-width={TARGET_EDGE_CAPTURE_STROKE}
            opacity="0.02"
            stroke-linecap="round"
            style="cursor:pointer"
            role="button"
            tabindex="0"
            aria-label="Select road placement"
            onclick={() => onEdgeClick(eid)}
            onkeydown={(event) => onKeyActivate(event, () => onEdgeClick(eid))}
          />
          <line
            x1={pts[0].x}
            y1={pts[0].y}
            x2={pts[1].x}
            y2={pts[1].y}
            stroke="#ffcc00"
            stroke-width={TARGET_EDGE_VISIBLE_STROKE}
            opacity="0.58"
            stroke-linecap="round"
            style="pointer-events:none"
          />
        {/if}
      {/each}
      {#each targets.validVertices as vid}
        {@const p = getVertexPixel(vid)}
        {#if p}
          <circle
            cx={p.x}
            cy={p.y}
            r={TARGET_VERTEX_RADIUS}
            fill="#ffcc00"
            opacity="0.58"
            stroke="#fff3bf"
            stroke-width="2"
            style="cursor:pointer"
            role="button"
            tabindex="0"
            aria-label="Select board position"
            onclick={() => onVertexClick(vid)}
            onkeydown={(event) =>
              onKeyActivate(event, () => onVertexClick(vid))}
          />
        {/if}
      {/each}
    </g>
  </svg>

  <CatanPopover
    open={!!harborPopover}
    x={harborPopover?.x ?? 0}
    y={harborPopover?.y ?? 0}
    ariaLabel="Close harbor details"
    onClose={closeHarborPopover}
  >
    {#if harborPopover}
      <div class="harbor-popover">
        {harborRateLabel(harborPopover.type)} {harborDescription(harborPopover.type)}
      </div>
    {/if}
  </CatanPopover>
</div>

<style>
  .board-area {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(ellipse at 50% 50%, #1c4272 0%, #193c6a 55%, #153460 100%);
    overflow: hidden;
  }

  .board-svg {
    width: 100%;
    height: 100%;
    max-height: 100%;
    max-width: 100%;
  }

  :global(.valid-hex) {
    cursor: pointer;
  }

  /* Decorative overlays should not block hex hit-testing. */
  .board-svg :global(#hexes text),
  .board-svg :global(#numbers),
  .board-svg :global(#event-glows),
  .board-svg :global(#recent-moves) {
    pointer-events: none;
  }

  /* Pulses three times then fades, so a bot's move is noticeable but brief. */
  .recent-move {
    opacity: 0;
    filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.9));
    animation: recent-move-pulse 0.9s ease-in-out 3;
  }

  @keyframes recent-move-pulse {
    0%,
    100% {
      opacity: 0;
    }
    50% {
      opacity: 0.85;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .recent-move {
      animation: none;
      opacity: 0.6;
    }
  }

  .event-glow {
    filter: drop-shadow(0 0 12px rgba(255, 213, 79, 0.9));
    animation: hex-glow-pulse 1.2s ease-out;
  }

  @keyframes hex-glow-pulse {
    0% {
      opacity: 0;
      stroke-width: 3;
    }
    30% {
      opacity: 1;
      stroke-width: 7;
    }
    100% {
      opacity: 0;
      stroke-width: 4;
    }
  }

  .harbor-popover {
    min-width: 120px;
    border-radius: 8px;
    border: 2px solid #8bd2ff;
    background: rgba(16, 47, 70, 0.96);
    color: #ffffff;
    font-size: 0.88rem;
    font-weight: 700;
    text-align: center;
    padding: 0.36rem 0.52rem;
    white-space: nowrap;
    box-shadow: 0 5px 14px rgba(0, 0, 0, 0.35);
  }

  @media (min-width: calc(var(--catan-compact-max) + 1px)) {
    .board-area {
      flex: 1;
    }
  }
</style>
