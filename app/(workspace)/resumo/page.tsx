import { Balances } from "../../balances";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { managedTeams } from "../../../lib/service";
import { dayKey, duration } from "../../../lib/time";
import { attendanceIssue, selectedWeek, timeHistory } from "../../../lib/views";
import { DayLabel, EmptyState, Heading, WeekNav } from "../../ui";

export default async function Summary({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SUPERVISOR" && user.role !== "REVIEWER") redirect("/");
  const week = selectedWeek((await searchParams).semana);
  const scope = user.role === "REVIEWER" ? {role:"SUPERVISOR" as const,team:{reviewerId:user.id}} : {team:{supervisorId:user.id},role:{not:"CEO" as const}};
  const teams = user.role === "REVIEWER" ? await db.team.findMany({where:{reviewerId:user.id},include:{members:{where:{role:"SUPERVISOR"},select:{id:true,name:true,role:true}}}}) : await managedTeams(user);
  const data = await timeHistory(teams.flatMap(team => team.members.map(member => member.id)), week[0], week[6],
    scope);
  const today = dayKey();
  return <>
    <Heading title="Resumo semanal" description="Compare as horas previstas com as realizadas e acompanhe pendências." />
    <WeekNav base="/resumo" week={week} />
    <Balances people={teams.flatMap(team => team.members)} week={week} scope={scope} />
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
                  {view.pending > 0 && <span className="chip chip-pending">{view.pending} ajuste(s) pendente(s)</span>}
                  {!incident && !view.pending && <span className={view.actual === null ? "chip" : "chip chip-success"}>Sem pendências</span>}
                </div></td></tr>;
            })}</tbody>
          </table>
        </div>
      </article>)}
      {team.members.length === 0 && <EmptyState>Esta equipe ainda não tem integrantes.</EmptyState>}
    </section>)}
  </>;
}
