import type { PersistStorage, StorageValue } from "zustand/middleware";
import { getAccessToken } from "../auth/auth.ts";
import { type AppData, parseAppData, serializeAppData } from "./appData.ts";
import { loadAppData, saveAppData } from "./drive.ts";

const LOCAL_COPY_KEY = "polyglot-data";
// Set while the local copy holds changes that Drive does not have yet: at start, the local copy
// then wins over Drive.
const UNSYNCED_KEY = "polyglot-unsynced";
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
      const remote = await loadAppData(await getAccessToken());
      window.localStorage.setItem(LOCAL_COPY_KEY, serializeAppData(remote));
      return { state: remote };
    } catch {
      return local === undefined ? null : { state: local };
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
    await saveAppData(await getAccessToken(), data);
  } catch {
    return;
  }
  if (window.localStorage.getItem(LOCAL_COPY_KEY) === text) {
    window.localStorage.removeItem(UNSYNCED_KEY);
  }
}
