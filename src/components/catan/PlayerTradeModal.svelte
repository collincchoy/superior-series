<script lang="ts">
  import type { GameState, PlayerId, Resources } from "../../lib/catan/types.js";
  import { RESOURCE_KEYS, totalCards } from "../../lib/catan/types.js";
  import { store } from "../../lib/catan/store.svelte.js";
  import Modal from "./Modal.svelte";
  import ResourceHandPicker from "./ResourceHandPicker.svelte";
  import ResourcePill from "./ResourcePill.svelte";
  import PlayerChipBar from "./PlayerChipBar.svelte";
  import ResourceKeyTapRow from "./ResourceKeyTapRow.svelte";
  import { onDestroy } from "svelte";
  import { tradeRevealDelays } from "../../lib/catan/botPacing.js";

  let {
    gameState,
    localPid,
    openInitiate = $bindable(false),
  }: {
    gameState: GameState;
    localPid: PlayerId;
    openInitiate: boolean;
  } = $props();

  let pendingOffer = $derived(gameState.pendingTradeOffer);
  let isResponding = $derived(pendingOffer?.targetPids.includes(localPid) ?? false);
  let isConfirming = $derived(
    pendingOffer?.initiatorPid === localPid && !isResponding,
  );
  // The host answers for all bots in one tick. Show each bot's answer a beat
  // apart (random order) so the list doesn't snap; humans show immediately.
  let revealedPids = $state(new Set<PlayerId>());
  const revealTimers = new Map<PlayerId, ReturnType<typeof setTimeout>>();

  function clearRevealTimers() {
    for (const t of revealTimers.values()) clearTimeout(t);
    revealTimers.clear();
  }

  $effect(() => {
    if (!pendingOffer) {
      clearRevealTimers();
      if (revealedPids.size > 0) revealedPids = new Set();
      return;
    }
    const answered = [...pendingOffer.willingPids, ...pendingOffer.declinedPids];
    const fresh = answered.filter(
      (pid) => !revealedPids.has(pid) && !revealTimers.has(pid),
    );
    if (fresh.length === 0) return;
    const humans = fresh.filter((pid) => !gameState.players[pid]?.isBot);
    if (humans.length > 0) revealedPids = new Set([...revealedPids, ...humans]);
    const bots = fresh
      .filter((pid) => gameState.players[pid]?.isBot)
      .sort(() => Math.random() - 0.5);
    tradeRevealDelays(bots.length).forEach((delay, i) => {
      const pid = bots[i]!;
      revealTimers.set(
        pid,
        setTimeout(() => {
          revealTimers.delete(pid);
          revealedPids = new Set([...revealedPids, pid]);
        }, delay),
      );
    });
  });

  onDestroy(clearRevealTimers);

  // Everyone the offer went to, in seat order, with their (revealed) answer.
  let respondents = $derived.by(() => {
    if (!pendingOffer) return [];
    const { willingPids, declinedPids, targetPids } = pendingOffer;
    return gameState.playerOrder.flatMap((pid) =>
      !revealedPids.has(pid) &&
      (willingPids.includes(pid) || declinedPids.includes(pid) || targetPids.includes(pid))
        ? [{ pid, status: "waiting" as const }]
        : willingPids.includes(pid)
          ? [{ pid, status: "accepted" as const }]
          : declinedPids.includes(pid)
            ? [{ pid, status: "declined" as const }]
            : [],
    );
  });
  let waitingCount = $derived(
    respondents.filter((r) => r.status === "waiting").length,
  );
  let allAnswered = $derived(!!pendingOffer && waitingCount === 0);

  // ── Initiate mode state ────────────────────────────────────────────────────
  let selectedTargetPids = $state(new Set<PlayerId>());
  let give = $state<Partial<Resources>>({});
  let want = $state<Partial<Resources>>({});

  let me = $derived(gameState.players[localPid]!);
  let otherPlayers = $derived(
    gameState.playerOrder
      .filter((pid) => pid !== localPid)
      .map((pid) => gameState.players[pid])
      .filter(Boolean),
  );

  let giveTotal = $derived(totalCards(give));
  let wantTotal = $derived(totalCards(want));
  let canSendOffer = $derived(
    selectedTargetPids.size > 0 && giveTotal > 0 && wantTotal > 0,
  );

  // ── Responder affordability ────────────────────────────────────────────────
  let canAfford = $derived.by(() => {
    if (!pendingOffer) return false;
    for (const [k, v] of Object.entries(pendingOffer.want)) {
      if ((me.resources[k as keyof Resources] ?? 0) < (v ?? 0)) return false;
    }
    return true;
  });

  // ── Reset state when modal opens — default all players selected ───────────
  $effect(() => {
    if (openInitiate) {
      selectedTargetPids = new Set(otherPlayers.map((p) => p!.id));
      give = {};
      want = {};
    }
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  function adjustGive(k: keyof Resources, dir: number) {
    const cur = give[k] ?? 0;
    const have = me.resources[k] ?? 0;
    if (dir > 0 && cur >= have) return;
    if (dir < 0 && cur <= 0) return;
    const next = cur + dir;
    if (next <= 0) {
      const { [k]: _, ...rest } = give;
      give = rest;
    } else {
      give = { ...give, [k]: next };
    }
  }

  function adjustWant(k: keyof Resources, dir: number) {
    const cur = want[k] ?? 0;
    if (dir < 0 && cur <= 0) return;
    const next = cur + dir;
    if (next <= 0) {
      const { [k]: _, ...rest } = want;
      want = rest;
    } else {
      want = { ...want, [k]: next };
    }
  }

  function sendOffer() {
    if (!canSendOffer) return;
    store.sendAction({
      type: "TRADE_OFFER",
      from: localPid,
      to: [...selectedTargetPids],
      offer: give,
      want,
    });
    openInitiate = false;
  }

  function confirmOffer(to: PlayerId) {
    if (!pendingOffer) return;
    store.sendAction({ type: "TRADE_CONFIRM", from: localPid, to });
  }

  function cancelOffer() {
    if (!pendingOffer) return;
    store.sendAction({ type: "TRADE_CANCEL", from: localPid, to: localPid });
  }

  function acceptOffer() {
    if (!pendingOffer) return;
    store.sendAction({
      type: "TRADE_ACCEPT",
      from: pendingOffer.initiatorPid,
      to: localPid,
    });
  }

  function rejectOffer() {
    if (!pendingOffer) return;
    store.sendAction({
      type: "TRADE_REJECT",
      from: pendingOffer.initiatorPid,
      to: localPid,
    });
  }
</script>

{#if isResponding && pendingOffer}
  <!-- ── Response Mode ─────────────────────────────────────────────────────── -->
  <Modal open={true} title="🤝 Trade Offer!" closeable={false}>
    {@const initiator = gameState.players[pendingOffer.initiatorPid]}
    <div class="responder-body">
      <p class="offer-from">
        <span class="player-dot" style="background:{initiator?.color}"></span>
        <strong>{initiator?.name}</strong> wants to trade with you!
      </p>

      <div class="trade-summary">
        <div class="trade-side">
          <div class="pane-title">They give you:</div>
          <div class="pill-row">
            {#each RESOURCE_KEYS as k}
              {#if (pendingOffer.offer[k] ?? 0) > 0}
                <ResourcePill resource={k} count={pendingOffer.offer[k]!} />
              {/if}
            {/each}
          </div>
        </div>
        <div class="trade-arrow">⇄</div>
        <div class="trade-side">
          <div class="pane-title">You give them:</div>
          <div class="pill-row">
            {#each RESOURCE_KEYS as k}
              {#if (pendingOffer.want[k] ?? 0) > 0}
                <ResourcePill
                  resource={k}
                  count={pendingOffer.want[k]!}
                  muted={!canAfford && (me.resources[k] ?? 0) < (pendingOffer.want[k] ?? 0)}
                />
              {/if}
            {/each}
          </div>
        </div>
      </div>

      {#if !canAfford}
        <p class="afford-warn">⚠️ You don't have enough cards to accept.</p>
      {/if}

      <div class="respond-btns">
        <button class="btn-reject" onclick={rejectOffer}>✗ Decline</button>
        <button class="btn-accept" onclick={acceptOffer} disabled={!canAfford}>
          ✓ Accept
        </button>
      </div>
    </div>
  </Modal>
{:else if isConfirming && pendingOffer}
  <!-- ── Confirming Mode (initiator waits for/picks a trading partner) ─────── -->
  <Modal open={true} title="🤝 Trade Offer Sent" closeable={false}>
    <div class="responder-body">
      <div class="trade-summary">
        <div class="trade-side">
          <div class="pane-title">You offer:</div>
          <div class="pill-row">
            {#each RESOURCE_KEYS as k}
              {#if (pendingOffer.offer[k] ?? 0) > 0}
                <ResourcePill resource={k} count={pendingOffer.offer[k]!} />
              {/if}
            {/each}
          </div>
        </div>
        <div class="trade-arrow">⇄</div>
        <div class="trade-side">
          <div class="pane-title">You want:</div>
          <div class="pill-row">
            {#each RESOURCE_KEYS as k}
              {#if (pendingOffer.want[k] ?? 0) > 0}
                <ResourcePill resource={k} count={pendingOffer.want[k]!} />
              {/if}
            {/each}
          </div>
        </div>
      </div>

      <!-- One row per target in seat order, so rows never jump around as
           answers arrive. Accepted rows become the partner buttons, but only
           once everyone has answered, so instant bot accepts can't be picked
           before humans respond. -->
      <div class="response-list">
        {#each respondents as { pid, status } (pid)}
          {@const p = gameState.players[pid]}
          {@const pickable = allAnswered && status === "accepted"}
          <button
            class="response-row {status}"
            class:pickable
            disabled={!pickable}
            onclick={() => confirmOffer(pid)}
          >
            <span class="player-dot" style="background:{p?.color}"></span>
            <span class="response-name">{p?.name}</span>
            {#key status}
              <span class="response-status" class:answered={status !== "waiting"}>
                {#if pickable}
                  Trade ›
                {:else if status === "accepted"}
                  ✓ Accepted
                {:else if status === "declined"}
                  ✗ Declined
                {:else}
                  ⏳ Thinking…
                {/if}
              </span>
            {/key}
          </button>
        {/each}
      </div>

      {#if !allAnswered}
        <p class="waiting-note">
          Waiting for {waitingCount} more player{waitingCount > 1 ? "s" : ""}…
        </p>
      {:else if pendingOffer.willingPids.length > 0}
        <p class="waiting-note">Pick who to trade with.</p>
      {:else}
        <p class="waiting-note">Nobody accepted the offer.</p>
      {/if}

      <div class="respond-btns">
        <button class="btn-reject" onclick={cancelOffer}>
          {allAnswered && pendingOffer.willingPids.length === 0
            ? "Close"
            : "✗ Cancel Offer"}
        </button>
      </div>
    </div>
  </Modal>
{:else if openInitiate}
  <!-- ── Initiate Mode ──────────────────────────────────────────────────────── -->
  <Modal bind:open={openInitiate} title="🤝 Propose a Trade" closeOnBackdrop>
    <!-- Player multi-select (default: all) -->
    <div class="section">
      <div class="field-label">Trade with:</div>
      <PlayerChipBar
        mode="multi"
        playerIds={otherPlayers.map((p) => p!.id)}
        {gameState}
        bind:selectedMulti={selectedTargetPids}
      />
    </div>

    <!-- 4-panel 2×2 grid -->
    <div class="trade-grid">
      <!-- Left column: resource type picker → You want -->
      <div class="grid-col">
        <div class="pane-box">
          <div class="pane-title">Ask for</div>
          <ResourceKeyTapRow
            keys={[...RESOURCE_KEYS]}
            onTap={(k) => adjustWant(k, 1)}
          />
        </div>
        <div class="pane-box">
          <div class="pane-title">You want</div>
          <div class="pill-grid">
            {#each RESOURCE_KEYS as k}
              {#if (want[k] ?? 0) > 0}
                <button
                  type="button"
                  class="pill-btn"
                  onclick={() => adjustWant(k, -1)}
                  aria-label="Remove {k}"
                >
                  <ResourcePill resource={k} count={want[k]!} />
                </button>
              {/if}
            {/each}
            {#if wantTotal === 0}
              <span class="empty">Nothing yet.</span>
            {/if}
          </div>
        </div>
      </div>

      <!-- Right column: Your offer ← Your hand (ResourceHandPicker) -->
      <div class="grid-col">
        <ResourceHandPicker
          selectedLabel="Your offer"
          handLabel="Your hand"
          selected={give}
          hand={me.resources}
          onAdjust={(k, dir) => adjustGive(k, dir)}
        />
      </div>
    </div>

    <div class="actions">
      <button class="btn-primary" onclick={sendOffer} disabled={!canSendOffer}>
        Send Offer
      </button>
    </div>
  </Modal>
{/if}

<style>
  .section {
    margin-bottom: 0.75rem;
  }

  .field-label {
    display: block;
    font-size: 0.8rem;
    color: #c8b47a;
    margin-bottom: 0.35rem;
  }

  .trade-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  @media (max-width: 380px) {
    .trade-grid {
      grid-template-columns: 1fr;
    }
  }

  .grid-col {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    min-width: 0;
  }

  .pane-box {
    border: 1px solid rgba(109, 191, 109, 0.24);
    border-radius: 10px;
    padding: 0.45rem;
    background: rgba(7, 30, 10, 0.5);
  }

  .pane-title {
    font-size: 0.73rem;
    text-transform: uppercase;
    color: #c8b47a;
    margin-bottom: 0.35rem;
    letter-spacing: 0.03em;
  }

  .pill-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    min-height: 2.4rem;
    align-content: flex-start;
  }

  .pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 10px;
    padding: 0.16rem 0.2rem;
    background: rgba(55, 20, 20, 0.3);
    cursor: pointer;
    min-height: 42px;
    transition: filter 120ms ease;
  }

  .pill-btn:hover {
    filter: brightness(1.07);
  }

  .pill-btn:active {
    transform: scale(0.98);
  }

  .empty {
    color: #a0b0a0;
    font-size: 0.8rem;
    align-self: center;
  }

  /* ── Actions ── */
  .actions {
    display: flex;
    gap: 0.5rem;
  }

  .btn-primary {
    flex: 1;
    background: #8b6914;
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 0.6rem 1.2rem;
    min-height: 44px;
    font-size: 0.95rem;
    cursor: pointer;
    font-weight: 600;
    transition: background 100ms ease;
  }

  .btn-primary:hover:not(:disabled) {
    background: #a07820;
  }

  .btn-primary:disabled {
    opacity: 0.4;
    cursor: default;
  }

  /* ── Responder mode ── */
  .responder-body {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .offer-from {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.9rem;
  }

  .trade-summary {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
    padding: 0.7rem;
  }

  .trade-side {
    flex: 1;
    min-width: 0;
  }

  .pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .trade-arrow {
    font-size: 1.2rem;
    color: #f5c842;
    flex-shrink: 0;
    padding-top: 1.2rem;
  }

  .afford-warn {
    margin: 0;
    font-size: 0.8rem;
    color: #e07070;
  }

  .respond-btns {
    display: flex;
    gap: 0.5rem;
  }

  .btn-reject {
    flex: 1;
    background: #5e1e1e;
    color: #f0e8d0;
    border: 1px solid #8b3030;
    border-radius: 6px;
    padding: 0.6rem 1rem;
    min-height: 44px;
    font-size: 0.9rem;
    cursor: pointer;
    font-weight: 600;
    transition: background 100ms ease;
  }

  .btn-reject:hover {
    background: #7a2424;
  }

  .btn-accept {
    flex: 1;
    background: #2a5e1e;
    color: #f0e8d0;
    border: 1px solid #4a9e3e;
    border-radius: 6px;
    padding: 0.6rem 1rem;
    min-height: 44px;
    font-size: 0.9rem;
    cursor: pointer;
    font-weight: 600;
    transition: background 100ms ease;
  }

  .btn-accept:hover:not(:disabled) {
    background: #3a7e28;
  }

  .btn-accept:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .player-dot {
    display: inline-block;
    flex-shrink: 0;
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    border: 1px solid rgba(0, 0, 0, 0.4);
    vertical-align: middle;
  }

  /* ── Confirming mode ── */
  .response-list {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .response-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    min-height: 44px;
    padding: 0.45rem 0.85rem;
    border-radius: 6px;
    border: 1px solid rgba(240, 232, 208, 0.12);
    background: rgba(255, 255, 255, 0.03);
    color: #f0e8d0;
    font-size: 0.9rem;
    text-align: left;
  }

  .response-row:disabled {
    cursor: default;
  }

  .response-name {
    flex: 1;
  }

  .response-status.answered {
    animation: answer-pop 220ms ease-out;
  }

  @keyframes answer-pop {
    from {
      opacity: 0;
      transform: scale(0.85);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .response-status.answered {
      animation: none;
    }
  }

  .response-row.accepted .response-status {
    color: #7fd46a;
  }

  .response-row.declined {
    opacity: 0.5;
  }

  .response-row.declined .response-status {
    color: #e08a7a;
  }

  .response-row.waiting .response-status {
    color: #a0b0a0;
  }

  .response-row.pickable {
    background: #2a5e1e;
    border-color: #4a9e3e;
    font-weight: 600;
    cursor: pointer;
    transition: background 100ms ease;
  }

  .response-row.pickable .response-status {
    color: #f0e8d0;
  }

  .response-row.pickable:hover {
    background: #3a7e28;
  }

  .waiting-note {
    margin: 0;
    font-size: 0.82rem;
    color: #a0b0a0;
  }

  @media (prefers-reduced-motion: reduce) {
    .pill-btn {
      transition: none;
    }
    .pill-btn:hover,
    .pill-btn:active {
      filter: none;
      transform: none;
    }
  }
</style>
