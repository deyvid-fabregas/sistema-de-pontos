import { randomUUID } from "node:crypto";
import { withLockedUser } from "./db";
import { audit } from "./audit";
import { hashPassword } from "./password";
import type { Actor } from "./service";

export const privacyVersion = "2026-12-05";
export function anonymize(actor:Actor,id:number) {
  if(actor.role!=="CEO")return Promise.resolve("denied");
  const raw=process.env.RETENTION_DAYS;
  if(!raw || !/^[1-9]\d{0,4}$/.test(raw))return Promise.resolve("retention");
  return withLockedUser(id,async tx=>{
    const user=await tx.user.findUnique({where:{id}});
    if(!user || user.active || user.anonymizedAt || !user.deactivatedAt || +user.deactivatedAt+Number(raw)*86400000>Date.now())return "retention";
    await tx.session.deleteMany({where:{userId:id}});
    await tx.recoveryCode.deleteMany({where:{userId:id}});
    await tx.notification.deleteMany({where:{userId:id}});
    await tx.user.update({where:{id},data:{name:"Conta anonimizada",email:randomUUID()+"@anon.invalid",passwordHash:await hashPassword(randomUUID()),totpEnabled:false,totpSecret:null,lastTotpStep:null,anonymizedAt:new Date(),mustChangePassword:false,teamId:null}});
    await audit(tx,actor,"Anonimização cadastral","Conta",id);
    return "anonymized";
  });
}
