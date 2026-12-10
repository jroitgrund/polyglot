import { useEffect, useState } from "react";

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
