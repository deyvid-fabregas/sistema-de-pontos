import { Prisma, Role } from "@prisma/client";
import { db } from "./db";
import { hashPassword } from "./password";
import type { Actor } from "./service";

export async function administrationDirectory(actor: Actor) {
  if (actor.role !== "CEO") return null;
  const [people, teams] = await Promise.all([
    db.user.findMany({
      select: { id: true, name: true, email: true, role: true, teamId: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
    db.team.findMany({
      select: { id: true, name: true, supervisor: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);
  return { people, teams };
}

export async function createAccount(actor: Actor, name: string, email: string, password: unknown, roleName: string, teamId: number | null) {
  if (actor.role !== "CEO") return "denied";
  if (name.length < 3 || name.length > 191 || email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || typeof password !== "string" || password.length < 8 || password.length > 128
    || !Object.values(Role).some(role => role === roleName) || teamId === 0) return "invalid";

  const role = roleName as Role;
  if (teamId !== null && (role === "CEO" || !await db.team.findUnique({ where: { id: teamId }, select: { id: true } }))) return "invalid";
  const passwordHash = await hashPassword(password);
  try {
    await db.user.create({ data: { name, email, passwordHash, role, teamId } });
    return "account";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "email-used";
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return "invalid";
    throw error;
  }
}
