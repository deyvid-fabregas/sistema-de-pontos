import { Prisma, Role } from "@prisma/client";
import { audit } from "./audit";
import { db, lockTeam } from "./db";
import { hashPassword } from "./password";
import type { Actor } from "./service";

export async function administrationDirectory(actor: Actor, page = 1, search = "", team?: number, person?: number) {
  if (actor.role !== "CEO") return null;
  const [people, teams] = await Promise.all([
    db.user.findMany({
      where: { teamId: team, id: person, OR: [{name:{contains:search}},{email:{contains:search}}] }, skip: (page-1)*25, take:26,
      select: { id: true, name: true, email: true, active: true, role: true, teamId: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
    db.team.findMany({
      select: { id: true, name: true, supervisorId: true, supervisor: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);
  return { people: people.slice(0,25), teams, more: people.length > 25 };
}

export async function createAccount(actor: Actor, name: string, email: string, password: unknown, roleName: string, teamId: number | null) {
  const supervisor = actor.role === "SUPERVISOR";
  if (actor.role !== "CEO" && (!supervisor || roleName !== "EMPLOYEE" || !teamId)) return "denied";
  if (name.length < 3 || name.length > 191 || email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || typeof password !== "string" || password.length < 10 || password.length > 128
    || !Object.values(Role).some(role => role === roleName) || teamId === 0) return "invalid";

  const role = roleName as Role;
  if (teamId !== null && (role === "CEO" || !await db.team.findUnique({ where: { id: teamId }, select: { id: true } }))) return "invalid";
  const passwordHash = await hashPassword(password);
  try {
    return await db.$transaction(async tx => {
      if (supervisor && teamId && (await lockTeam(tx, teamId))?.supervisorId !== actor.id) return "denied";
      const user = await tx.user.create({ data: { name, email, passwordHash, role, teamId, mustChangePassword: true } });
      await audit(tx, actor, "Criação de conta", "Conta", user.id, undefined, { name, email, role, teamId });
      return "account";
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "email-used";
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return "invalid";
    throw error;
  }
}
