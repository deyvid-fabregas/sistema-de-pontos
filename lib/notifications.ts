import type { Prisma, Role } from "@prisma/client";

export function notify(tx: Prisma.TransactionClient, userId: number, eventKey: string, message: string) {
  return tx.notification.createMany({ data: [{userId,eventKey,message}], skipDuplicates:true });
}

export async function notifyApprovers(tx: Prisma.TransactionClient, user: {id:number;role:Role;teamId:number|null}, key:string) {
  const team=user.teamId ? await tx.team.findUnique({where:{id:user.teamId}}) : null;
  const primary=team && (user.role==="EMPLOYEE" ? team.supervisorId : user.role==="SUPERVISOR" ? team.reviewerId : null);
  const recipients=await tx.user.findMany({where:{active:true,id:{not:user.id},...(primary?{OR:[{id:primary},{role:"CEO"}]}:{role:"CEO"})},select:{id:true}});
  if(recipients.length) await tx.notification.createMany({data:recipients.map(r=>({userId:r.id,eventKey:key,message:"Há um novo pedido aguardando sua decisão."})),skipDuplicates:true});
}
