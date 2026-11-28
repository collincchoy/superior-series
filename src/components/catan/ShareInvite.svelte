<script lang="ts">
  import { onDestroy } from "svelte";
  import { createCopiedFlash } from "../../lib/copiedFlash.js";
  import { copyToClipboard } from "../../lib/copyToClipboard.js";
  import { joinUrlFor, shareInviteText } from "../../lib/catan/roomCode.js";

  interface Props {
    roomCode: string;
  }
  let { roomCode }: Props = $props();

  let copied = $state(false);
  const copiedFlash = createCopiedFlash((v) => (copied = v), onDestroy);

  // Native share sheet (iMessage etc.) where available; otherwise copy the
  // invite text. The text leads with the code so the joiner can paste it into
  // the installed app — links open in the browser, not the home-screen app.
  async function shareInvite() {
    const text = shareInviteText(roomCode, joinUrlFor(roomCode, window.location));
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
      }
    }
    await copyToClipboard(text);
    copiedFlash.flash();
  }
</script>

<button class="btn-secondary" onclick={shareInvite}>
  {copied ? "Copied invite" : "Share invite"}
</button>

<style>
  .btn-secondary {
    background: rgba(255, 255, 255, 0.1);
    color: #f0e8d0;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 6px;
    padding: 0.4rem 0.8rem;
    font-size: 0.85rem;
    cursor: pointer;
    white-space: nowrap;
    transition: transform 120ms ease, background 120ms ease;
  }

  .btn-secondary:hover {
    background: rgba(255, 255, 255, 0.15);
    transform: translateY(-1px);
  }

  .btn-secondary:active {
    transform: translateY(0) scale(0.97);
  }

  @media (prefers-reduced-motion: reduce) {
    .btn-secondary { transition: none; }
    .btn-secondary:hover { transform: none; }
  }
</style>
