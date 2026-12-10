const TAB_LOCK = "polyglot-tab";

/** Never resolves: the tab holds the lock until it closes. The browser then releases it. */
const UNTIL_THE_TAB_CLOSES = new Promise<never>(() => {
  // The lock has no other end.
});

/**
 * Resolves when this tab holds the tab lock, which only one tab can hold. If another tab holds
 * it, `onWait` runs, and the promise resolves when that tab closes.
 */
export async function tabLock(onWait: () => void): Promise<void> {
  if (await hold(true)) {
    return;
  }
  onWait();
  await hold(false);
}

/** Resolves with false if `ifAvailable` and another tab holds the lock. */
function hold(ifAvailable: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    void navigator.locks.request(TAB_LOCK, { ifAvailable }, async (lock) => {
      resolve(lock !== null);
      if (lock !== null) {
        await UNTIL_THE_TAB_CLOSES;
      }
    });
  });
}
