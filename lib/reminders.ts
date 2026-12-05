import { db, withLockedUser } from "./db";
import { addDays, dayKey } from "./time";
import { effective, plannedTimes } from "./work";
import { notify } from "./notifications";

export async function reminders(now = new Date()) {
  const today=dayKey(now);
  let cursor=0;
  for (;;) {
    const shifts=await db.shift.findMany({where:{id:{gt:cursor},start:{not:null},day:{gte:addDays(today,-2),lte:addDays(today,1)},user:{active:true}},orderBy:{id:"asc"},take:200});
    if(!shifts.length)break;
    for(const candidate of shifts) await withLockedUser(candidate.userId,async tx=>{
      const shift=await tx.shift.findFirst({where:{id:candidate.id,user:{active:true}}});
      if(!shift)return;
      const plan=plannedTimes(shift.day,shift);
      if(!plan || await tx.leave.count({where:{userId:shift.userId,status:"APPROVED",start:{lte:shift.day},end:{gte:shift.day}}}))return;
      const where={userId:shift.userId,day:shift.day};
      const events=effective(await tx.punch.findMany({where}),await tx.adjustment.findMany({where}));
      if(!events.has("IN") && +now >= +plan.start-600000 && now<plan.start) await notify(tx,shift.userId,"lembrete-"+shift.day,"Seu turno começa às "+shift.start+". Registre a entrada.");
      if(events.has("IN") && !events.has("OUT") && now>plan.end) await notify(tx,shift.userId,"saida-"+shift.day,"Sua jornada de "+shift.day+" está sem saída. Confira o histórico.");
    });
    cursor=shifts[shifts.length-1].id;
  }
}
