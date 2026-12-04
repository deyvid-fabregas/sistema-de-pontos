import { Prisma, PrismaClient } from "@prisma/client";

const globalDb = globalThis as typeof globalThis & { prisma?: PrismaClient };
export const db = globalDb.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalDb.prisma = db;

export function withLockedUser<T>(userId: number, operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`User\` WHERE id = ${userId} FOR UPDATE`;
    return operation(tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function lockTeam(tx: Prisma.TransactionClient, teamId: number) {
  const [team] = await tx.$queryRaw<{ supervisorId: number; reviewerId: number }[]>`
    SELECT supervisorId, reviewerId FROM \`Team\` WHERE id = ${teamId} FOR UPDATE`;
  return team;
}
