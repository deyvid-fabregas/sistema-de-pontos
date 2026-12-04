import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const cookieName = "ponto_session";
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    select: { expiresAt: true, user: { select: { id: true, name: true, email: true, role: true, teamId: true } } },
  });
  return session && session.expiresAt > new Date() ? session.user : null;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  jar.delete(cookieName);
}

export async function startSession(userId: number) {
  await logout();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 12 * 3600000);
  await db.session.create({ data: { tokenHash: digest(token), userId, expiresAt } });
  (await cookies()).set(cookieName, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt,
    secure: process.env.SESSION_SECURE_COOKIE !== "false" && process.env.NODE_ENV === "production",
  });
}
