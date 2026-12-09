<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import PixelBackground from "./splash/PixelBackground.svelte";
  import QRScanner from "./QRScanner.svelte";
  import { loadCatanProfile, savePlayerName } from "../../lib/catan/profile.js";
  import { createCopiedFlash } from "../../lib/copiedFlash.js";
  import { copyToClipboard } from "../../lib/copyToClipboard.js";
  import { store } from "../../lib/catan/store.svelte.js";
  import { parseRoomCode } from "../../lib/catan/roomCode.js";
  import "../../lib/pwa/installGuide.js";
  import type { InstallGuideElement } from "../../lib/pwa/installGuide.js";
  import { copyText } from "../../lib/pwa/copyText.js";
  import { currentInstallPlatform, isStandalone } from "../../lib/pwa/installPlatform.js";
  import {
    hasSkippedInviteHandoff,
    markInviteHandoffSkipped,
    showsInviteHandoff,
  } from "../../lib/catan/inviteHandoff.js";

  let hostNameInput = $state("Player 1");
  let joinNameInput = $state("");
  let joinCodeInput = $state("");
  let pixelBgEnabled = $state(true);
  let inviteMode = $state(false);
  let showScanner = $state(false);
  let showJoinDiagnostics = $state(false);
  let pasteHint = $state<string | null>(null);
  let diagnosticsCopied = $state(false);
  let joinNameInputEl: HTMLInputElement | undefined = $state();
  /** Issue #12: an invite opened in a phone's browser offers to hand the code to the installed app. */
  let handoff = $state(false);
  let handoffCopied = $state(false);
  let installGuideEl: InstallGuideElement | undefined = $state();
  const onPhoneInBrowser = !isStandalone() && currentInstallPlatform() !== "desktop";

  const diagnosticsCopiedFlash = createCopiedFlash(
    (v) => (diagnosticsCopied = v),
    onDestroy,
  );

  onMount(() => {
    const profile = loadCatanProfile();
    if (profile.playerName) {
      hostNameInput = profile.playerName;
      joinNameInput = profile.playerName;
    }

    const urlRoom = new URLSearchParams(window.location.search).get("room");
    if (urlRoom) {
      joinCodeInput = parseRoomCode(urlRoom) ?? urlRoom;
      inviteMode = true;
      handoff = showsInviteHandoff({
        roomCode: joinCodeInput,
        installed: !onPhoneInBrowser,
        platform: currentInstallPlatform(),
        skipped: hasSkippedInviteHandoff(),
      });
      if (!handoff) tick().then(() => joinNameInputEl?.focus());
    }
  });

  function handleJoinKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      joinExistingGame();
    }
  }

  function joinExistingGame(roomCode = joinCodeInput) {
    savePlayerName(joinNameInput || "Guest");
    showJoinDiagnostics = false;
    store.joinGame(joinNameInput || "Guest", parseRoomCode(roomCode) ?? roomCode);
  }

  function copyDiagnostics() {
    void copyToClipboard(store.getJoinDiagnosticsReport()).then(() =>
      diagnosticsCopiedFlash.flash(),
    );
  }

  /** Got a code from a scan or paste: join right away if we have a name. */
  async function acceptRoomCode(roomCode: string) {
    joinCodeInput = roomCode;
    inviteMode = true;

    if (joinNameInput.trim()) {
      savePlayerName(joinNameInput);
      joinExistingGame(roomCode);
    } else {
      await tick();
      joinNameInputEl?.focus();
    }
  }

  function handleScan(text: string) {
    const roomCode = parseRoomCode(text);
    if (!roomCode) return; // not one of ours — keep scanner open
    showScanner = false;
    void acceptRoomCode(roomCode);
  }

  // Reads an invite (code, link or message text) pasted from another app.
  // iOS shows its own "Paste" confirmation for this call.
  async function pasteAndJoin() {
    pasteHint = null;
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      pasteHint = "Couldn't read the clipboard — type the code instead.";
      return;
    }
    const roomCode = parseRoomCode(text);
    if (!roomCode) {
      pasteHint = "No room code found on the clipboard.";
      return;
    }
    void acceptRoomCode(roomCode);
  }

  function copyInviteCode() {
    void copyText(joinCodeInput).then(() => (handoffCopied = true));
  }

  /** Copy the code first: after installing, the app's Paste invite picks it up. */
  function installThenPaste() {
    copyInviteCode();
    installGuideEl?.open();
  }

  async function continueInBrowser() {
    markInviteHandoffSkipped();
    handoff = false;
    await tick();
    joinNameInputEl?.focus();
  }

  function normalizeTypedCode() {
    const parsed = parseRoomCode(joinCodeInput);
    if (parsed) joinCodeInput = parsed;
  }
</script>

