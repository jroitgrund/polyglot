import { addDays, format, setHours, startOfDay, subHours } from "date-fns";

// A day starts at 4 am local time, so a late-night session counts for the day before.
const DAY_START_HOUR = 4;

export interface Day {
  /** The local date of the start, as `YYYY-MM-DD`. */
  readonly key: string;
  readonly start: Date;
  readonly end: Date;
}

export function dayOf(now: Date): Day {
  const start = setHours(startOfDay(subHours(now, DAY_START_HOUR)), DAY_START_HOUR);
  return { key: format(start, "yyyy-MM-dd"), start, end: addDays(start, 1) };
}
