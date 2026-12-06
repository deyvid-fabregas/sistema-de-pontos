import { db } from "../../../lib/db";
import { addDays, dayKey, duration } from "../../../lib/time";
import { timeHistory } from "../../../lib/views";

export async function Indicators({from,to,teamId,page}:{from:string;to:string;teamId?:number;page:number}) {
  const teams=await db.team.findMany({where:{id:teamId},orderBy:[{name:"asc"},{id:"asc"}],skip:teamId?0:(page-1)*25,take:25,select:{id:true,name:true}});
  const closed=await db.periodClose.findMany({where:{closedAt:{not:null},reopenedAt:null,month:{lte:to.slice(0,7)}},select:{month:true}});
  const today=dayKey();
  const indicators=[];
  for(const team of teams) {
    let absent=0,scheduled=0,late=0,extra=0,bank=0,cursor=0;
    for(;;) {
      const people=await db.user.findMany({where:{teamId:team.id,role:{not:"CEO"},id:{gt:cursor}},select:{id:true,role:true},orderBy:{id:"asc"},take:100});
      if(!people.length)break;
      const ids=people.map(p=>p.id);
      const roles=new Map(people.map(person=>[person.id,person.role] as const));
      const scope={teamId:team.id};
      const history=await timeHistory(ids,from,to,roles,scope);
      for(const id of ids)for(let day=from;day<=to;day=addDays(day,1)){
        const d=history(id,day);
        late+=d.late;extra+=d.extra;
        if(day<today && d.expected && !d.leave){scheduled++;if(!d.events.size)absent++;}
      }
      for(const {month} of closed){
        const first=month+"-01";
        const next=new Date(first);next.setUTCMonth(next.getUTCMonth()+1);
        const end=addDays(next.toISOString().slice(0,10),-1);
        const days=await timeHistory(ids,first,end,roles,scope);
        for(const id of ids)for(let day=first;day<=end && day<=to;day=addDays(day,1))bank+=days(id,day).balance;
      }
      cursor=ids[ids.length-1];
    }
    indicators.push({name:team.name,absent,scheduled,late,extra,bank});
  }
  const peak=Math.max(1,...indicators.flatMap(row=>[row.late,row.extra,Math.abs(row.bank)]));
  return <section className="card grid gap-3"><h2>Indicadores por equipe</h2><p className="small">{from} a {to}</p>{indicators.map(r=><article key={r.name} className="grid gap-1"><h3>{r.name}</h3><p>Ausências · {r.absent} de {r.scheduled} dias previstos ({r.scheduled?Math.round(100*r.absent/r.scheduled):0}%)</p>{[["Atrasos",r.late],["Horas extras",r.extra],["Banco de horas",r.bank]].map(([label,value])=><div key={label}><p>{label} · {duration(Number(value))}</p><meter aria-label={String(label)} min={0} max={peak} value={Math.abs(Number(value))}/></div>)}</article>)}</section>;
}
