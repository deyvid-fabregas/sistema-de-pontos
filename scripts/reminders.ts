import "dotenv/config";
import nodemailer from "nodemailer";
import { db } from "../lib/db";
import { reminders } from "../lib/reminders";

async function run() {
  await reminders();
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) return;
  const port=Number(process.env.SMTP_PORT || 587);
  const mail=nodemailer.createTransport({host:process.env.SMTP_HOST,port,secure:port===465,requireTLS:port!==465,auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD}:undefined});
  const eligible={emailedAt:null,user:{active:true},OR:[{claimedAt:null},{claimedAt:{lt:new Date(Date.now()-900000)}}]};
  const jobs=await db.notification.findMany({where:eligible,include:{user:{select:{email:true}}},orderBy:{id:"asc"},take:100});
  for(const job of jobs){
    const claimedAt=new Date();
    if(!(await db.notification.updateMany({where:{id:job.id,...eligible},data:{claimedAt}})).count)continue;
    await mail.sendMail({from:process.env.SMTP_FROM,to:job.user.email,subject:"Ponto e Escala · Notificação",text:job.message,messageId:"<aviso-"+job.id+"@ponto.local>"});
    await db.notification.updateMany({where:{id:job.id,claimedAt},data:{emailedAt:new Date(),claimedAt:null}});
  }
}
run().catch(()=>{process.exitCode=1;console.error("Falha no processamento de lembretes ou e-mail.");}).finally(()=>db.$disconnect());
