import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { managedTeams } from "../../../lib/service";
import { dayKey, duration } from "../../../lib/time";
import { selectedWeek, timeHistory } from "../../../lib/views";
import { DayLabel, Heading, WeekNav } from "../../ui";

export default async function Summary({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SUPERVISOR") redirect("/");
  const week = selectedWeek((await searchParams).semana);
  const teams = await managedTeams(user);
  const data = await timeHistory(teams.flatMap(team => team.members.map(member => member.id)), week[0], week[6]);
  const today = dayKey();
  return <>
    <Heading title="Resumo semanal" description="Compare as horas previstas com as realizadas e acompanhe pendências." />
    <WeekNav base="/resumo" week={week} />
    {teams.length === 0 && <p className="card">Nenhuma equipe sob sua responsabilidade.</p>}
    {teams.map(team => <section key={team.id} className="grid gap-4">
      <h2>{team.name}</h2>
      {team.members.map(person => <article key={person.id} className="card grid gap-3">
        <h3 className="text-lg font-bold">{person.name}</h3>
        <div className="overflow-x-auto">
          <table className="grid-table">
            <thead><tr><th scope="col">Dia</th><th scope="col">Previsto</th><th scope="col">Realizado</th><th scope="col">Situação</th></tr></thead>
            <tbody>{week.map(day => {
              const view = data(person.id, day);
              let incident = "";
              if (view.events.has("IN") && !view.events.has("OUT")) incident = "Entrada sem saída";
              else if (view.events.size && view.actual === null) incident = "Batidas incompletas";
              else if (day < today && view.expected > 0 && !view.events.size) incident = "Sem batidas";
              return <tr key={day}><td className="whitespace-nowrap"><DayLabel day={day} /></td>
                <td className="whitespace-nowrap">{duration(view.expected)}</td><td className="whitespace-nowrap">{view.actual === null ? "—" : duration(view.actual)}</td>
                <td><div className="flex flex-wrap gap-1">
                  {incident && <span className="warning px-2 py-1">{incident}</span>}
                  {view.pending > 0 && <span className="chip">{view.pending} ajuste(s) pendente(s)</span>}
                  {!incident && !view.pending && <span aria-label="Sem pendências">—</span>}
                </div></td></tr>;
            })}</tbody>
          </table>
        </div>
      </article>)}
      {team.members.length === 0 && <p className="small">Esta equipe ainda não tem integrantes.</p>}
    </section>)}
  </>;
}
