import { requiresTotp } from "./totp";
import { privacyVersion } from "./privacy";
import { digest } from "./access";
import { isIP } from "node:net";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const cookieName = "ponto_session";


export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    select: { expiresAt: true, user: { select: { id: true, name: true, email: true, role: true, teamId: true, mustChangePassword: true, active: true, totpEnabled:true, privacyVersion:true, privacyAcceptedAt:true } } },
  });
  return session?.user.active && session.expiresAt > new Date() ? session.user : null;
}

export async function requireUser(allowPasswordChange = false) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!allowPasswordChange && (user.mustChangePassword || user.privacyVersion !== privacyVersion || requiresTotp(user.role) && !user.totpEnabled)) redirect("/conta");
  const address = process.env.TRUST_PROXY_IP === "true" ? (await headers()).get("x-real-ip") : null;
  return { ...user, ip: address && isIP(address) ? address : undefined };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  jar.delete(cookieName);
}

export async function sessionDigest() {
  return digest((await cookies()).get(cookieName)?.value ?? "");
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  await logout();
  (await cookies()).set(cookieName, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt,
    secure: process.env.SESSION_SECURE_COOKIE !== "false" && process.env.NODE_ENV === "production",
  });
}
