import { Prisma } from "@prisma/client";
import { db, lockTeam, withLockedUser } from "./db";
import type { Actor } from "./service";

export async function createTeam(actor: Actor, name: string, supervisorId: number, reviewerId: number) {
  if (actor.role !== "CEO") return "denied";
  if (name.length < 2 || name.length > 191) return "invalid";
  const [supervisor, reviewer] = await Promise.all([
    db.user.findFirst({ where: { id: supervisorId, role: "SUPERVISOR" }, select: { id: true } }),
    db.user.findFirst({ where: { id: reviewerId, role: "REVIEWER" }, select: { id: true } }),
  ]);
  if (!supervisor || !reviewer) return "invalid";
  try {
    await db.team.create({ data: { name, supervisorId, reviewerId } });
    return "team-created";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "team-name-used";
    throw error;
  }
}

export async function changeTeamSupervisor(actor: Actor, teamId: number, supervisorId: number) {
  if (actor.role !== "CEO") return "denied";
  return withLockedUser(supervisorId, async tx => {
    const supervisor = await tx.user.findFirst({ where: { id: supervisorId, role: "SUPERVISOR" }, select: { id: true } });
    if (!supervisor || !await lockTeam(tx, teamId)) return "invalid";
    await tx.team.update({ where: { id: teamId }, data: { supervisorId } });
    return "team-supervisor";
  });
}

export function moveTeamMember(actor: Actor, userId: number, destinationId: number | null) {
  if (actor.role !== "CEO") return Promise.resolve("denied");
  return withLockedUser(userId, async tx => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { teamId: true, role: true } });
    if (!user || (user.role !== "EMPLOYEE" && user.role !== "SUPERVISOR")) return "invalid";
    if (user.teamId === destinationId) return "unchanged";
    if (destinationId !== null && !await lockTeam(tx, destinationId)) return "invalid";
    await tx.user.update({ where: { id: userId }, data: { teamId: destinationId } });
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
      where: { id: user.id, role: "EMPLOYEE", teamId: null }, data: { teamId },
    });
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
    return result.count ? "team-member" : "denied";
  });
}
