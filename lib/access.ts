import { createHash, randomBytes } from "node:crypto";
import { matchingStep, openSecret, recoveryDigest } from "./totp";
import { audit } from "./audit";
import { db, withLockedUser } from "./db";
import { hashPassword, matchesPassword } from "./password";

export const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export function authenticate(email: string, password: string, ip?: string, code = "") {
  email = email.trim().toLowerCase();
  return db.$transaction(async tx => {
    const locks = [digest("email:" + email)];
    if (ip) locks.push(digest("ip:" + ip));
    for (const scope of locks.sort()) {
      await tx.$executeRaw`INSERT INTO LoginLock (scope) VALUES (${scope}) ON DUPLICATE KEY UPDATE scope=VALUES(scope)`;
    }
    // A desativação e a troca de senha adquirem este mesmo lock.
    await tx.$queryRaw`SELECT id FROM User WHERE email=${email} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { email } });
    const valid = await matchesPassword(password, user?.passwordHash);
    const now = new Date();
    const failed = { success: false, blocked: false, createdAt: { gte: new Date(+now - 90 * 60000) } };
    let blocked = false;
    for (const scope of (ip ? [{ email }, { ip }] : [{ email }])) {
      const failures = await tx.loginAttempt.findMany({ where: { ...scope, ...failed }, orderBy: { createdAt: "desc" }, take: 10, select: { createdAt: true } });
      const last = failures[0]?.createdAt;
      if (!last) continue;
      for (const [limit, windowMinutes, lockMinutes] of [[5, 15, 15], [10, 60, 30]]) {
        const first = failures[limit - 1]?.createdAt;
        if (first && +last - +first <= windowMinutes * 60000 && +now - +last < lockMinutes * 60000) blocked = true;
      }
    }
    let success = valid && !!user?.active && !blocked;
    if (success && user?.totpEnabled) {
      const step = user.totpSecret ? matchingStep(openSecret(user.totpSecret,user.id),code,user.lastTotpStep,+now) : null;
      if(step !== null) await tx.user.update({where:{id:user.id},data:{lastTotpStep:step}});
      else success = /^[0-9a-f]{24}$/i.test(code) && (await tx.recoveryCode.deleteMany({where:{userId:user.id,digest:recoveryDigest(code)}})).count===1;
    }
    await tx.loginAttempt.create({ data: { email, ip, blocked, success, createdAt: now } });
    await tx.loginEvent.create({ data: { email, success, ip, at: now } });
    if (!success || !user) return null;
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(+now + 12 * 3600000);
    await tx.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } });
    await tx.session.create({ data: { tokenHash: digest(token), userId: user.id, expiresAt } });
    return { token, expiresAt, mustChangePassword: user.mustChangePassword };
  }, { isolationLevel: "ReadCommitted", timeout: 15000 });
}

export function changePassword(userId: number, tokenHash: string, current: string, next: string) {
  return withLockedUser(userId, async tx => {
    const session = await tx.session.findFirst({ where: { userId, tokenHash, expiresAt: { gt: new Date() }, user: { active: true } }, include: { user: true } });
    if (!session || next.length < 10 || next.length > 128 || current.length > 128 || current === next || !await matchesPassword(current, session.user.passwordHash)) return false;
    await tx.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
    await tx.session.deleteMany({ where: { userId, tokenHash: { not: tokenHash } } });
    return true;
  });
}

export function setActive(actorId: number, userId: number, active: boolean, ip?: string) {
  return db.$transaction(async tx => {
    const chiefs = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM User WHERE role='CEO' AND active=true ORDER BY id FOR UPDATE`;
    if (!chiefs.some(user => user.id === actorId)) return "denied";
    await tx.$queryRaw`SELECT id FROM User WHERE id=${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (active && user?.anonymizedAt) return "denied";
    if (!user || user.active === active) return "unchanged";
    if (!active && user.role === "CEO" && chiefs.length === 1) return "last-ceo";
    if (!active && await tx.team.count({ where: { OR: [{ supervisorId: userId }, { reviewerId: userId }] } })) return "team-leader";
    await tx.user.update({ where: { id: userId }, data: { active, deactivatedAt: active ? null : new Date() } });
    if (!active) await tx.session.deleteMany({ where: { userId } });
    await audit(tx, { id: actorId, ip }, active ? "Reativação" : "Desativação", "Conta", userId, { active: !active }, { active });
    return "account-updated";
  }, { isolationLevel: "ReadCommitted" });
}
