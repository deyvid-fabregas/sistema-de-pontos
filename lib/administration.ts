import { Prisma, Role } from "@prisma/client";
import { audit } from "./audit";
import { db, lockTeam } from "./db";
import { hashPassword } from "./password";
import type { Actor } from "./service";
import { clock, dayKey, validClock, validDay } from "./time";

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

export async function setEntryWindow(actor: Actor, members: number | number[], day: string, window: { entryFrom: string; entryUntil: string } | null) {
  if (actor.role !== "CEO" && actor.role !== "SUPERVISOR") return "denied";
  const ids = [...new Set(Array.isArray(members) ? members : [members])].sort((a, b) => a - b);
  if (!ids.length || ids.some(id => !Number.isSafeInteger(id) || id < 1)) return "choose-members";
  if (!validDay(day)) return "invalid";
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`User\` WHERE id IN (${Prisma.join([...new Set([...ids, actor.id])])}) ORDER BY id FOR UPDATE`;
    const manager = await tx.user.findFirst({ where: { id: actor.id, active: true, role: actor.role }, select: { role: true } });
    if (!manager) return "denied";
    const eligible = await tx.user.findMany({
      where: { id: { in: ids }, active: true, role: manager.role === "SUPERVISOR" ? "EMPLOYEE" : { in: ["EMPLOYEE", "SUPERVISOR"] } },
      select: { teamId: true },
    });
    if (eligible.length !== ids.length) return "denied";
    if (manager.role === "SUPERVISOR") {
      if (eligible.some(person => person.teamId === null)) return "denied";
      const teamIds = [...new Set(eligible.map(person => person.teamId!))].sort((a, b) => a - b);
      for (const teamId of teamIds) {
        if ((await lockTeam(tx, teamId))?.supervisorId !== actor.id) return "denied";
      }
    }
    const now = new Date();
    if (day < dayKey(now) || (window && (!validClock(window.entryFrom) || !validClock(window.entryUntil)
      || window.entryFrom > window.entryUntil || (day === dayKey(now) && window.entryUntil < clock(now))))) return "invalid";
    const shifts = await tx.shift.findMany({ where: { userId: { in: ids }, day, start: { not: null } } });
    if (shifts.length !== ids.length) return "no-shift";
    const data = window ?? { entryFrom: null, entryUntil: null };
    const changed = shifts.filter(shift => shift.entryFrom !== data.entryFrom || shift.entryUntil !== data.entryUntil);
    if (!changed.length) return "unchanged";
    await tx.shift.updateMany({ where: { id: { in: changed.map(s => s.id) } }, data });
    await tx.auditLog.createMany({ data: changed.map(s => ({
      actorId: actor.id, ip: actor.ip, action: "Janela de entrada", targetType: "Escala", targetId: String(s.id),
      before: { userId: s.userId, day, entryFrom: s.entryFrom, entryUntil: s.entryUntil }, after: { userId: s.userId, day, ...data },
    })) });
    return "permission-saved";
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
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
