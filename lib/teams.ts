import { Prisma } from "@prisma/client";
import { audit } from "./audit";
import { db, lockTeam, withLockedUser } from "./db";
import type { Actor } from "./service";

export async function createTeam(actor: Actor, name: string, supervisorId: number, reviewerId: number) {
  if (actor.role !== "CEO") return "denied";
  if (name.length < 2 || name.length > 191) return "invalid";
  try {
    return await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM User WHERE id IN (${supervisorId}, ${reviewerId}) ORDER BY id FOR UPDATE`;
      const [supervisor, reviewer] = await Promise.all([
        tx.user.findFirst({ where: { id: supervisorId, active: true, role: "SUPERVISOR" }, select: { id: true } }),
        tx.user.findFirst({ where: { id: reviewerId, active: true, role: "REVIEWER" }, select: { id: true } }),
      ]);
      if (!supervisor || !reviewer) return "invalid";
      const team = await tx.team.create({ data: { name, supervisorId, reviewerId } });
      await audit(tx, actor, "Criação de equipe", "Equipe", team.id, undefined, { name, supervisorId, reviewerId });
      return "team-created";
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "team-name-used";
    throw error;
  }
}

export async function changeTeamSupervisor(actor: Actor, teamId: number, supervisorId: number) {
  if (actor.role !== "CEO") return "denied";
  return withLockedUser(supervisorId, async tx => {
    const supervisor = await tx.user.findFirst({ where: { id: supervisorId, active: true, role: "SUPERVISOR" }, select: { id: true } });
    const team = await lockTeam(tx, teamId);
    if (!supervisor || !team) return "invalid";
    await tx.team.update({ where: { id: teamId }, data: { supervisorId } });
    await audit(tx, actor, "Troca de supervisor", "Equipe", teamId, { supervisorId: team.supervisorId }, { supervisorId });
    return "team-supervisor";
  });
}

export function moveTeamMember(actor: Actor, userId: number, destinationId: number | null) {
  if (actor.role !== "CEO") return Promise.resolve("denied");
  return withLockedUser(userId, async tx => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { teamId: true, role: true, active: true } });
    if (!user?.active || (user.role !== "EMPLOYEE" && user.role !== "SUPERVISOR")) return "invalid";
    if (user.teamId === destinationId) return "unchanged";
    if (destinationId !== null && !await lockTeam(tx, destinationId)) return "invalid";
    await tx.user.update({ where: { id: userId }, data: { teamId: destinationId } });
    await audit(tx, actor, "Alteração de vínculo", "Conta", userId, { teamId: user.teamId }, { teamId: destinationId });
    return "team-member";
  });
}

export async function addExistingEmployee(actor: Actor, teamId: number, email: string) {
  if (actor.role !== "SUPERVISOR") return "denied";
  const team = await db.team.findFirst({ where: { id: teamId, supervisorId: actor.id }, select: { id: true } });
  if (!team) return "denied";
  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return "employee-unavailable";
  return withLockedUser(user.id, async tx => {
    if ((await lockTeam(tx, teamId))?.supervisorId !== actor.id) return "denied";
    const result = await tx.user.updateMany({
      where: { id: user.id, active: true, role: "EMPLOYEE", teamId: null }, data: { teamId },
    });
    if (result.count) await audit(tx, actor, "Vínculo", "Conta", user.id, { teamId: null }, { teamId });
    return result.count ? "team-member" : "employee-unavailable";
  });
}

export function removeEmployee(actor: Actor, teamId: number, userId: number) {
  if (actor.role !== "SUPERVISOR") return Promise.resolve("denied");
  return withLockedUser(userId, async tx => {
    if ((await lockTeam(tx, teamId))?.supervisorId !== actor.id) return "denied";
    const result = await tx.user.updateMany({
      where: { id: userId, role: "EMPLOYEE", teamId }, data: { teamId: null },
    });
    if (result.count) await audit(tx, actor, "Remoção de vínculo", "Conta", userId, { teamId }, { teamId: null });
    return result.count ? "team-member" : "denied";
  });
}
