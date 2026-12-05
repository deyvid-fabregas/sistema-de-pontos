import type { Prisma } from "@prisma/client";

export function audit(tx: Prisma.TransactionClient, actor: { id: number; ip?: string }, action: string, targetType: string, id: string | number, before?: Prisma.InputJsonValue, after?: Prisma.InputJsonValue) {
  return tx.auditLog.create({ data: { actorId: actor.id, ip: actor.ip, action, targetType, targetId: String(id), before, after } });
}
