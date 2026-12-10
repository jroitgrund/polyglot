import type { PersistStorage, StorageValue } from "zustand/middleware";
import { errorMessage } from "../errors.ts";
import { type AppData, DEFAULT_APP_DATA, parseAppData, serializeAppData } from "./appData.ts";
import { syncWithDrive } from "./drive.ts";

export const LOCAL_COPY_KEY = "polyglot-data";
const OWNER_KEY = "polyglot-owner";
// Waits for the end of a burst of changes, so a review session does not sync once per card.
const SYNC_DELAY_MS = 2000;

/**
 * Keeps a local copy, and syncs it with Drive at start, after each change and when the browser
 * goes back online. `onSynced` receives the result of each later sync, which can hold changes
 * from other devices.
 */
export function createSyncStorage(onSynced: (data: AppData) => void): PersistStorage<AppData> {
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  let syncQueue = Promise.resolve();

  const sync = async (): Promise<void> => {
    try {
      onSynced(await syncWithDrive(readLocalCopy() ?? DEFAULT_APP_DATA));
    } catch (error) {
      console.warn(error);
    }
  };
  const scheduleSync = (delayMs: number): void => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncQueue = syncQueue.then(sync);
    }, delayMs);
  };

  window.addEventListener("online", () => {
    scheduleSync(0);
  });

  return {
    getItem: async () => {
      const local = readLocalCopy();
      try {
        const synced = await syncWithDrive(local ?? DEFAULT_APP_DATA);
        writeLocalCopy(synced);
        return { state: synced };
      } catch (error) {
        // With no local copy, there is no true data to start from. A start from the default data
        // would let the next change erase the Drive file.
        if (local === undefined) {
          throw new Error(
            `This device has no copy of your data, and the sync with Google Drive failed: ${errorMessage(error)}`,
            { cause: error },
          );
        }
        return { state: local };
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
