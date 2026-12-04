import { db } from "./db";
import { addDays, dayKey, validDay, weekOf } from "./time";
import { effective, plannedTimes, workedMinutes } from "./work";

export const selectedWeek = (value?: string) => weekOf(typeof value === "string" && validDay(value) ? value : dayKey());

export async function weeklyShifts(userId: number, week: string[]) {
  return db.shift.findMany({
    where: { userId, day: { gte: week[0], lte: week[6] } },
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

export async function timeHistory(userIds: number[], from: string, to: string) {
  const where = { userId: { in: userIds }, day: { gte: from, lte: to } };
  const [shifts, punches, requests] = await Promise.all([
    db.shift.findMany({ where }),
    db.punch.findMany({ where }),
    db.adjustment.findMany({
      where, include: { decidedBy: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
  ]);
  return (userId: number, day: string) => {
    const plan = shifts.find(shift => shift.userId === userId && shift.day === day);
    const originals = punches.filter(punch => punch.userId === userId && punch.day === day);
    const adjustments = requests.filter(item => item.userId === userId && item.day === day);
    const events = effective(originals, adjustments);
    return {
      plan, originals, adjustments, events, expected: plannedTimes(day, plan)?.worked ?? 0,
      actual: workedMinutes(events), pending: adjustments.filter(request => request.status === "PENDING").length,
    };
  };
}
