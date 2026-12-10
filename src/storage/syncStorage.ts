import type { PersistStorage, StorageValue } from "zustand/middleware";
import { type AppData, parseAppData, serializeAppData } from "./appData.ts";
import { loadAppData, saveAppData } from "./drive.ts";

export const LOCAL_COPY_KEY = "polyglot-data";
// Set while the local copy holds changes that Drive does not have yet: at start, the local copy
// then wins over Drive.
const UNSYNCED_KEY = "polyglot-unsynced";
const OWNER_KEY = "polyglot-owner";
// Waits for the end of a burst of changes, so a review session does not write Drive once per card.
const PUSH_DELAY_MS = 2000;

let pushTimer: ReturnType<typeof setTimeout> | undefined;
let pushQueue = Promise.resolve();

export const syncStorage: PersistStorage<AppData> = {
  getItem: async () => {
    const local = readLocalCopy();
    if (isUnsynced() && local !== undefined) {
      schedulePush(0);
      return { state: local };
    }
    try {
      const remote = await loadAppData();
      window.localStorage.setItem(LOCAL_COPY_KEY, serializeAppData(remote));
      return { state: remote };
    } catch (error) {
      // With no local copy, there is no true data to start from. A start from the default data
      // would let the next change erase the Drive file.
      if (local === undefined) {
        throw error;
      }
      return { state: local };
    }
  },
  setItem: (_name: string, value: Readonly<StorageValue<AppData>>) => {
    window.localStorage.setItem(LOCAL_COPY_KEY, serializeAppData(value.state));
    window.localStorage.setItem(UNSYNCED_KEY, "true");
    schedulePush(PUSH_DELAY_MS);
  },
  removeItem: () => {
    window.localStorage.removeItem(LOCAL_COPY_KEY);
    window.localStorage.removeItem(UNSYNCED_KEY);
  },
};

// The local copy belongs to one Google account. Another account must not send it to its own Drive.
export function claimLocalCopy(userId: string): void {
  if (window.localStorage.getItem(OWNER_KEY) !== userId) {
    window.localStorage.removeItem(LOCAL_COPY_KEY);
    window.localStorage.removeItem(UNSYNCED_KEY);
    window.localStorage.setItem(OWNER_KEY, userId);
  }
}

window.addEventListener("online", () => {
  if (isUnsynced()) {
    schedulePush(0);
  }
});

function isUnsynced(): boolean {
  return window.localStorage.getItem(UNSYNCED_KEY) !== null;
}

function readLocalCopy(): AppData | undefined {
  const text = window.localStorage.getItem(LOCAL_COPY_KEY);
  return text === null ? undefined : parseAppData(text);
}

function schedulePush(delayMs: number): void {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushQueue = pushQueue.then(push);
  }, delayMs);
}

async function push(): Promise<void> {
  const text = window.localStorage.getItem(LOCAL_COPY_KEY);
  const data = text === null ? undefined : parseAppData(text);
  if (data === undefined) {
    return;
  }
  try {
    await saveAppData(data);
  } catch {
    return;
  }
  if (window.localStorage.getItem(LOCAL_COPY_KEY) === text) {
    window.localStorage.removeItem(UNSYNCED_KEY);
  }
}
