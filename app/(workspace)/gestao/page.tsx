import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { dayKey } from "../../../lib/time";
import { Notice, roleName } from "../../ui";
import { manage } from "./actions";
import { ImportEmployees } from "./import";

export default async function Management({ searchParams }: {searchParams:Promise<{q?:string;pagina?:string;aviso?:string}>}) {
  const actor=await requireUser();
  const chief=actor.role==="CEO";
  if(!chief && actor.role!=="SUPERVISOR")redirect("/");
  const q=await searchParams;
  const term=(q.q??"").slice(0,191);
  const page=Math.min(100000,Math.max(1,Math.trunc(Number(q.pagina)||1)));
  const [teams,people,reviewers,templates,holidays]=await Promise.all([
    db.team.findMany({where:chief?{}:{supervisorId:actor.id},orderBy:{name:"asc"}}),
    db.user.findMany({where:{...(chief?{}:{team:{supervisorId:actor.id},active:true}),OR:[{name:{contains:term}},{email:{contains:term}}]},select:{id:true,name:true,email:true,role:true,active:true},orderBy:[{name:"asc"},{id:"asc"}],skip:(page-1)*25,take:26}),
    chief?db.user.findMany({where:{active:true,role:"REVIEWER"},select:{id:true,name:true}}):[],
    db.shiftTemplate.findMany({where:{creatorId:actor.id},orderBy:{name:"asc"}}),db.holiday.findMany({orderBy:{day:"asc"}})
  ]);
  const teamSelect=<label>Equipe<select name="team"><option value="">Somente a pessoa selecionada</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>;
  const href=(n:number)=>"/gestao?"+new URLSearchParams({pagina:String(n),q:term});
  return <><h1>Gestão de pessoal e escalas</h1><Notice code={q.aviso}/><form className="card flex flex-wrap items-end gap-3"><label>Buscar nome ou e-mail<input name="q" defaultValue={term}/></label><button className="secondary">Buscar</button></form>
    <section className="card grid gap-3"><h2>Contas</h2>{people.slice(0,25).map(p=><details key={p.id}><summary>{p.name} · {roleName[p.role]} · {p.active?"Ativa":"Inativa"}</summary>{chief && <>
      {!p.active && <form action={manage} className="grid gap-2"><input type="hidden" name="person" value={p.id}/><label className="check-row"><input name="confirm" type="checkbox" required/>Confirmo a anonimização irreversível do cadastro após a retenção.</label><button name="op" value="anonymize" className="secondary">Anonimizar cadastro</button></form>}
      <form className="grid gap-2" action={manage}><input type="hidden" name="person" value={p.id}/><label>Nome<input name="name" defaultValue={p.name} required/></label><label>E-mail<input type="email" name="email" defaultValue={p.email} required/></label><label>Papel<select name="role" defaultValue={p.role}>{Object.entries(roleName).map(([r,n])=><option key={r} value={r}>{n}</option>)}</select></label><button className="secondary" name="op" value="account">Salvar conta</button></form>
      <form className="grid gap-2" action={manage}><input type="hidden" name="person" value={p.id}/><label>Nova senha temporária<input type="password" name="password" minLength={10} maxLength={128} autoComplete="new-password" required/></label><button className="secondary" name="op" value="reset">Redefinir senha</button></form></>}</details>)}
      <div className="flex gap-2">{page>1 && <Link className="secondary" href={href(page-1)}>Anterior</Link>}{people.length>25 && <Link className="secondary" href={href(page+1)}>Próxima</Link>}</div></section>
    {chief && <section className="card grid gap-4"><h2>Equipes</h2>{teams.map(t=><details key={t.id}><summary>{t.name}</summary><form className="grid gap-2" action={manage}><input type="hidden" name="team" value={t.id}/>
      <label>Nome da equipe<input name="name" defaultValue={t.name}/></label><button className="secondary" name="op" value="rename">Renomear equipe</button><label>Responsável por ajustes<select name="reviewer" defaultValue={t.reviewerId}>{reviewers.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button name="op" value="reviewer" className="secondary">Alterar responsável</button></form>
      <form action={manage} className="grid gap-2"><input type="hidden" name="team" value={t.id}/><label>Latitude<input type="number" step="any" name="lat" defaultValue={t.latitude??""}/></label><label>Longitude<input type="number" step="any" name="lon" defaultValue={t.longitude??""}/></label><label>Raio em metros<input type="number" name="radius" defaultValue={t.radius??""}/></label><label>IPs permitidos separados por vírgula<textarea name="ips" defaultValue={t.allowedIps??""}/></label><label>Modo<select name="mode" defaultValue={t.locationMode}><option>REGISTRAR</option><option>BLOQUEAR</option></select></label><button name="op" value="location" className="secondary">Salvar política de localização</button></form>
      <form action={manage}><input type="hidden" name="team" value={t.id}/><button name="op" value="delete" className="secondary">Excluir equipe vazia</button></form></details>)}</section>}
    <ImportEmployees/>
    <form className="card grid gap-3" action={manage}><h2>Modelo de turno</h2><label>Nome<input name="name" required/></label><label>Entrada<input type="time" name="start" required/></label><label>Saída<input type="time" name="end" required/></label><label>Pausas<input name="pauses" placeholder="12:00-13:00"/></label><button name="op" value="template" className="button">Salvar modelo</button></form>
    <form className="card grid gap-3" action={manage}><h2>Escala em lote</h2>{teamSelect}<label>Pessoa<select name="person"><option value="">Equipe inteira</option>{people.slice(0,25).filter(p=>p.active && (chief||p.id!==actor.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>Início do destino<input type="date" name="start" required/></label><label>Fim do destino<input type="date" name="end" required/></label>
      <label>Semana de origem (para copiar, use segunda a domingo no destino)<input type="date" name="source"/></label>
      <label>Modelo para aplicação recorrente<select name="template"><option value="">Selecione</option>{templates.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
      <fieldset className="flex flex-wrap gap-x-4"><legend>Dias da semana do modelo</legend>{["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"].map((s,i)=><label key={s} className="check-row"><input type="checkbox" name="weekday" value={i}/>{s}</label>)}</fieldset>
      <label className="check-row"><input type="checkbox" name="holidays"/>Incluir feriados</label><label className="check-row"><input type="checkbox" name="confirmed"/>Salvar mesmo assim se houver avisos de conformidade</label><button className="button" name="op" value="batch">Aplicar escala</button></form>
    {chief && <section className="card grid gap-3"><h2>Feriados</h2><form action={manage} className="grid gap-2"><label>Data<input type="date" name="day" defaultValue={dayKey()} required/></label><label>Nome<input name="name" required/></label><button className="secondary" name="op" value="holiday">Salvar feriado</button></form>{holidays.map(h=><form key={h.day} action={manage}><input type="hidden" name="day" value={h.day}/>{h.day} · {h.name} <button className="secondary" name="op" value="remove-holiday">Remover</button></form>)}</section>}
  </>;
}
