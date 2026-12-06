import { Prisma } from "@prisma/client";
import { db } from "./db";
import { hashPassword } from "./password";

export class ProvisioningError extends Error {}

export async function createCeo(name: string, email: string, password: string, allowAnother = false) {
  name = name.trim();
  email = email.trim().toLowerCase();
  if (!name || name.length > 191) throw new ProvisioningError("Informe um nome de até 191 caracteres.");
  if (email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ProvisioningError("Informe um e-mail válido.");
  if (password.length < 10 || password.length > 128) throw new ProvisioningError("A senha deve ter entre 10 e 128 caracteres.");
  const passwordHash = await hashPassword(password);
  try {
    return await db.$transaction(async tx => {
      await tx.$executeRaw`INSERT INTO LoginLock (scope) VALUES ('admin:first-ceo') ON DUPLICATE KEY UPDATE scope=VALUES(scope)`;
      if (await tx.user.findUnique({ where: { email } })) throw new ProvisioningError("E-mail já cadastrado.");
      if (!allowAnother && await tx.user.count({ where: { role: "CEO", active: true } })) {
        throw new ProvisioningError("Já existe CEO ativo. Use --permitir-outro para criar mais um.");
      }
      const user = await tx.user.create({ data: { name, email, passwordHash, role: "CEO", active: true, mustChangePassword: true }, select: { id: true } });
      await tx.auditLog.create({ data: { action: "Criação de CEO", targetType: "Conta", targetId: String(user.id), after: { origem: "script de administração", role: "CEO" } } });
      return user.id;
    }, { isolationLevel: "ReadCommitted" });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new ProvisioningError("E-mail já cadastrado.");
    throw error;
  }
}
