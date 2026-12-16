import type { PersistStorage, StorageValue } from "zustand/middleware";
import { errorMessage } from "../errors.ts";
import { type AppData, DEFAULT_APP_DATA, parseAppData, serializeAppData } from "./appData.ts";
import { syncWithDrive } from "./drive.ts";

export const LOCAL_COPY_KEY = "polyglot-data";
const OWNER_KEY = "polyglot-owner";
// Waits for the end of a burst of changes, so a review session does not sync once per card.
const SYNC_DELAY_MS = 2000;

/**
 * Keeps a local copy, and syncs it with Drive at start, after each change, when the user comes back
 * to the app and when the browser goes back online. `onSynced` receives the result of each later
 * sync, which can hold changes from other devices.
 */
export function createSyncStorage(onSynced: (data: AppData) => void): PersistStorage<AppData> {
  const scheduleSync = createSyncTimer(onSynced);
  const syncNow = (): void => {
    scheduleSync(0);
  };
  const syncWhenVisible = (): void => {
    if (document.visibilityState === "visible") {
      syncNow();
    }
  };
  // Before the start, the local copy can belong to another account, so nothing must sync it.
  const start = (state: AppData): StorageValue<AppData> => {
    window.addEventListener("online", syncNow);
    document.addEventListener("visibilitychange", syncWhenVisible);
    return { state };
  };

  return {
    getItem: async () => {
      const local = readLocalCopy();
      try {
        const synced = await syncWithDrive(local ?? DEFAULT_APP_DATA);
        writeLocalCopy(synced);
        return start(synced);
      } catch (error) {
        // With no local copy, the app would show each card as new. The answer to such a card is the
        // latest one, so the merge would replace the progress of the card in Drive.
        if (local === undefined) {
          throw new Error(
            `This device has no copy of your data, and the sync with Google Drive failed: ${errorMessage(error)}`,
            { cause: error },
          );
        }
        return start(local);
      }
    },
    setItem: (_name: string, value: Readonly<StorageValue<AppData>>) => {
      writeLocalCopy(value.state);
      scheduleSync(SYNC_DELAY_MS);
    },
    removeItem: () => {
      window.localStorage.removeItem(LOCAL_COPY_KEY);
    },
  };
}

/** Returns a function that schedules a sync, and cancels the one that did not start yet. */
function createSyncTimer(onSynced: (data: AppData) => void): (delayMs: number) => void {
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  let syncQueue = Promise.resolve();

  const sync = async (): Promise<void> => {
    try {
      onSynced(await syncWithDrive(readLocalCopy() ?? DEFAULT_APP_DATA));
    } catch (error) {
      console.warn(error);
    }
  };
  return (delayMs) => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncQueue = syncQueue.then(sync);
    }, delayMs);
  };
}

// The local copy belongs to one Google account. Another account must not send it to its own Drive.
export function claimLocalCopy(userId: string): void {
  if (window.localStorage.getItem(OWNER_KEY) !== userId) {
    window.localStorage.removeItem(LOCAL_COPY_KEY);
    window.localStorage.setItem(OWNER_KEY, userId);
  }
}

function readLocalCopy(): AppData | undefined {
  const text = window.localStorage.getItem(LOCAL_COPY_KEY);
  const parsed = text === null ? undefined : parseAppData(text);
  return parsed?.kind === "data" ? parsed.data : undefined;
}

function writeLocalCopy(data: AppData): void {
  window.localStorage.setItem(LOCAL_COPY_KEY, serializeAppData(data));
}
