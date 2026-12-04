import { Prisma, type Role } from "@prisma/client";
import { db } from "./db";
import { activeDay, effective, nextSlot, parsePlan, plannedTimes, slots, validSequence, type Plan } from "./work";
import { addDays, clock, dayKey, localInstant, validClock, validDay } from "./time";

export type Actor = { id: number; role: Role };
const person = { id: true, name: true, role: true, teamId: true } as const;

export function canReview(actor: Actor, requester: Actor, team: { supervisorId: number; reviewerId: number } | null) {
  if (!team || actor.id === requester.id) return false;
  return requester.role === "SUPERVISOR"
    ? actor.role === "REVIEWER" && team.reviewerId === actor.id
    : requester.role === "EMPLOYEE" && actor.role === "SUPERVISOR" && team.supervisorId === actor.id;
}

function locked<T>(userId: number, operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`User\` WHERE id = ${userId} FOR UPDATE`;
    return operation(tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

async function timeline(client: Prisma.TransactionClient, userId: number, from: string, to: string) {
  const where = { userId, day: { gte: from, lte: to } };
  const [shifts, punches, adjustments] = await Promise.all([
    client.shift.findMany({ where }), client.punch.findMany({ where }),
    client.adjustment.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
  ]);
  return (day: string) => {
    const plan = shifts.find(shift => shift.day === day) ?? null;
    const originals = punches.filter(punch => punch.day === day);
    const requests = adjustments.filter(item => item.day === day);
    return { day, plan, originals, requests, events: effective(originals, requests) };
  };
}

export async function todayState(client: Prisma.TransactionClient, userId: number, now: Date) {
  const today = dayKey(now);
  const yesterday = addDays(today, -1);
  const data = await timeline(client, userId, yesterday, today);
  const previous = data(yesterday);
  const day = activeDay(today, now, previous.plan, previous.events, data(today).events);
  const view = data(day);
  const next = nextSlot(view.events, view.plan);
  return { ...view, next, alreadyRecorded: view.originals.some(punch => punch.slot === next) };
}

export function recordPunch(userId: number, day: string, slot: string) {
  if (!validDay(day) || !slots.includes(slot)) return Promise.resolve("invalid");
  return locked(userId, async tx => {
    const now = new Date();
    const state = await todayState(tx, userId, now);
    if (state.day !== day || state.next !== slot || state.alreadyRecorded) return "stale";
    if (slot === "IN") {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (!user) return "denied";
      const restriction = entryRestriction(user.role, day, state.plan, now);
      if (restriction) return restriction;
    }
    state.events.set(slot, now);
    if (!validSequence(state.events)) return "sequence";
    await tx.punch.create({ data: { userId, day, slot, at: now } });
    return "punch";
  });
}

export function entryRestriction(role: Role, day: string, plan: Plan | null | undefined, now: Date) {
  if (role === "CEO") return null;
  const schedule = plannedTimes(day, plan);
  if (!schedule) return { code: "no-shift" } as const;
  const releaseAt = new Date(schedule.start.getTime() - 10 * 60000);
  return now < releaseAt ? { code: "early", release: clock(releaseAt) } as const : null;
}

export function changeShift(actor: Actor, userId: number, day: string, start: string, end: string, pauses: string) {
  const plan = parsePlan(start, end, pauses);
  if (actor.role !== "SUPERVISOR" && actor.role !== "CEO") return Promise.resolve("denied");
  if (!validDay(day) || !plan || (plan.start && !plannedTimes(day, plan))) return Promise.resolve("invalid");
  return locked(userId, async tx => {
    const member = await tx.user.findFirst({
      where: { id: userId, ...(actor.role === "CEO" ? {} : { team: { supervisorId: actor.id }, role: { not: "CEO" } }) },
      select: { id: true },
    });
    if (!member) return "denied";
    const key = { userId, day };
    const existing = await tx.shift.findUnique({ where: { userId_day: key } });
    if (existing && existing.start === plan.start && existing.end === plan.end && existing.pauses === plan.pauses) return "unchanged";
    const shift = await tx.shift.upsert({ where: { userId_day: key }, update: plan, create: { ...key, ...plan } });
    await tx.shiftEdit.create({
      data: {
        shiftId: shift.id, editorId: actor.id, changedAt: new Date(),
        before: existing ? { start: existing.start, end: existing.end, pauses: existing.pauses } : Prisma.DbNull,
        after: plan,
      },
    });
    return "shift";
  });
}

export function requestAdjustment(actor: Actor, day: string, slot: string, operation: string, localDay: string, time: string, reason: string) {
  if (!validDay(day) || day > dayKey() || !slots.includes(slot) || reason.length < 5 || reason.length > 500) return Promise.resolve("invalid");
  if (operation !== "set" && operation !== "remove") return Promise.resolve("invalid");
  const proposedAt = operation === "set" && validDay(localDay) && validClock(time)
    && [day, addDays(day, 1)].includes(localDay) ? localInstant(localDay, time) : null;
  if (operation === "set" && (!proposedAt || proposedAt > new Date())) return Promise.resolve("invalid");
  return locked(actor.id, async tx => {
    const user = await tx.user.findUnique({ where: { id: actor.id }, include: { team: { include: { supervisor: true, reviewer: true } } } });
    if (!user?.team) return "denied";
    const approver = user.role === "SUPERVISOR" ? user.team.reviewer : user.team.supervisor;
    if (!canReview(approver, user, user.team)) return "denied";
    const state = (await timeline(tx, actor.id, day, day))(day);
    if (state.requests.some(item => item.slot === slot && item.status === "PENDING")) return "pending";
    const current = state.events.get(slot);
    if ((!current && !proposedAt) || (current && proposedAt?.getTime() === current.getTime())) return "unchanged";
    await tx.adjustment.create({ data: { userId: actor.id, day, slot, proposedAt, reason, createdAt: new Date() } });
    return "request";
  });
}

export async function decideAdjustment(actor: Actor, id: number, decision: string) {
  if (decision !== "APPROVED" && decision !== "REJECTED") return "invalid";
  const target = await db.adjustment.findUnique({ where: { id }, select: { userId: true } });
  if (!target || target.userId === actor.id) return "denied";
  return locked(target.userId, async tx => {
    const item = await tx.adjustment.findUnique({ where: { id }, include: { user: { include: { team: true } } } });
    if (!item || !canReview(actor, item.user, item.user.team)) return "denied";
    if (item.status !== "PENDING") return "stale";
    if (decision === "APPROVED") {
      const state = (await timeline(tx, item.userId, item.day, item.day))(item.day);
      if (item.proposedAt) state.events.set(item.slot, item.proposedAt);
      else state.events.delete(item.slot);
      if (!validSequence(state.events)) return "sequence";
    }
    await tx.adjustment.update({ where: { id }, data: { status: decision, decidedById: actor.id, decidedAt: new Date() } });
    return "decision";
  });
}

export function managedTeams(actor: Actor) {
  if (actor.role !== "SUPERVISOR") return Promise.resolve([]);
  return db.team.findMany({
    where: { supervisorId: actor.id }, orderBy: { name: "asc" },
    include: { members: { where: { role: { not: "CEO" } }, select: person, orderBy: { name: "asc" } } },
  });
}

export function reviewQueue(actor: Actor) {
  if (actor.role !== "SUPERVISOR" && actor.role !== "REVIEWER") return Promise.resolve([]);
  const users: Prisma.UserWhereInput = actor.role === "SUPERVISOR"
    ? { role: "EMPLOYEE", team: { supervisorId: actor.id } }
    : { role: "SUPERVISOR", team: { reviewerId: actor.id } };
  return db.adjustment.findMany({
    where: { userId: { not: actor.id }, user: users },
    include: { user: { select: { name: true } }, decidedBy: { select: { name: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
  });
}
