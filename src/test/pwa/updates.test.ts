import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SWITCH_TIMEOUT_MS, switchToNewVersion, watchForUpdates } from "../../lib/pwa/updates.js";

class FakeWorker extends EventTarget {
  state: ServiceWorkerState;
  messages: unknown[] = [];
  constructor(state: ServiceWorkerState) {
    super();
    this.state = state;
  }
  postMessage(message: unknown) {
    this.messages.push(message);
  }
  become(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null;
  waiting: FakeWorker | null = null;
  active: FakeWorker | null = null;
  /** A new version starts downloading. */
  find() {
    this.installing = new FakeWorker("installing");
    this.dispatchEvent(new Event("updatefound"));
    return this.installing;
  }
  /** It finished: the browser moves it to `waiting`, then says so. */
  finish(worker: FakeWorker) {
    this.installing = null;
    this.waiting = worker;
    worker.become("installed");
  }
}

function installed() {
  const reg = new FakeRegistration();
  reg.active = new FakeWorker("activated");
  return reg;
}

describe("watchForUpdates", () => {
  it("says nothing while the running version is current", () => {
    const onReady = vi.fn<() => void>();
    watchForUpdates(installed(), onReady);
    expect(onReady).not.toHaveBeenCalled();
  });

  it("speaks up once a new version has fully downloaded, not when it starts", () => {
    const reg = installed();
    const onReady = vi.fn<() => void>();
    watchForUpdates(reg, onReady);
    const worker = reg.find();
    expect(onReady).not.toHaveBeenCalled();
    reg.finish(worker);
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("notices one that was already waiting, or already downloading, when the game opened", () => {
    const waiting = installed();
    waiting.waiting = new FakeWorker("installed");
    const onWaiting = vi.fn<() => void>();
    watchForUpdates(waiting, onWaiting);
    expect(onWaiting).toHaveBeenCalledOnce();

    const downloading = installed();
    const worker = downloading.find();
    const onDownloaded = vi.fn<() => void>();
    watchForUpdates(downloading, onDownloaded);
    downloading.finish(worker);
    expect(onDownloaded).toHaveBeenCalledOnce();
  });

  it("stays quiet when the download fails, and on a first visit, which has nothing to update", () => {
    const failed = installed();
    const onReady = vi.fn<() => void>();
    watchForUpdates(failed, onReady);
    const worker = failed.find();
    failed.installing = null;
    worker.become("redundant");

    const first = new FakeRegistration();
    watchForUpdates(first, onReady);
    first.finish(first.find());
    expect(onReady).not.toHaveBeenCalled();
  });
});

describe("watchForUpdates, when the page on screen came fresh from the network", () => {
  it("skips the version that matches the page, then offers later ones in the same session", () => {
    const reg = installed(); // the worker from before this one saved the whole game
    const onReady = vi.fn<() => void>();
    watchForUpdates(reg, onReady, { pageIsNewest: true });
    reg.finish(reg.find());
    expect(onReady).not.toHaveBeenCalled();
    reg.finish(reg.find());
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("works from a first visit too", () => {
    const reg = new FakeRegistration();
    const own = reg.find();
    const onReady = vi.fn<() => void>();
    watchForUpdates(reg, onReady, { pageIsNewest: true });
    reg.finish(own);
    reg.waiting = null;
    reg.active = own;
    own.become("activated");
    expect(onReady).not.toHaveBeenCalled();
    reg.finish(reg.find());
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("doesn't count a failed download as the page's own version", () => {
    const reg = installed();
    const onReady = vi.fn<() => void>();
    watchForUpdates(reg, onReady, { pageIsNewest: true });
    const failed = reg.find();
    reg.installing = null;
    failed.become("redundant");
    reg.finish(reg.find());
    expect(onReady).not.toHaveBeenCalled();
  });
});

describe("switchToNewVersion", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("tells the waiting version to take over, and reloads once it has", () => {
    const reg = installed();
    const worker = (reg.waiting = new FakeWorker("installed"));
    const reload = vi.fn<() => void>();
    switchToNewVersion(reg, reload);
    expect(worker.messages).toEqual([{ type: "SKIP_WAITING" }]);
    worker.become("activating");
    expect(reload).not.toHaveBeenCalled();
    worker.become("activated");
    vi.advanceTimersByTime(SWITCH_TIMEOUT_MS * 2);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("just reloads when the new version has already taken over", () => {
    const reload = vi.fn<() => void>();
    switchToNewVersion(installed(), reload);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads anyway if the switch gets stuck, so the button never hangs", () => {
    const reg = installed();
    reg.waiting = new FakeWorker("installed");
    const reload = vi.fn<() => void>();
    switchToNewVersion(reg, reload);
    vi.advanceTimersByTime(SWITCH_TIMEOUT_MS);
    expect(reload).toHaveBeenCalledOnce();
  });
});
