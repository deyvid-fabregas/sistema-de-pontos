import type { Role } from "@prisma/client";

export function dailyBalance(actual: number | null, expected: number, started: boolean, past: boolean) {
  return actual === null ? (!started && past ? -expected : 0) : actual - expected;
}

export function delayMinutes(entered: Date | undefined, planned: Date | undefined, tolerance: number) {
  if (!entered || !planned) return 0;
  const delay = Math.max(0, Math.floor((+entered - +planned) / 60000));
  return delay > tolerance ? delay : 0;
}

export function attendanceTiming(role: Role, entered: Date | undefined, start: Date | undefined, end: Date | undefined, tolerance: number) {
  const outsideShift = role !== "CEO" && Boolean(entered && end && entered.getTime() > end.getTime());
  const late = role === "CEO" || outsideShift ? 0 : delayMinutes(entered, start, tolerance);
  return { late, outsideShift };
}
