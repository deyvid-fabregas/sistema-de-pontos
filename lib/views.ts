import type { Prisma, Role } from "@prisma/client";
import { db } from "./db";
import { addDays, dayKey, duration, validDay, weekOf } from "./time";
import { nonNegativeSetting } from "./periods";
import { effective, plannedTimes, workedMinutes } from "./work";

export const selectedWeek = (value?: string) => weekOf(typeof value === "string" && validDay(value) ? value : dayKey());

export function attendanceIssue(role: Role, day: string, today: string, view: {
  events: Map<string, Date>; leave?: unknown; late?: number; extra?: number; expected: number; actual: number | null;
}) {
  if (view.leave) return "";
  if (view.events.has("IN") && !view.events.has("OUT")) return "Entrada sem saída";
  if (view.events.size && view.actual === null) return "Batidas incompletas";
  if (role !== "CEO" && day < today && view.expected > 0 && !view.events.size) return "Sem batidas";
  if (view.late || view.extra) return [view.late ? "Atraso de " + duration(view.late) : "", view.extra ? "Excesso de " + duration(view.extra) : ""].filter(Boolean).join(" · ");
  if (view.actual !== null && view.actual < view.expected) {
    return `Jornada abaixo do previsto · faltam ${duration(view.expected - view.actual)}`;
  }
  return "";
}

export async function weeklyShifts(userId: number, week: string[], scope?: Prisma.UserWhereInput) {
  return db.shift.findMany({
    where: { userId, user: scope, day: { gte: week[0], lte: week[6] } },
    include: { edits: { orderBy: [{ changedAt: "desc" }, { id: "desc" }], include: { editor: { select: { name: true } } } } },
  });
}

export function historyRange(start?: string, end?: string) {
  const today = dayKey();
  const to = typeof end === "string" && validDay(end) ? end : today;
  const from = typeof start === "string" && validDay(start) ? start : addDays(to, -6);
  if (from > to || addDays(from, 30) < to) return { from: addDays(today, -6), to: today, invalid: true };
  return { from, to, invalid: false };
}

function indexByPersonAndDay<T extends { userId: number; day: string }>(items: T[]) {
  const index = new Map<string, T[]>();
  for (const item of items) {
    const key = `${item.userId}:${item.day}`;
    const group = index.get(key);
    if (group) group.push(item);
    else index.set(key, [item]);
  }
  return index;
}

export async function timeHistory(userIds: number[], from: string, to: string, scope?: Prisma.UserWhereInput) {
  const where = { userId: { in: userIds }, user: scope, day: { gte: from, lte: to } };
  const [shifts, punches, requests, leaves] = await Promise.all([
    db.shift.findMany({ where }),
    db.punch.findMany({ where }),
    db.adjustment.findMany({
      where, include: { decidedBy: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    db.leave.findMany({ where: { userId: { in: userIds }, user: scope, status: "APPROVED", start: { lte: to }, end: { gte: from } }, select: { userId: true, start: true, end: true, type: true } }),
  ]);
  const byShift = indexByPersonAndDay(shifts);
  const byPunch = indexByPersonAndDay(punches);
  const byRequest = indexByPersonAndDay(requests);
  return (userId: number, day: string) => {
    const key = `${userId}:${day}`;
    const plan = byShift.get(key)?.[0];
    const originals = byPunch.get(key) ?? [];
    const adjustments = byRequest.get(key) ?? [];
    const events = effective(originals, adjustments);
    const schedule = plannedTimes(day, plan);
    const expected = schedule?.worked ?? 0;
    const leave = leaves.find(row => row.userId === userId && row.start <= day && row.end >= day);
    const actual = leave ? expected : workedMinutes(events);
    const entered = events.get("IN");
    const delay = entered && schedule && !leave ? Math.max(0, Math.floor((+entered - +schedule.start) / 60000)) : 0;
    const late = delay > nonNegativeSetting(process.env.LATE_TOLERANCE_MINUTES, 0) ? delay : 0;
    const balance = actual === null ? (!events.size && day < dayKey() ? -expected : 0) : actual - expected;
    return {
      plan, originals, adjustments, events, expected, actual, leave, late, balance, extra: Math.max(0, balance), pending: adjustments.filter(request => request.status === "PENDING").length,
    };
  };
}
