import { Balances } from "../../balances";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import Link from "next/link";
import { dayKey, duration } from "../../../lib/time";
import { attendanceIssue, selectedWeek, timeHistory } from "../../../lib/views";
import { DayLabel, EmptyState, Heading, WeekNav } from "../../ui";

export default async function Summary({ searchParams }: { searchParams: Promise<{ semana?: string; mes?:string; pagina?:string }> }) {
  const user = await requireUser();
  if (user.role !== "SUPERVISOR" && user.role !== "REVIEWER") redirect("/");
  const query=await searchParams;
  const week = selectedWeek(query.semana);
  const reviewing = user.role === "REVIEWER";
  const scope = reviewing
    ? { role: "SUPERVISOR" as const, ledTeams: { some: { reviewerId: user.id } } }
    : { team: { supervisorId: user.id }, role: { not: "CEO" as const } };
  const page = Math.min(100000, Math.max(1, Math.trunc(Number(query.pagina) || 1)));
  const records = await db.user.findMany({
    where: { ...scope, active: true },
    select: { id: true, name: true, role: true, team: { select: { id: true, name: true } },
      ledTeams: { where: { reviewerId: user.id }, select: { id: true, name: true } } },
    skip: (page - 1) * 30, take: 31, orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const people = records.slice(0, 30);
  const groups = new Map<number, { id: number; name: string; members: typeof people }>();
  for (const person of people) {
    const visibleTeams = reviewing ? person.ledTeams : person.team ? [person.team] : [];
    for (const team of visibleTeams) {
      const group = groups.get(team.id) ?? { ...team, members: [] };
      group.members.push(person);
      groups.set(team.id, group);
    }
  }
  const teams = [...groups.values()];
  const href = (n: number) => "?" + new URLSearchParams({ ...query, pagina: String(n) });
  const roles = new Map(people.map(person => [person.id, person.role] as const));
  const data = await timeHistory(people.map(person => person.id), week[0], week[6], roles, scope);
  const today = dayKey();
  return <>
    <Heading title="Resumo semanal" description="Compare as horas previstas com as realizadas e acompanhe pendências." />
    <WeekNav base="/resumo" week={week} />
    <form className="card flex gap-3 items-end"><input type="hidden" name="semana" value={week[0]}/><label>Mês do resumo<input type="month" name="mes" defaultValue={query.mes??week[0].slice(0,7)}/></label><button className="secondary">Consultar mês</button></form>
    <div className="flex gap-2">{page > 1 && <Link className="secondary" href={href(page - 1)}>Anterior</Link>}{records.length > 30 && <Link className="secondary" href={href(page + 1)}>Próxima</Link>}</div>
    <Balances selectedMonth={query.mes} people={people} week={week} scope={scope} />
    {teams.length === 0 && <EmptyState>Nenhuma equipe sob sua responsabilidade.</EmptyState>}
    {teams.map(team => <section key={team.id} className="grid gap-4">
      <h2>{team.name}</h2>
      {team.members.map(person => <article key={person.id} className="card grid gap-3">
        <h3 className="text-lg font-bold">{person.name}</h3>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Horas e pendências da semana">
          <table className="grid-table">
            <thead><tr><th scope="col">Dia</th><th scope="col">Previsto</th><th scope="col">Realizado</th><th scope="col">Situação</th></tr></thead>
            <tbody>{week.map(day => {
              const view = data(person.id, day);
              const incident = attendanceIssue(person.role, day, today, view);
              return <tr key={day}><td className="whitespace-nowrap"><DayLabel day={day} /></td>
                <td className="whitespace-nowrap">{duration(view.expected)}</td><td className="whitespace-nowrap">{view.actual === null ? "—" : duration(view.actual)}</td>
                <td><div className="flex flex-wrap gap-1">
                  {incident && <span className="chip chip-danger">{incident}</span>}
                  {view.pendingAttestation && <span className="chip chip-pending">Atestado em análise</span>}
                  {view.pending > 0 && <span className="chip chip-pending">{view.pending} ajuste(s) pendente(s)</span>}
                  {!incident && !view.pending && !view.pendingAttestation && <span className={view.actual === null ? "chip" : "chip chip-success"}>Sem pendências</span>}
                </div></td></tr>;
            })}</tbody>
          </table>
        </div>
      </article>)}
      {team.members.length === 0 && <EmptyState>Esta equipe ainda não tem integrantes.</EmptyState>}
    </section>)}
  </>;
}
