import { Prisma, type Role } from "@prisma/client";
import { db, lockTeam, withLockedUser } from "./db";
import { notify, notifyApprovers } from "./notifications";
import { locationCheck, type Coordinates } from "./location";
import { audit } from "./audit";
import { lockMonth, nonNegativeSetting } from "./periods";
import { activeDay, effective, nextSlot, parsePlan, plannedTimes, slots, validSequence, type Plan } from "./work";
import { addDays, clock, dayKey, localInstant, validClock, validDay } from "./time";

export type Actor = { id: number; role: Role; ip?: string };
const person = { id: true, name: true, role: true, teamId: true } as const;

export function canReview(actor: Actor, requester: Actor, team: { supervisorId: number; reviewerId: number } | null) {
  if (actor.id === requester.id) return false;
  if (actor.role === "CEO") return true;
  if (!team) return false;
  return requester.role === "SUPERVISOR"
    ? actor.role === "REVIEWER" && team.reviewerId === actor.id
    : requester.role === "EMPLOYEE" && actor.role === "SUPERVISOR" && team.supervisorId === actor.id;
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

export async function todayState(client: Prisma.TransactionClient, userId: number, now: Date, role: Role) {
  const today = dayKey(now);
  const yesterday = addDays(today, -1);
  const data = await timeline(client, userId, yesterday, today);
  const previous = data(yesterday);
  const current = data(today);
  const usesWindow = role === "EMPLOYEE" || role === "SUPERVISOR";
  const todayWindowOpen = current.plan?.entryFrom && current.plan.entryUntil && current.plan.start &&
    clock(now) >= current.plan.entryFrom && clock(now) <= current.plan.entryUntil;
  const day = usesWindow && !previous.events.has("IN") && (previous.plan?.entryUntil || todayWindowOpen)
    ? today : activeDay(today, now, previous.plan, previous.events, current.events);
  const view = data(day);
  const next = nextSlot(view.events, view.plan);
  return { ...view, next, alreadyRecorded: view.originals.some(punch => punch.slot === next) };
}

export function recordPunch(userId: number, day: string, slot: string, point: Coordinates | null = null, ip?: string) {
  if (!validDay(day) || !slots.includes(slot)) return Promise.resolve("invalid");
  return withLockedUser(userId, async tx => {
    const now = new Date();
    const person = await tx.user.findUnique({ where: { id: userId }, select: { role: true, name: true, teamId: true, active: true } });
    if (!person?.active) return "denied";
    const state = await todayState(tx, userId, now, person.role);
    if (state.day !== day || state.next !== slot || state.alreadyRecorded) return "stale";
    if (slot === "IN") {
      const restriction = entryRestriction(person.role, day, state.plan, now);
      if (restriction) return restriction;
    }
    state.events.set(slot, now);
    if (!validSequence(state.events)) return "sequence";
    if (person.role === "EMPLOYEE" && !point) return "location-required";
    if (person.teamId) await lockTeam(tx, person.teamId);
    const team = person.teamId ? await tx.team.findUnique({where:{id:person.teamId}}) : null;
    const check = locationCheck(team,point,ip);
    if (check.blocked) return "location-blocked";
    const counter = await tx.punchCounter.update({ where: { id: 1 }, data: { value: { increment: 1 } } });
    await tx.punch.create({ data: { userId, day, slot, at: now, ...point, ip, locationStatus: check.status, nsr: counter.value, employeeName: person.name, companyName: process.env.COMPANY_NAME, companyCnpj: process.env.COMPANY_CNPJ } });
    return "punch";
  });
}

export function entryRestriction(role: Role, day: string, plan: (Plan & { entryFrom?: string | null; entryUntil?: string | null }) | null | undefined, now: Date) {
  if (role === "CEO") return null;
  const schedule = plannedTimes(day, plan);
  if (!schedule) return { code: "no-shift" } as const;
  if (plan?.entryFrom && plan.entryUntil && (role === "EMPLOYEE" || role === "SUPERVISOR")) {
    const time = clock(now);
    if (dayKey(now) !== day || time > plan.entryUntil) return { code: "window-ended" } as const;
    if (time < plan.entryFrom) return { code: "early", release: plan.entryFrom } as const;
    return null;
  }
  if (now > schedule.end) return { code: "late" } as const;
  const releaseAt = new Date(schedule.start.getTime() - 10 * 60000);
  return now < releaseAt ? { code: "early", release: clock(releaseAt) } as const : null;
}

export function changeShift(actor: Actor, userId: number, day: string, start: string, end: string, pauses: string, confirmed = false, transaction?: Prisma.TransactionClient) {
  const plan = parsePlan(start, end, pauses);
  if (actor.role !== "SUPERVISOR" && actor.role !== "CEO") return Promise.resolve("denied");
  if (!validDay(day) || !plan || (plan.start && !plannedTimes(day, plan))) return Promise.resolve("invalid");
  const save = async (tx: Prisma.TransactionClient) => {
    const member = await tx.user.findUnique({
      where: { id: userId }, select: { teamId: true, role: true },
    });
    if (!member) return "denied";
    if (actor.role === "SUPERVISOR") {
      if (actor.id === userId || !member.teamId || member.role === "CEO") return "denied";
      if ((await lockTeam(tx, member.teamId))?.supervisorId !== actor.id) return "denied";
    }
    if (await lockMonth(tx, day.slice(0, 7))) return "closed";
    if (actor.role === "SUPERVISOR" && day < dayKey()) return "retroactive";
    const previousDay = addDays(day, -1);
    const previous = await tx.shift.findUnique({ where: { userId_day: { userId, day: previousDay } } });
    const schedule = plannedTimes(day, plan);
    const preceding = plannedTimes(previousDay, previous);
    const warnings: string[] = [];
    if (schedule) {
      const pauseMinutes = (+schedule.end - +schedule.start) / 60000 - schedule.worked;
      if (schedule.worked > 360 && pauseMinutes < 60) warnings.push("intervalo");
      if (schedule.worked > 600) warnings.push("duracao");
      if (preceding && +schedule.start - +preceding.end < 11 * 3600000) warnings.push("descanso");
    }
    if (warnings.length && !confirmed) return "warnings-" + warnings.join("-");
    const key = { userId, day };
    const existing = await tx.shift.findUnique({ where: { userId_day: key } });
    if (existing && existing.start === plan.start && existing.end === plan.end && existing.pauses === plan.pauses) return "unchanged";
    const shift = await tx.shift.upsert({ where: { userId_day: key }, update: plan, create: { ...key, ...plan } });
    const edit = await tx.shiftEdit.create({
      data: {
        shiftId: shift.id, editorId: actor.id, changedAt: new Date(),
        before: existing ? { start: existing.start, end: existing.end, pauses: existing.pauses } : Prisma.DbNull,
        warningsConfirmed: warnings.length > 0 && confirmed, after: plan,
      },
    });
    await notify(tx, userId, "escala-" + edit.id, "Sua escala foi alterada para " + day + ".");
    return "shift";
  };
  return transaction ? save(transaction) : withLockedUser(userId, save);
}

export function requestAdjustment(actor: Actor, day: string, slot: string, operation: string, localDay: string, time: string, reason: string, attachmentKey?: string) {
  if (!validDay(day) || day > dayKey() || !slots.includes(slot) || reason.length < 5 || reason.length > 500) return Promise.resolve("invalid");
  if (operation !== "set" && operation !== "remove") return Promise.resolve("invalid");
  const proposedAt = operation === "set" && validDay(localDay) && validClock(time)
    && [day, addDays(day, 1)].includes(localDay) ? localInstant(localDay, time) : null;
  if (operation === "set" && (!proposedAt || proposedAt > new Date())) return Promise.resolve("invalid");
  return withLockedUser(actor.id, async tx => {
    const user = await tx.user.findUnique({ where: { id: actor.id }, select: { active: true, role: true, teamId: true, id: true } });
    if (!user?.active) return "denied";
    if (await lockMonth(tx, day.slice(0, 7))) return "closed";
    if (proposedAt && dayKey(proposedAt).slice(0, 7) !== day.slice(0, 7) && await lockMonth(tx, dayKey(proposedAt).slice(0, 7))) return "closed";
    if (actor.role !== "CEO" && day < addDays(dayKey(), -nonNegativeSetting(process.env.ADJUSTMENT_MAX_DAYS, 30))) return "too-old";
    const state = (await timeline(tx, actor.id, day, day))(day);
    if (state.requests.some(item => item.slot === slot && item.status === "PENDING")) return "pending";
    const current = state.events.get(slot);
    if ((!current && !proposedAt) || (current && proposedAt?.getTime() === current.getTime())) return "unchanged";
    const item = await tx.adjustment.create({ data: { userId: actor.id, day, slot, proposedAt, reason, attachmentKey, createdAt: new Date() } });
    await notifyApprovers(tx, user, "ajuste-" + item.id);
    return "request";
  });
}

export async function decideAdjustment(actor: Actor, id: number, decision: string, reason = "") {
  if (decision !== "APPROVED" && decision !== "REJECTED") return "invalid";
  const target = await db.adjustment.findUnique({ where: { id }, select: { userId: true } });
  if (!target || target.userId === actor.id) return "denied";
  return withLockedUser(target.userId, async tx => {
    const item = await tx.adjustment.findUnique({ where: { id }, include: { user: true } });
    if (!item) return "denied";
    const team = item.user.teamId ? await lockTeam(tx, item.user.teamId) : null;
    if (!canReview(actor, item.user, team ?? null)) return "denied";
    if (item.status !== "PENDING") return "stale";
    if (await lockMonth(tx, item.day.slice(0, 7))) return "closed";
    if (item.proposedAt && dayKey(item.proposedAt).slice(0, 7) !== item.day.slice(0, 7) && await lockMonth(tx, dayKey(item.proposedAt).slice(0, 7))) return "closed";
    if (decision === "REJECTED" && (reason.trim().length < 5 || reason.length > 500)) return "decision-reason";
    if (decision === "APPROVED") {
      const state = (await timeline(tx, item.userId, item.day, item.day))(item.day);
      if (item.proposedAt) state.events.set(item.slot, item.proposedAt);
      else state.events.delete(item.slot);
      if (!validSequence(state.events)) return "sequence";
    }
    await tx.adjustment.update({ where: { id }, data: { status: decision, decisionReason: decision === "REJECTED" ? reason.trim() : null, decidedByRole: actor.role, decidedById: actor.id, decidedAt: new Date() } });
    if (actor.role === "CEO") await audit(tx, actor, "Decisão de ajuste", "Ajuste", id, { status: item.status }, { status: decision, reason });
    await notify(tx, item.userId, "decisao-ajuste-" + id, "Seu ajuste de " + item.day + " foi " + (decision === "APPROVED" ? "aprovado." : "recusado."));
    return "decision";
  });
}

export function managedTeams(actor: Actor) {
  if (actor.role !== "SUPERVISOR") return Promise.resolve([]);
  return db.team.findMany({
    where: { supervisorId: actor.id }, orderBy: { name: "asc" },
    include: { members: { where: { active: true, role: { not: "CEO" } }, select: person, orderBy: { name: "asc" } } },
  });
}

export function reviewQueue(actor: Actor, filters: { page?: number; status?: string; from?: string; to?: string; search?: string } = {}) {
  if (actor.role === "EMPLOYEE") return Promise.resolve([]);
  const users: Prisma.UserWhereInput = actor.role === "CEO" ? {} : actor.role === "SUPERVISOR"
    ? { role: "EMPLOYEE", team: { supervisorId: actor.id } }
    : { role: "SUPERVISOR", team: { reviewerId: actor.id } };
  return db.adjustment.findMany({
    where: { userId: { not: actor.id }, user: { ...users, name: { contains: filters.search?.slice(0,191) } },
      status: ["PENDING","APPROVED","REJECTED","CANCELLED"].includes(filters.status ?? "") ? filters.status as import("@prisma/client").Status : undefined,
      day: { gte: filters.from && validDay(filters.from) ? filters.from : undefined, lte: filters.to && validDay(filters.to) ? filters.to : undefined } },
    skip: 30 * ((filters.page ?? 1) - 1), take: 31,
    include: { user: { select: { name: true } }, decidedBy: { select: { name: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
  });
}

export function cancelAdjustment(actor: Actor, id: number) {
  return withLockedUser(actor.id, async tx => {
    const item = await tx.adjustment.findFirst({ where: { id, userId: actor.id } });
    if (!item) return "denied";
    if (item.status !== "PENDING") return "stale";
    if (await lockMonth(tx, item.day.slice(0, 7))) return "closed";
    if (item.proposedAt && dayKey(item.proposedAt).slice(0, 7) !== item.day.slice(0, 7) && await lockMonth(tx, dayKey(item.proposedAt).slice(0, 7))) return "closed";
    await tx.adjustment.update({ where: { id }, data: { status: "CANCELLED" } });
    return "cancelled";
  });
}
