import { create } from "zustand";
import { persist } from "zustand/middleware";
import { APP_DATA_FILE_NAME, type AppData, DEFAULT_APP_DATA } from "./storage/appData.ts";
import { syncStorage } from "./storage/syncStorage.ts";

export const useAppStore = create<AppData>()(
  persist(() => DEFAULT_APP_DATA, {
    name: APP_DATA_FILE_NAME,
    storage: syncStorage,
    skipHydration: true,
  }),
);
