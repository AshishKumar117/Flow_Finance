import { addDays, addWeeks, addMonths, addYears } from "date-fns";
import type { Frequency } from "@/lib/constants";

export function addInterval(date: Date, frequency: Frequency, interval: number): Date {
  switch (frequency) {
    case "DAILY":
      return addDays(date, interval);
    case "WEEKLY":
      return addWeeks(date, interval);
    case "MONTHLY":
      return addMonths(date, interval);
    case "YEARLY":
      return addYears(date, interval);
  }
}

/** Advance `from` to the next future occurrence of the schedule (cap loops). */
export function nextRunAfter(from: Date, frequency: Frequency, interval: number, cap = 24): Date {
  let d = new Date(from);
  for (let i = 0; i < cap; i++) {
    d = addInterval(d, frequency, interval);
    if (d.getTime() > Date.now()) return d;
  }
  return d;
}
