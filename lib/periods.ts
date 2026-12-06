import type { Prisma } from "@prisma/client";
import { audit } from "./audit";
import { db } from "./db";
import { validDay } from "./time";
import type { Actor } from "./service";

export function isClosed(period: { closedAt: Date | null; reopenedAt: Date | null } | null) {
  return !!period?.closedAt && !period.reopenedAt;
}

export async function lockMonth(tx: Prisma.TransactionClient, month: string) {
  await tx.$executeRaw`INSERT INTO PeriodClose (month) VALUES (${month}) ON DUPLICATE KEY UPDATE month=VALUES(month)`;
  const period = await tx.periodClose.findUniqueOrThrow({ where: { month } });
  return isClosed(period);
}

export async function setPeriod(actor: Actor, month: string, closed: boolean) {
  if (actor.role !== "CEO") return "denied";
  if (!validDay(month + "-01")) return "invalid";
  return db.$transaction(async tx => {
    if (await lockMonth(tx, month) === closed) return "unchanged";
    const now = new Date();
    await tx.periodClose.update({ where: { month }, data: closed
      ? { closedAt: now, closedById: actor.id, reopenedAt: null, reopenedById: null }
      : { reopenedAt: now, reopenedById: actor.id } });
    await tx.periodEvent.create({ data: { month, actorId: actor.id, closed, at: now } });
    await audit(tx, actor, closed ? "Fechamento" : "Reabertura", "Período", month, { closed: !closed }, { closed });
    return "period-updated";
  });
}

export function nonNegativeSetting(raw: string | undefined, fallback: number) {
  const value = Number(raw);
  return raw?.trim() && Number.isSafeInteger(value) && value >= 0 && value <= 36500 ? value : fallback;
}
