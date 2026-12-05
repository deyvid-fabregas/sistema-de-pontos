import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { monthlyReport, reportColumns, reportScope } from "../../../lib/reports";
import { dayKey } from "../../../lib/time";
import { PrintButton } from "../../print-button";

export default async function Report({ searchParams }: { searchParams: Promise<{ mes?: string; pessoa?: string; equipe?: string }> }) {
  const actor = await requireUser();
  const q = await searchParams;
  const month = q.mes ?? dayKey().slice(0,7);
  const people = await db.user.findMany({ where: reportScope(actor), select: { id: true, name: true, team: { select: { id: true, name: true } } }, orderBy: { name: "asc" } });
  const teams = new Map(people.flatMap(p => p.team ? [[p.team.id,p.team.name] as const] : []));
  const query = new URLSearchParams({ mes: month });
  if (q.pessoa) query.set("pessoa", q.pessoa);
  if (q.equipe) query.set("equipe", q.equipe);
  const rows = await monthlyReport(actor, month, q.pessoa ? Number(q.pessoa) : null, q.equipe ? Number(q.equipe) : null);
  return <><h1>Espelho de ponto · {month}</h1><form className="card grid gap-3 print:hidden"><label>Mês<input type="month" name="mes" defaultValue={month} required /></label>
    <label>Pessoa<select name="pessoa" defaultValue={q.pessoa}><option value="">Todas no meu escopo</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Equipe<select name="equipe" defaultValue={q.equipe}><option value="">Todas no meu escopo</option>{[...teams].map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label><button className="button">Consultar</button></form>
    {rows ? <><div className="flex gap-3 print:hidden"><a className="secondary" href={"/espelho/csv?" + query}>Baixar CSV</a><PrintButton /></div>
    <div className="table-scroll" role="region" aria-label="Espelho mensal" tabIndex={0}><table className="grid-table"><thead><tr>{reportColumns.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i) => <tr key={i}>{r.map((c,j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></> : <p>Nenhum registro disponível para os filtros.</p>}</>;
}
