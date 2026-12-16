import { useEffect, useState, useSyncExternalStore } from "react";
import { useAppUpdate } from "../appUpdate.ts";
import { BUILD } from "../build.ts";

const TICK_MS = 60_000;

/**
 * The time for the render, updated each minute, so a day that starts while the app is open
 * shows. Event handlers read the clock themselves, so each answer gets its exact time.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

/**
 * Whether the browser has a network. A browser can report a network that does not reach the
 * internet, so `true` does not promise that a request succeeds.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine);
}

/** The build that the page runs, and whether the browser gets a newer one. */
export function useBuild(): { readonly build: string; readonly updating: boolean } {
  return { build: BUILD, updating: useAppUpdate((state) => state.update !== "none") };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
