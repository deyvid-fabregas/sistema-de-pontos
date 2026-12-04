import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { managedTeams } from "../../../lib/service";
import { selectedWeek, weeklyShifts } from "../../../lib/views";
import { saveShift } from "../../actions";
import { DayLabel, Heading, Notice, PlanDetails, WeekNav } from "../../ui";

export default async function TeamSchedule({ searchParams }: { searchParams: Promise<{ semana?: string; pessoa?: string; aviso?: string }> }) {
  const user = await requireUser();
  if (user.role !== "SUPERVISOR") redirect("/");
  const query = await searchParams;
  const week = selectedWeek(query.semana);
  const teams = await managedTeams(user);
  const members = teams.flatMap(team => team.members);
  const member = members.find(item => String(item.id) === query.pessoa) ?? members[0];
  const shifts = member ? await weeklyShifts(member.id, week) : [];
  return <>
    <Heading title="Escalas da equipe" description="Selecione uma pessoa e edite os dias da semana." />
    <Notice code={query.aviso} />
    {!member ? <p className="card">Nenhum integrante cadastrado nas suas equipes.</p> : <>
      <div className="card grid gap-4">
        <form action="/equipe" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="semana" value={week[0]} />
          <label className="min-w-0 flex-1">Pessoa<select name="pessoa" defaultValue={member.id}>
            {teams.map(team => <optgroup key={team.id} label={team.name}>{team.members.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}
          </select></label>
          <button className="secondary">Ver escala</button>
        </form>
        <WeekNav base="/equipe" week={week} member={member.id} />
      </div>
      <p className="small">Informe pausas como 12:00-13:00, 15:00-15:15. Para marcar folga, deixe os três campos vazios.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {week.map(day => {
          const shift = shifts.find(item => item.day === day);
          return <section key={day} className="card grid content-start gap-3">
            <h2><DayLabel day={day} /></h2><PlanDetails plan={shift} />
            <form action={saveShift} className="grid gap-3">
              <input type="hidden" name="day" value={day} /><input type="hidden" name="member" value={member.id} />
              <div className="grid grid-cols-2 gap-2">
                <label>Entrada<input type="time" name="start" defaultValue={shift?.start ?? ""} /></label>
                <label>Saída<input type="time" name="end" defaultValue={shift?.end ?? ""} /></label>
              </div>
              <label>Pausas<input name="pauses" maxLength={95} defaultValue={shift?.pauses ?? ""} placeholder="12:00-13:00" /></label>
              <button className="button">Salvar dia</button>
            </form>
          </section>;
        })}
      </div>
    </>}
  </>;
}
