import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
export async function GET() {
  const user=await requireUser();
  const data=await db.user.findUniqueOrThrow({where:{id:user.id},select:{id:true,name:true,email:true,role:true,teamId:true,privacyVersion:true,privacyAcceptedAt:true,shifts:{include:{edits:true}},punches:true,requests:true,leaves:true,notifications:{select:{message:true,createdAt:true,readAt:true}},sessions:{select:{expiresAt:true}}}});
  const accesses=await db.loginEvent.findMany({where:{email:user.email},select:{at:true,ip:true,success:true}});
  return Response.json({...data,accesses},{headers:{"Cache-Control":"private, no-store","Content-Disposition":'attachment; filename="meus-dados.json"'}});
}
