/**
 * Noticing a new version of a game and switching to it. The new worker must
 * wait by itself (no skipWaiting) and take over on a SKIP_WAITING message, as
 * Workbox's workers do. Typed structurally so tests can pass fakes.
 */
interface UpdateWorker {
  readonly state: ServiceWorkerState;
  postMessage(message: unknown): void;
  addEventListener(type: "statechange", fn: () => void): void;
}

export interface UpdateRegistration {
  readonly installing: UpdateWorker | null;
  readonly waiting: UpdateWorker | null;
  readonly active: UpdateWorker | null;
  addEventListener(type: "updatefound", fn: () => void): void;
}

/** If the switch hasn't happened by now, reload anyway: the prompt comes back if it's still needed. */
export const SWITCH_TIMEOUT_MS = 5000;

export interface WatchOptions {
  /** The page came fresh from the network, not a saved copy: the first version to download is the one already on screen. */
  pageIsNewest?: boolean;
}

/** Calls `onReady` whenever a new version has fully downloaded and is waiting to take over. */
export function watchForUpdates(reg: UpdateRegistration, onReady: () => void, options: WatchOptions = {}): void {
  let skipOwn = options.pageIsNewest === true;
  const downloaded = () => {
    if (skipOwn) {
      skipOwn = false;
      return;
    }
    // With nothing active this is a first visit: the game on screen is already this version.
    if (reg.waiting && reg.active) onReady();
  };
  const follow = () => {
    const worker = reg.installing;
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed") downloaded();
    });
  };
  if (reg.waiting) downloaded();
  follow();
  reg.addEventListener("updatefound", follow);
}

/** Switches to the waiting version, then reloads once into it. */
export function switchToNewVersion(reg: UpdateRegistration, reload: () => void): void {
  const worker = reg.waiting;
  // It already took over (say, from another tab): this page just needs to load it.
  if (!worker) {
    reload();
    return;
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    reload();
  };
  worker.addEventListener("statechange", () => {
    if (worker.state === "activated") finish();
  });
  setTimeout(finish, SWITCH_TIMEOUT_MS);
  worker.postMessage({ type: "SKIP_WAITING" });
}