<div class="start-bg" class:pixel={pixelBgEnabled}>
  {#if pixelBgEnabled}<PixelBackground />{/if}
  <div class="start">
    <div class="start-content">
      <h1>Catan: Cities &amp; Knights</h1>
      {#if handoff}
        <div class="start-section invite-section">
          <h2>🤝 You've been invited!</h2>
          <p class="invite-room">Room: <strong>{joinCodeInput}</strong></p>
          <p class="handoff-text">
            Got Catan on your home screen? Invite links always open here in the
            browser, so hand the code over to the app:
          </p>
          <ol class="handoff-steps">
            <li>Copy the room code</li>
            <li>Open <strong>Catan C&amp;K</strong> from your home screen</li>
            <li>Tap <strong>📋 Paste invite</strong></li>
          </ol>
          <button class="btn-primary handoff-copy" onclick={copyInviteCode}>
            {handoffCopied ? "✓ Copied! Now open the app" : `📋 Copy ${joinCodeInput}`}
          </button>
          <div class="join-shortcuts">
            <button class="btn-scan-qr" onclick={installThenPaste}>📲 No app yet? Install it</button>
            <button class="btn-scan-qr" onclick={continueInBrowser}>Continue in browser</button>
          </div>
          <install-guide
            bind:this={installGuideEl}
            app-id="catan"
            app-name="Catan C&K"
            hide-button
            after-install="Then open Catan C&K from your home screen and tap 📋 Paste invite. The room code is already copied."
          ></install-guide>
        </div>
      {:else if inviteMode}
        <div class="start-section invite-section">
          <h2>🤝 You've been invited!</h2>
          <p class="invite-room">Room: <strong>{joinCodeInput}</strong></p>
          <div class="join-row">
            <input
              type="text"
              placeholder="Your name"
              maxlength="16"
              bind:value={joinNameInput}
              bind:this={joinNameInputEl}
              onkeydown={handleJoinKeydown}
            />
            <button
              class="btn-primary"
              onclick={() => joinExistingGame()}
            >
              Join Game
            </button>
          </div>
          {#if onPhoneInBrowser}
            <div class="join-shortcuts">
              <button class="btn-scan-qr" onclick={() => (handoff = true)}>📲 Play in the app instead</button>
            </div>
          {/if}
        </div>
      {:else}
        <div class="start-section">
          <h2>🏰 Host a new game</h2>
          <div class="join-row">
            <input
              type="text"
              placeholder="Your name"
              maxlength="16"
              bind:value={hostNameInput}
            />
            <button
              class="btn-primary"
              onclick={() => {
                savePlayerName(hostNameInput);
                store.hostGame(hostNameInput);
              }}
            >
              Host Game
            </button>
          </div>
        </div>
        <div class="start-section">
          <h2>🤝 Join existing game</h2>
          <div class="join-row">
            <input
              type="text"
              placeholder="Your name"
              maxlength="16"
              bind:value={joinNameInput}
            />
            <input
              type="text"
              class="room-code-input"
              placeholder="Room code"
              autocapitalize="characters"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              bind:value={joinCodeInput}
              onblur={normalizeTypedCode}
              onkeydown={handleJoinKeydown}
            />
            <button
              class="btn-primary"
              onclick={() => joinExistingGame()}
            >
              Join
            </button>
          </div>
          <div class="join-shortcuts">
            <button class="btn-scan-qr" onclick={pasteAndJoin}>📋 Paste invite</button>
            <button
              class="btn-scan-qr"
              onclick={() => (showScanner = !showScanner)}
              aria-pressed={showScanner}
            >{showScanner ? "✕ Close Scanner" : "📷 Scan QR Code"}</button>
          </div>
          {#if pasteHint}
            <p class="paste-hint" aria-live="polite">{pasteHint}</p>
          {/if}
          {#if showScanner}
            <QRScanner onScan={handleScan} />
          {/if}
        </div>
      {/if}
      {#if !inviteMode}
        <div class="install-row">
          <install-guide app-id="catan" app-name="Catan C&K" auto-open></install-guide>
        </div>
      {/if}
      {#if store.lobbyStatus}
        <div class="start-status {store.lobbyStatusKind}" aria-live="polite">{store.lobbyStatus}</div>
      {/if}
      {#if store.lastJoinFailure}
        <div class="diagnostics-card" aria-live="polite">
          <div class="diagnostics-title">Connection details</div>
          <p class="diagnostics-message">{store.lastJoinFailure.message}</p>
          <p class="diagnostics-hint">{store.lastJoinFailure.hint}</p>
          <div class="diagnostics-meta">
            <span>Stage: {store.lastJoinFailure.stage}</span>
            {#if store.lastJoinFailure.errorType}
              <span>PeerJS: {store.lastJoinFailure.errorType}</span>
            {/if}
            {#if typeof store.lastJoinFailure.elapsedMs === "number"}
              <span>{store.lastJoinFailure.elapsedMs}ms</span>
            {/if}
          </div>
          <div class="diagnostics-actions">
            <button class="btn-secondary-small" onclick={() => joinExistingGame()}>Retry</button>
            <button class="btn-secondary-small" onclick={copyDiagnostics}>
              {diagnosticsCopied ? "Copied" : "Copy diagnostics"}
            </button>
            {#if store.connectionEvents.length > 0}
              <button
                class="btn-secondary-small"
                aria-expanded={showJoinDiagnostics}
                onclick={() => (showJoinDiagnostics = !showJoinDiagnostics)}
              >
                {showJoinDiagnostics ? "Hide details" : "Show details"}
              </button>
            {/if}
          </div>
          {#if showJoinDiagnostics}
            <ol class="diagnostics-events">
              {#each store.connectionEvents as event (event.id)}
                <li>
                  <span class="event-status {event.status}">{event.status}</span>
                  <span>{event.stage}</span>
                  <span>{event.message}</span>
                  {#if event.errorType}<span>({event.errorType})</span>{/if}
                </li>
              {/each}
            </ol>
          {/if}
        </div>
      {/if}
      <p class="flavor-text">The island awaits brave settlers…</p>
    </div>
  </div>
  <button
    class="bg-toggle"
    onclick={() => (pixelBgEnabled = !pixelBgEnabled)}
    title={pixelBgEnabled ? "Disable background" : "Enable background"}
  >
    {pixelBgEnabled ? "✦" : "○"}
  </button>
</div>

<style>
  .start-bg {
    position: relative;
    height: 100%;
    min-height: 100%;
    background: #1a3a1a;
    overflow: auto;
  }

  /* Shared install guide (src/lib/pwa), themed like the start screen. */
  .start-bg {
    --install-bg: #16241a;
    --install-fg: #f0e8d0;
    --install-muted: #bdd1bd;
    --install-accent: #f5c842;
    --install-accent-fg: #2a1f07;
    --install-border: #c8b47a;
    --install-glyph-bg: rgba(0, 0, 0, 0.25);
    --install-radius: 0;
    --install-panel-radius: 0;
    --install-panel-border: 3px solid #c8b47a;
    --install-shadow: 4px 4px 0 #0a0a0a;
    --install-title-font: var(--font-display, cursive);
    --install-title-color: #f5c842;
    --install-backdrop: rgba(6, 4, 14, 0.75);
    --install-button-bg: rgba(11, 17, 11, 0.52);
    --install-button-fg: #f5c842;
  }

  .install-row {
    display: flex;
    justify-content: center;
  }

  .install-row :global(.install-guide__button) {
    font-family: var(--font-display, cursive);
    padding: 0.55rem 1.1rem;
  }

  .handoff-text {
    margin: 0.6rem 0 0.4rem;
    font-size: 0.9rem;
    color: #f0e8d0;
  }

  .handoff-steps {
    margin: 0 0 0.8rem 1.3rem;
    padding: 0;
    font-size: 0.9rem;
    color: #f0e8d0;
    line-height: 1.6;
  }

  .handoff-copy {
    width: 100%;
    margin-bottom: 0.6rem;
  }

  .start-bg.pixel {
    background: #06040e;
  }

  .start {
    position: relative;
    z-index: 1;
    min-height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem 1rem;
  }

  .start-content {
    width: min(100%, 420px);
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  .start h1 {
    font-size: clamp(1.5rem, 4vw, 2rem);
    color: #f5c842;
    text-align: center;
    font-family: var(--font-display, cursive);
    letter-spacing: 0.03em;
    text-shadow: 2px 2px 0 rgba(16, 12, 30, 0.95);
    margin-bottom: 1rem;
  }

  .flavor-text {
    text-align: center;
    font-size: 0.95rem;
    color: #bdd1bd;
    font-style: italic;
    margin-top: 4rem;
    text-shadow: 1px 1px 0 rgba(10, 10, 10, 0.7);
  }

  .start h2 {
    font-size: 1.02rem;
    color: #c8b47a;
    margin-bottom: 0.7rem;
    margin-top: 0;
    text-shadow: 1px 1px 0 #2a1f07;
  }

  .start-section {
    background: rgba(11, 17, 11, 0.52);
    border: 3px solid #c8b47a;
    box-shadow:
      inset 0 0 0 1px #5a420e,
      4px 4px 0 #0a0a0a;
    border-radius: 0;
    padding: 1rem;
  }

  .invite-section {
    border-color: #f5c842;
    box-shadow:
      inset 0 0 0 1px #8b6914,
      4px 4px 0 #0a0a0a;
  }

  .invite-room {
    font-size: 0.85rem;
    color: #9cb29c;
    margin: 0 0 0.75rem;
  }

  .invite-room strong {
    color: #f5c842;
    font-family: monospace;
    letter-spacing: 0.04em;
  }

  .join-row {
    display: flex;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .join-row input {
    flex: 1;
    min-width: 120px;
    background: rgba(10, 18, 10, 0.92);
    border: 2px solid #5a6a2a;
    border-radius: 0;
    padding: 0.5rem 0.6rem;
    color: #f0e8d0;
    font-size: 0.9rem;
    outline: none;
  }

  .join-row input:focus {
    border-color: #d4c07f;
    box-shadow: 0 0 0 1px #2f2410;
  }

  .btn-primary {
    background: #8b6914;
    color: #fff7de;
    border: 2px solid #c8b47a;
    border-radius: 0;
    padding: 0.6rem 1.2rem;
    font-size: 0.95rem;
    cursor: pointer;
    font-weight: 600;
    box-shadow: 3px 3px 0 #3a2a04;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    transition: none;
  }

  .btn-primary:hover {
    background: #a07a1a;
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #3a2a04;
  }

  .btn-primary:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #3a2a04;
  }

  .btn-primary:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .btn-secondary-small {
    background: rgba(255, 255, 255, 0.08);
    color: #f0e8d0;
    border: 1px solid #5a6a2a;
    border-radius: 0;
    padding: 0.38rem 0.55rem;
    font-size: 0.76rem;
    cursor: pointer;
  }

  .btn-secondary-small:hover {
    border-color: #c8b47a;
    background: rgba(200, 180, 122, 0.12);
  }

  @media (prefers-reduced-motion: reduce) {
    .btn-primary { transition: none; }
    .btn-primary:hover { transform: none; box-shadow: none; }
  }

  .start-status {
    text-align: center;
    font-size: 0.9rem;
    color: #c8b47a;
    min-height: 1.2em;
    text-shadow: 1px 1px 0 #111;
  }

  .start-status.error {
    color: #e74c3c;
  }

  .diagnostics-card {
    background: rgba(20, 10, 10, 0.72);
    border: 2px solid #7a1e1e;
    box-shadow:
      inset 0 0 0 1px #3a120f,
      3px 3px 0 #0a0a0a;
    padding: 0.8rem;
    font-size: 0.82rem;
  }

  .diagnostics-title {
    color: #f0c0b8;
    font-weight: 700;
    margin-bottom: 0.35rem;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  .diagnostics-message {
    color: #ffd6d0;
    font-weight: 700;
    margin: 0 0 0.35rem;
  }

  .diagnostics-hint {
    color: #e0b8ae;
    line-height: 1.35;
    margin: 0 0 0.5rem;
  }

  .diagnostics-meta,
  .diagnostics-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
  }

  .diagnostics-meta {
    color: #bfa6a1;
    font-family: monospace;
    font-size: 0.72rem;
    margin-bottom: 0.55rem;
  }

  .diagnostics-events {
    margin: 0.65rem 0 0;
    padding-left: 1.1rem;
    color: #d9c8c4;
    font-size: 0.72rem;
    line-height: 1.35;
  }

  .diagnostics-events li {
    margin-bottom: 0.25rem;
  }

  .event-status {
    font-family: monospace;
    margin-right: 0.35rem;
  }

  .event-status.error {
    color: #ff9d8f;
  }

  .event-status.success {
    color: #9fe09f;
  }

  .bg-toggle {
    position: absolute;
    z-index: 2;
    bottom: 0.75rem;
    right: 0.75rem;
    background: rgba(11, 17, 11, 0.7);
    border: 1px solid #5a420e;
    color: #c8b47a;
    font-size: 0.75rem;
    width: 1.8rem;
    height: 1.8rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.5;
    transition: opacity 0.15s;
  }

  .bg-toggle:hover {
    opacity: 1;
  }

  .btn-scan-qr {
    margin-top: 0.5rem;
    background: transparent;
    color: #c8b47a;
    border: 1px solid #5a6a2a;
    border-radius: 0;
    padding: 0.4rem 0.8rem;
    font-size: 0.82rem;
    cursor: pointer;
    letter-spacing: 0.02em;
  }

  .join-shortcuts {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .paste-hint {
    margin: 0.4rem 0 0;
    font-size: 0.8rem;
    color: #c8b47a;
  }

  .room-code-input {
    text-transform: uppercase;
    letter-spacing: 0.15em;
  }

  .room-code-input::placeholder {
    text-transform: none;
    letter-spacing: normal;
  }

  .btn-scan-qr:hover {
    background: rgba(200, 180, 122, 0.12);
    border-color: #c8b47a;
  }

  .btn-scan-qr[aria-pressed="true"] {
    border-color: #f5c842;
    color: #f5c842;
  }

  @media (max-width: 420px) {
    .btn-primary {
      width: 100%;
    }
  }
</style>
