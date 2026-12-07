import { LeaveType, type Prisma } from "@prisma/client";
import { notify, notifyApprovers } from "./notifications";
import { audit } from "./audit";
import { db, lockTeam, withLockedUser } from "./db";
import { canReview, type Actor } from "./service";
import { lockMonth } from "./periods";
import { validDay } from "./time";

async function closedRange(tx: Prisma.TransactionClient, from: string, to: string) {
  let month = from.slice(0, 7);
  while (month <= to.slice(0, 7)) {
    if (await lockMonth(tx, month)) return true;
    const next = new Date(month + "-01T00:00:00Z");
    next.setUTCMonth(next.getUTCMonth() + 1);
    month = next.toISOString().slice(0, 7);
  }
  return false;
}

export function saveLeave(actor: Actor, userId: number, type: string, start: string, end: string, reason: string, attachmentKey?: string) {
  if (!Object.hasOwn(LeaveType, type) || !validDay(start) || !validDay(end) || start > end || reason.length < 5 || reason.length > 500) return Promise.resolve("invalid");
  if (type === "ATESTADO" && actor.role === "CEO" && userId === actor.id) return Promise.resolve("denied");
  if (type === "ATESTADO" && !attachmentKey) return Promise.resolve("attestation-attachment-required");
  const direct = type === "ABONO" || type === "AFASTAMENTO" || (type === "ATESTADO" && userId !== actor.id);
  return withLockedUser(userId, async tx => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user?.active) return "denied";
    if (direct && actor.role !== "CEO") {
      if (actor.role !== "SUPERVISOR" || userId === actor.id || !user.teamId || (await lockTeam(tx, user.teamId))?.supervisorId !== actor.id) return "denied";
    }
    if (!direct && userId !== actor.id) return "denied";
    if (await closedRange(tx, start, end)) return "closed";
    const item = await tx.leave.create({ data: { userId, creatorId: actor.id, type: type as LeaveType, start, end, reason, attachmentKey,
      status: direct ? "APPROVED" : "PENDING", decidedAt: direct ? new Date() : null, decidedById: direct ? actor.id : null } });
    if (!direct) await notifyApprovers(tx, user, "afastamento-" + item.id);
    else await notify(tx, user.id, "abono-" + item.id, "Foi registrado um afastamento em seu nome.");
    return "leave-saved";
  });
}

export async function decideLeave(actor: Actor, id: number, status: string) {
  if (status !== "APPROVED" && status !== "REJECTED") return "invalid";
  const target = await db.leave.findUnique({ where: { id }, select: { userId: true } });
  if (!target) return "denied";
  return withLockedUser(target.userId, async tx => {
    const item = await tx.leave.findUnique({ where: { id }, include: { user: true } });
    if (!item) return "denied";
    const team = item.user.teamId ? await lockTeam(tx, item.user.teamId) : null;
    if (!canReview(actor, item.user, team ?? null)) return "denied";
    if (item.status !== "PENDING") return "stale";
    if (await closedRange(tx, item.start, item.end)) return "closed";
    await tx.leave.update({ where: { id }, data: { status, decidedAt: new Date(), decidedById: actor.id } });
    if (actor.role === "CEO") await audit(tx, actor, "Decisão de afastamento", "Afastamento", id, { status: item.status }, { status });
    await notify(tx, item.userId, "decisao-afastamento-" + id, "Seu pedido de afastamento foi " + (status === "APPROVED" ? "aprovado." : "recusado."));
    return "decision";
  });
}

export function decisionScope(actor: Actor): Prisma.UserWhereInput {
  if (actor.role === "CEO") return { id: { gt: 0 } };
  if (actor.role === "SUPERVISOR") return { role: "EMPLOYEE", team: { supervisorId: actor.id } };
  if (actor.role === "REVIEWER") return { role: "SUPERVISOR", team: { reviewerId: actor.id } };
  return { id: actor.id };
}

export function attachmentAccessScope(actor: Actor, key: string) {
  return { attachmentKey: key, OR: [{ userId: actor.id }, { user: decisionScope(actor) }] };
}
