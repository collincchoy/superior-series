<script lang="ts">
  import type { GameState, PlayerId } from "../../lib/catan/types.js";
  import { store } from "../../lib/catan/store.svelte.js";
  import Modal from "./Modal.svelte";
  import ProgressCardButton from "./ProgressCardButton.svelte";
  import ProgressCardInfoView from "./ProgressCardInfoView.svelte";

  let { gameState, localPid }: { gameState: GameState; localPid: PlayerId } = $props();

  // Step 2 of Espionage. The target was locked in when the card was played,
  // so this modal can't be closed or sent back to target selection.
  let pending = $derived(gameState.pendingEspionage);
  let open = $derived(pending?.pid === localPid);
  let target = $derived(pending ? gameState.players[pending.targetPid] : undefined);
  let stealable = $derived((target?.progressCards ?? []).filter((c) => !c.isVP));

  let pickedIdx = $state<number | null>(null);
  let picked = $derived(pickedIdx !== null ? stealable[pickedIdx] : undefined);

  $effect(() => {
    if (!open) pickedIdx = null;
  });

  function steal() {
    if (pickedIdx === null) return;
    store.sendAction({ type: "PROGRESS_ESPIONAGE_STEAL", pid: localPid, cardIndex: pickedIdx });
  }
</script>

{#if open && target}
  <Modal {open} title="Espionage" closeable={false} closeOnBackdrop={false}>
    <p class="hint">
      {target.name}'s progress cards. Tap one to read it, then steal it.
    </p>
    <div class="card-grid">
      {#each stealable as c, i (i)}
        <ProgressCardButton
          name={c.name}
          track={c.track}
          comfortable
          previewing={pickedIdx === i}
          onclick={() => (pickedIdx = i)}
        />
      {/each}
    </div>
    {#if picked}
      <div class="card-preview" aria-live="polite">
        <ProgressCardInfoView card={picked} />
      </div>
    {/if}
    <button type="button" class="btn-steal" disabled={!picked} onclick={steal}>
      {picked ? "Steal this card" : "Pick a card to steal"}
    </button>
  </Modal>
{/if}

<style>
  .card-grid :global(.prog-card-btn.previewing) {
    outline: 2px solid #6eb5d9;
    box-shadow: 0 0 0 2px rgba(110, 181, 217, 0.45);
  }

  .hint {
    margin: 0 0 0.65rem;
    font-size: 0.82rem;
    color: #c8b47a;
  }

  .card-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    margin-bottom: 0.75rem;
  }

  .card-preview {
    max-height: 12rem;
    overflow-y: auto;
    border: 2px solid rgba(212, 175, 55, 0.35);
    border-radius: 8px;
    padding: 0.65rem 0.75rem;
    margin-bottom: 0.75rem;
    background: rgba(212, 175, 55, 0.06);
  }

  .btn-steal {
    width: 100%;
    min-height: 44px;
    padding: 0.7rem 1.35rem;
    font-size: 1rem;
    font-weight: 700;
    cursor: pointer;
    border: 1px solid #6dbf6d;
    border-radius: 7px;
    background: #3a5e1e;
    color: #f5c842;
  }

  .btn-steal:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
