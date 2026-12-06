import { Prisma, Role } from "@prisma/client";
import { db, lockTeam } from "./db";
import { audit } from "./audit";
import { hashPassword } from "./password";
import type { Actor } from "./service";

export async function editAccount(actor: Actor, userId: number, name: string, email: string, role: string, password?: string) {
  if (actor.role !== "CEO") return "denied";
  email = email.trim().toLowerCase();
  if (password === undefined && (name.length < 3 || name.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191 || !Object.hasOwn(Role, role))) return "invalid";
  if (password !== undefined && (password.length < 10 || password.length > 128)) return "invalid";
  try {
    return await db.$transaction(async tx => {
      const chiefs = await tx.$queryRaw<{id:number}[]>`SELECT id FROM User WHERE role='CEO' AND active=true ORDER BY id FOR UPDATE`;
      if (!chiefs.some(c => c.id === actor.id)) return "denied";
      await tx.$queryRaw`SELECT id FROM User WHERE id=${userId} FOR UPDATE`;
      const user = await tx.user.findUnique({ where: { id:userId } });
      if (!user || user.anonymizedAt) return "invalid";
      if (password !== undefined) {
        const { matchesPassword } = await import("./password");
        if (await matchesPassword(password,user.passwordHash)) return "invalid";
        await tx.user.update({ where: { id:userId }, data: { passwordHash:await hashPassword(password), mustChangePassword:true } });
        await tx.session.deleteMany({ where: { userId } });
        await audit(tx,actor,"Redefinição de senha","Conta",userId);
      } else {
        if (user.role !== role) {
          if (user.active && user.role === "CEO" && chiefs.length === 1) return "last-ceo";
          if (await tx.team.count({ where: { OR:[{supervisorId:userId},{reviewerId:userId}] } })) return "team-leader";
          await tx.session.deleteMany({ where:{userId} });
        }
        const data = {name,email,role:role as Role,teamId:role === "CEO" ? null : user.teamId};
        await tx.user.update({where:{id:userId},data});
        await audit(tx,actor,user.role === role ? "Edição de conta" : "Troca de papel","Conta",userId,{name:user.name,email:user.email,role:user.role,teamId:user.teamId},data);
      }
      return "account-updated";
    }, { isolationLevel:"ReadCommitted" });
  } catch(error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "email-used";
    throw error;
  }
}

export async function editTeam(actor: Actor, id: number, operation: string, name: string, reviewerId: number) {
  if (actor.role !== "CEO") return "denied";
  try {
    return await db.$transaction(async tx => {
      if (operation === "reviewer") await tx.$queryRaw`SELECT id FROM User WHERE id=${reviewerId} FOR UPDATE`;
      if (!await lockTeam(tx,id)) return "invalid";
      const team = await tx.team.findUniqueOrThrow({where:{id}});
      if (operation === "delete") {
        if (await tx.user.count({where:{teamId:id}})) return "team-not-empty";
        await tx.team.delete({where:{id}});
        await audit(tx,actor,"Exclusão de equipe","Equipe",id,{name:team.name,supervisorId:team.supervisorId,reviewerId:team.reviewerId});
      } else if (operation === "rename" && name.length >= 2 && name.length <= 191) {
        await tx.team.update({where:{id},data:{name}});
        await audit(tx,actor,"Renomeação","Equipe",id,{name:team.name},{name});
      } else if (operation === "reviewer" && await tx.user.count({where:{id:reviewerId,active:true,role:"REVIEWER"}})) {
        await tx.team.update({where:{id},data:{reviewerId}});
        await audit(tx,actor,"Troca de responsável por ajustes","Equipe",id,{reviewerId:team.reviewerId},{reviewerId});
      } else return "invalid";
      return "team-updated";
    }, {isolationLevel:"ReadCommitted"});
  } catch(error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "team-name-used";
    throw error;
  }
}
