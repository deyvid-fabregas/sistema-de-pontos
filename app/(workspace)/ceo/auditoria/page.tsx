import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "../../../../lib/auth";
import { db } from "../../../../lib/db";
import { clock, dayKey } from "../../../../lib/time";

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string; tipo?: string }> }) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const query = await searchParams;
  const page = Math.min(100000, Math.max(1, Math.trunc(Number(query.pagina) || 1)));
  const term = (query.q ?? "").slice(0,191);
  const login = query.tipo === "login";
  const options = { skip: (page-1)*30, take: 31, orderBy: { id: "desc" as const } };
  const rows = login ? (await db.loginEvent.findMany({ ...options, where: { OR: [{ email: { contains: term } }, { ip: { contains: term } }] } })).map(r => ({ id:r.id, at:r.at, title:r.success ? "Login aceito" : "Login recusado", text:r.email + " · IP " + (r.ip ?? "indisponível"), details:"" }))
    : (await db.auditLog.findMany({ ...options, where: { OR: [{ targetType: { contains: term } }, { action: { contains: term } }, { targetId: { equals: term } }] } })).map(r => ({ id:r.id, at:r.at, title:r.action, text:r.targetType + " " + r.targetId + " · Autor " + (r.actorId ?? "script de administração") + " · IP " + (r.ip ?? "indisponível"), details:JSON.stringify({ antes:r.before, depois:r.after }) }));
  const href = (n:number) => "?" + new URLSearchParams({ q:term, tipo:login ? "login" : "audit", pagina:String(n) });
  return <><h1>Auditoria</h1><form className="card grid gap-3"><label>Registros<select name="tipo" defaultValue={login ? "login" : "audit"}><option value="audit">Operações</option><option value="login">Acessos</option></select></label>
    <label>Buscar por ação, alvo, e-mail ou IP<input name="q" defaultValue={term}/></label><button className="button">Filtrar</button></form>
    {rows.slice(0,30).map(r => <article className="card" key={r.id}><h2>{r.title}</h2><p>{dayKey(r.at)} · {clock(r.at)} · {r.text}</p>{r.details && <p className="small break-all">{r.details}</p>}</article>)}
    <div className="flex gap-3">{page>1 && <Link className="secondary" href={href(page-1)}>Anterior</Link>}{rows.length>30 && <Link className="secondary" href={href(page+1)}>Próxima</Link>}</div></>;
}
