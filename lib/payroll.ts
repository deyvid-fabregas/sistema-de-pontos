export function dailyBalance(actual: number | null, expected: number, started: boolean, past: boolean) {
  return actual === null ? (!started && past ? -expected : 0) : actual - expected;
}

export function delayMinutes(entered: Date | undefined, planned: Date | undefined, tolerance: number) {
  if (!entered || !planned) return 0;
  const delay = Math.max(0, Math.floor((+entered - +planned) / 60000));
  return delay > tolerance ? delay : 0;
}
