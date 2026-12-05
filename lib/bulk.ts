import { db, lockTeam } from "./db";
import { audit } from "./audit";
import { changeShift, type Actor } from "./service";
import { addDays, validDay, weekOf } from "./time";
import { parsePlan } from "./work";

export async function saveHoliday(actor:Actor,day:string,name:string,remove:boolean) {
  if(actor.role!=="CEO") return "denied";
  if(!validDay(day) || !remove && (!name || name.length>191)) return "invalid";
  return db.$transaction(async tx=>{
    if(remove) await tx.holiday.deleteMany({where:{day}});
    else await tx.holiday.upsert({where:{day},create:{day,name},update:{name}});
    await audit(tx,actor,remove?"Remoção de feriado":"Cadastro de feriado","Feriado",day,undefined,{name});
    return "holiday";
  });
}

export async function saveTemplate(actor:Actor,name:string,start:string,end:string,pauses:string) {
  if(actor.role!=="SUPERVISOR" && actor.role!=="CEO") return "denied";
  const plan=parsePlan(start,end,pauses);
  if(!plan?.start || !plan.end || !name || name.length>191) return "invalid";
  const data={start:plan.start,end:plan.end,pauses:plan.pauses};
  await db.shiftTemplate.upsert({where:{creatorId_name:{creatorId:actor.id,name}},create:{creatorId:actor.id,name,...data},update:data});
  return "template";
}

type Batch = {team:number; person:number; start:string; end:string; source:string; template:number; weekdays:number[]; includeHolidays:boolean; confirmed:boolean};
class BatchError extends Error {}
export async function applySchedule(actor:Actor, input:Batch) {
  if(actor.role!=="SUPERVISOR" && actor.role!=="CEO") return "denied";
  if(!validDay(input.start) || !validDay(input.end) || input.end<input.start || input.end>addDays(input.start,365) || (!input.person && !input.team)) return "invalid";
  if(input.source && (!validDay(input.source) || weekOf(input.start)[0]!==input.start || addDays(input.start,6)!==input.end)) return "invalid";
  try {
    return await db.$transaction(async tx=>{
      const people=await tx.user.findMany({where:{active:true,...(input.person?{id:input.person}:{}),...(input.team?{teamId:input.team}:{}),...(actor.role==="SUPERVISOR"?{team:{supervisorId:actor.id},NOT:{id:actor.id},role:{not:"CEO"}}:{})},select:{id:true},orderBy:{id:"asc"}});
      if(!people.length) return "denied";
      for(const person of people) await tx.$queryRaw`SELECT id FROM User WHERE id=${person.id} FOR UPDATE`;
      if(input.team) {
        const team=await lockTeam(tx,input.team);
        if(!team || actor.role==="SUPERVISOR" && team.supervisorId!==actor.id) return "denied";
        if(await tx.user.count({where:{id:{in:people.map(p=>p.id)},teamId:input.team,active:true}})!==people.length) return "stale";
      }
      const template=input.source?null:await tx.shiftTemplate.findFirst({where:{id:input.template,creatorId:actor.id}});
      if(!input.source && (!template || !input.weekdays.length)) return "invalid";
      const holidays=input.includeHolidays?[]:await tx.holiday.findMany({where:{day:{gte:input.start,lte:input.end}}});
      const excluded=new Set(holidays.map(h=>h.day));
      const sourceWeek=input.source?weekOf(input.source):[];
      let changed=0;
      for(const person of people) {
        const source=input.source?await tx.shift.findMany({where:{userId:person.id,day:{in:sourceWeek}}}):[];
        for(let day=input.start,index=0;day<=input.end;day=addDays(day,1),index++) {
          if(excluded.has(day) || !input.source && !input.weekdays.includes(new Date(day).getUTCDay())) continue;
          const plan=input.source?source.find(s=>s.day===sourceWeek[index]):template;
          if(!plan) continue;
          const result=await changeShift(actor,person.id,day,plan.start??"",plan.end??"",plan.pauses,input.confirmed,tx);
          if(result==="shift") changed++;
          else if(result!=="unchanged") throw new BatchError(result);
        }
      }
      return changed?"shift":"unchanged";
    },{isolationLevel:"ReadCommitted",timeout:90000});
  } catch(error) {
    if(error instanceof BatchError) return error.message;
    throw error;
  }
}
