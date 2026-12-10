// A day starts at 4 am local time, so a late-night session counts for the day before.
const DAY_START_HOUR = 4;

export interface Day {
  /** The local date of the start, as `YYYY-MM-DD`. */
  readonly key: string;
  readonly start: Date;
  readonly end: Date;
}

export function dayOf(now: Date): Day {
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), DAY_START_HOUR);
  const start =
    startToday > now
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, DAY_START_HOUR)
      : startToday;
  return {
    key: [
      String(start.getFullYear()),
      String(start.getMonth() + 1).padStart(2, "0"),
      String(start.getDate()).padStart(2, "0"),
    ].join("-"),
    start,
    end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, DAY_START_HOUR),
  };
}
