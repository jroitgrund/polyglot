import { createScheduler, type Scheduler } from "./core/fsrs.ts";

let scheduler: Promise<Scheduler> | undefined;

/** Loads the FSRS model at the first call only. */
export function loadScheduler(): Promise<Scheduler> {
  scheduler ??= createScheduler();
  return scheduler;
}
