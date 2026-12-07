import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { withAttachment } from "../../../lib/attachments";
import { decideLeave, decisionScope, saveLeave } from "../../../lib/leaves";
import { dayKey } from "../../../lib/time";
import { AdjustmentStatus, Heading, Notice } from "../../ui";
import { LeaveTypeControl } from "./leave-type-control";

const types = { FOLGA: "Folga", FERIAS: "Férias", ABONO: "Abono", ATESTADO: "Atestado", AFASTAMENTO: "Afastamento" };
async function save(data: FormData) {
  "use server";
  const actor = await requireUser();
  const text = (key: string) => String(data.get(key) ?? "").trim();
  const id = Number(text("person"));
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) redirect("/afastamentos?aviso=invalid");
  const type = text("type");
  const code = await withAttachment(data.get("attachment"), key => saveLeave(actor, id, type, text("start"), text("end"), text("reason"), key), type === "ATESTADO" ? "attestation" : "general");
  const notice = code === "denied" && actor.role === "CEO" && id === actor.id && type === "ATESTADO" ? "ceo-no-approver" : code;
  redirect("/afastamentos?aviso=" + notice);
}
async function decide(data: FormData) {
  "use server";
  const actor = await requireUser();
  const id = Number(data.get("id"));
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) redirect("/afastamentos?aviso=invalid");
  const code = await decideLeave(actor, id, String(data.get("status")));
  redirect("/afastamentos?aviso=" + code);
}
export default async function Leaves({ searchParams }: { searchParams: Promise<{ aviso?: string; pagina?: string }> }) {
  const actor = await requireUser();
  const manager = actor.role === "CEO" || actor.role === "SUPERVISOR";
  const scope = decisionScope(actor);
  const query=await searchParams;
  const page=Math.min(100000,Math.max(1,Math.trunc(Number(query.pagina)||1)));
  const people = manager ? await db.user.findMany({ where: { active: true, ...(actor.role === "CEO" ? {} : { team: { supervisorId: actor.id }, id: { not: actor.id } }) }, select: { id: true, name: true }, orderBy: { name: "asc" } }) : [];
  const rows = await db.leave.findMany({ where: { OR: [{ userId: actor.id }, { user: scope }] }, include: { user: { select: { name: true } } }, orderBy: { id: "desc" },skip:(page-1)*30,take:31 });
  return <><Heading title="Afastamentos" description="Solicite folga, férias ou atestado e acompanhe a decisão." /><Notice code={query.aviso} />
    {[false, ...(manager ? [true] : [])].map(direct => <form key={String(direct)} action={save} className="card grid gap-3 sm:grid-cols-2"><h2>{direct ? "Lançamento direto" : "Meu pedido"}</h2>
      {direct ? <label>Pessoa<select name="person" required>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label> : <input type="hidden" name="person" value={actor.id} />}
      <LeaveTypeControl options={Object.entries(types)
        .filter(([key]) => direct ? !["FOLGA", "FERIAS"].includes(key) : ["FOLGA", "FERIAS", "ATESTADO"].includes(key))
        .map(([value, label]) => ({ value, label }))} />
      <label>Início<input type="date" name="start" defaultValue={dayKey()} required /></label><label>Fim<input type="date" name="end" defaultValue={dayKey()} required /></label>
      <label>Motivo<textarea name="reason" minLength={5} maxLength={500} required /></label>
      <button className="button">{direct ? "Registrar afastamento" : "Enviar pedido"}</button></form>)}
    <div className="flex gap-2">{page>1 && <Link className="secondary" href={"?pagina="+(page-1)}>Anterior</Link>}{rows.length>30 && <Link className="secondary" href={"?pagina="+(page+1)}>Próxima</Link>}</div>
    {rows.slice(0,30).map(row => <article key={row.id} className="card grid gap-2"><h2>{row.user.name} · {types[row.type]}</h2><p>Período: {row.start} a {row.end} · {row.reason}</p><p className="flex items-center gap-2">Status <AdjustmentStatus status={row.status} /></p>
      {row.attachmentKey && <a className="secondary" href={"/anexos/" + row.attachmentKey}>Baixar anexo</a>}
      {row.status === "PENDING" && row.userId !== actor.id && <form action={decide} className="flex gap-2"><input type="hidden" name="id" value={row.id} /><button name="status" value="APPROVED" className="button">Aprovar</button><button name="status" value="REJECTED" className="secondary">Recusar</button></form>}
    </article>)}</>;
}
