import type { Adjustment, Punch } from "@prisma/client";
import { addDays, localInstant, minutes, validClock } from "./time";

export type Plan = { start: string | null; end: string | null; pauses: string };
export const maxBreaks = 8;
export const pauseSlots = Array.from({ length: maxBreaks }, (_, i) => [`B${i + 1}_START`, `B${i + 1}_END`]).flat();
export const slots = ["IN", ...pauseSlots, "OUT"];
export const label = (slot: string) => {
  if (slot === "IN") return "Entrada";
  if (slot === "OUT") return "Saída";
  const [pause, event] = slot.split("_");
  return `${event === "START" ? "Início" : "Retorno"} da pausa ${pause.slice(1)}`;
};
export const actionLabel = (slot: string) => {
  if (slot === "IN") return "Registrar entrada";
  if (slot === "OUT") return "Registrar saída";
  return slot.endsWith("_START") ? "Iniciar pausa" : "Voltar da pausa";
};

export function breaks(plan?: Plan | null) {
  return plan?.pauses ? plan.pauses.split(",").map(pair => pair.split("-")) : [];
}

export function plannedTimes(day: string, plan?: Plan | null) {
  if (!plan?.start || !plan.end) return null;
  const instant = (time: string) => localInstant(time < plan.start! ? addDays(day, 1) : day, time);
  const start = instant(plan.start);
  const end = instant(plan.end);
  const intervals = breaks(plan).map(([from, to]) => [instant(from), instant(to)]);
  if (!start || !end || intervals.some(pair => pair.some(value => !value))) return null;
  const pauseMs = intervals.reduce((sum, [from, to]) => sum + to!.getTime() - from!.getTime(), 0);
  return { start, end, worked: Math.round((end.getTime() - start.getTime() - pauseMs) / 60000) };
}

export function parsePlan(start: string, end: string, pauseInput: string): Plan | null {
  const pauses = pauseInput.replace(/\s+/g, "");
  if (!start && !end && !pauses) return { start: null, end: null, pauses: "" };
  if (!validClock(start) || !validClock(end) || start === end) return null;
  const elapsed = (time: string) => (minutes(time) - minutes(start) + 1440) % 1440;
  const intervals = breaks({ start, end, pauses });
  if (intervals.length > maxBreaks) return null;
  let previous = 0;
  for (const pair of intervals) {
    const [from, to] = pair;
    if (pair.length !== 2 || !validClock(from) || !validClock(to)) return null;
    if (elapsed(from) < previous || elapsed(to) <= elapsed(from) || elapsed(to) > elapsed(end)) return null;
    previous = elapsed(to);
  }
  return { start, end, pauses };
}

export function effective(punches: Punch[], requests: Adjustment[]) {
  const result = new Map(punches.map(punch => [punch.slot, punch.at]));
  const approved = requests.filter(item => item.status === "APPROVED").sort((a, b) =>
    a.decidedAt!.getTime() - b.decidedAt!.getTime() || a.id - b.id);
  for (const item of approved) {
    if (item.proposedAt) result.set(item.slot, item.proposedAt);
    else result.delete(item.slot);
  }
  return result;
}

export function validSequence(events: Map<string, Date>) {
  let previous = -Infinity;
  for (const slot of slots) {
    const at = events.get(slot);
    if (!at) continue;
    if (at.getTime() < previous) return false;
    previous = at.getTime();
  }
  return true;
}

export function nextSlot(events: Map<string, Date>, plan?: Plan | null) {
  if (events.has("OUT")) return null;
  if (!events.has("IN")) return "IN";
  for (let number = 1; number <= maxBreaks; number++) {
    const start = `B${number}_START`;
    const end = `B${number}_END`;
    if (events.has(start) && !events.has(end)) return end;
    if (!events.has(start) && !events.has(end) && number <= breaks(plan).length) return start;
  }
  return "OUT";
}

export function workedMinutes(events: Map<string, Date>) {
  const start = events.get("IN");
  const end = events.get("OUT");
  if (!start || !end || !validSequence(events)) return null;
  let paused = 0;
  for (let number = 1; number <= maxBreaks; number++) {
    const from = events.get(`B${number}_START`);
    const to = events.get(`B${number}_END`);
    if (Boolean(from) !== Boolean(to)) return null;
    if (from && to) paused += to.getTime() - from.getTime();
  }
  return Math.round((end.getTime() - start.getTime() - paused) / 60000);
}

export function activeDay(today: string, now: Date, yesterdayPlan: Plan | null, yesterdayEvents: Map<string, Date>, todayEvents: Map<string, Date>) {
  const yesterday = addDays(today, -1);
  const plan = plannedTimes(yesterday, yesterdayPlan);
  return plan && yesterdayPlan!.end! < yesterdayPlan!.start! && todayEvents.size === 0
    && !yesterdayEvents.has("OUT")
    && now.getTime() <= plan.end.getTime() + (yesterdayEvents.has("IN") ? 6 * 3600000 : 0) ? yesterday : today;
}
