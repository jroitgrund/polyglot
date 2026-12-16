import { addDays, format, getHours, parseISO, setHours, startOfDay, subDays } from "date-fns";

// A day starts at 4 am local time, so a late-night session counts for the day before.
const DAY_START_HOUR = 4;

export interface Day {
  /** The local date of the start, as `YYYY-MM-DD`. */
  readonly key: string;
  readonly start: Date;
  readonly end: Date;
}

/** Reads the hour on the clock, not the elapsed hours, so a day starts at 4 am also on a DST change. */
export function dayOf(now: Date): Day {
  const date = getHours(now) < DAY_START_HOUR ? subDays(now, 1) : now;
  const start = setHours(startOfDay(date), DAY_START_HOUR);
  const key = format(start, "yyyy-MM-dd");
  return { key, start, end: endOfDay(key) };
}

/** The local time when the day after `key` starts. */
export function endOfDay(key: string): Date {
  return setHours(addDays(parseISO(key), 1), DAY_START_HOUR);
}
