import { create } from "zustand";

/**
 * - none: the page runs the newest build that the browser knows.
 * - downloading: the browser downloads a new build.
 * - ready: the new build is on the device. It waits for `activateUpdate`.
 */
type AppUpdate = "none" | "downloading" | "ready";

export const useAppUpdate = create<{ readonly update: AppUpdate }>(() => ({ update: "none" }));

/**
 * Registers the service worker, and looks for a new build at start, when the user comes back to
 * the app and when the network is back. When a new build activates, the page reloads, because the
 * new service worker deletes the lazy chunks of the old build.
 */
export async function startAppUpdates(): Promise<void> {
  // The dev server has no service worker.
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    followUpdate(registration);
    registration.addEventListener("updatefound", () => {
      followUpdate(registration);
    });
    window.addEventListener("online", () => {
      void checkForUpdate(registration);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        void checkForUpdate(registration);
      }
    });
  } catch (error) {
    console.warn(error);
  }
}

/** Activates the new build, which reloads the page. */
export async function activateUpdate(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  // The service worker that Workbox generates listens to this message.
  registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
}

async function checkForUpdate(registration: ServiceWorkerRegistration): Promise<void> {
  try {
    await registration.update();
  } catch (error) {
    // With no network, the next check tries again.
    console.warn(error);
  }
}

function followUpdate(registration: ServiceWorkerRegistration): void {
  const worker = registration.installing ?? registration.waiting;
  // With no active service worker, this is the first install, not an update.
  if (worker === null || registration.active === null) {
    return;
  }
  useAppUpdate.setState({ update: currentUpdate(registration) });
  worker.addEventListener("statechange", () => {
    if (worker.state === "activated") {
      window.location.reload();
    } else if (worker.state !== "activating") {
      useAppUpdate.setState({ update: currentUpdate(registration) });
    }
  });
}

function currentUpdate(registration: ServiceWorkerRegistration): AppUpdate {
  if (registration.installing !== null) {
    return "downloading";
  }
  return registration.waiting === null ? "none" : "ready";
}
