import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { db } from "../../../lib/db";
import { requireUser } from "../../../lib/auth";
import { managedTeams } from "../../../lib/service";
import { historyRange, selectedWeek, timeHistory, weeklyShifts } from "../../../lib/views";
import { saveShift } from "../../actions";
import { PointHistory } from "../../point-history";
import { DayLabel, EmptyState, Heading, Notice, PlanDetails, WeekNav } from "../../ui";
import { createEmployee, linkEmployee, unlinkEmployee } from "./actions";
import { EntryWindows } from "../entry-windows";
import { dayKey, validDay } from "../../../lib/time";

export default async function TeamSchedule({ searchParams }: {
  searchParams: Promise<{ semana?: string; start?: string; end?: string; pauses?: string; pessoa?: string; aviso?: string; inicio?: string; fim?: string; dia?: string; autorizacao?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "SUPERVISOR") redirect("/");
  const query = await searchParams;
  const week = selectedWeek(query.semana);
  const holidays = await db.holiday.findMany({where:{day:{in:week}}});
  const teams = await managedTeams(user);
  const members = teams.flatMap(team => team.members);
  const member = members.find(item => String(item.id) === query.pessoa) ?? members[0];
  const range = historyRange(query.inicio, query.fim);
  const scope = { team: { supervisorId: user.id }, role: { not: "CEO" as const } };
  const roles = new Map<number, Role>(member ? [[member.id, member.role]] : []);
  const today = dayKey();
  const day = query.dia && validDay(query.dia) && query.dia >= today ? query.dia : today;
  const [shifts, history, candidates] = await Promise.all([
    member ? weeklyShifts(member.id, week, scope) : [],
    timeHistory(member ? [member.id] : [], range.from, range.to, roles, scope),
    db.user.findMany({
      where: { active: true, role: "EMPLOYEE", team: { supervisorId: user.id } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true, email: true, role: true,
        shifts: { where: { day }, select: { start: true, end: true, entryFrom: true, entryUntil: true } } },
    }),
  ]);
  return <>
    <Heading title="Minha equipe" description="Gerencie funcionários e consulte escalas e batidas das equipes que você supervisiona." />
    <Notice code={query.aviso} />
    <EntryWindows base="/equipe" today={today} day={day} candidates={candidates} notice={query.autorizacao} />
    {teams.length === 0 && <EmptyState>Nenhuma equipe sob sua supervisão. O CEO pode atribuir uma equipe a você.</EmptyState>}
    {teams.map(team => <section key={team.id} className="card grid gap-4">
      <h2>{team.name}</h2>
      <details>
        <summary className="font-semibold">Cadastrar novo funcionário</summary>
        <form action={createEmployee} className="mt-3 grid items-end gap-3 sm:grid-cols-2">
          <input type="hidden" name="team" value={team.id} />
          <label>Nome completo<input name="name" minLength={3} maxLength={191} required /></label>
          <label>E-mail<input name="email" type="email" maxLength={191} required /></label>
          <label>Senha inicial<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
          <button className="button justify-self-start">Cadastrar funcionário</button>
        </form>
      </details>
      <details>
        <summary className="font-semibold">Vincular funcionário existente</summary>
        <form action={linkEmployee} className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_auto]">
          <input type="hidden" name="team" value={team.id} />
          <label>E-mail do funcionário sem equipe<input name="email" type="email" maxLength={191} required /></label>
          <button className="secondary">Vincular</button>
        </form>
      </details>
      {team.members.some(person => person.role === "EMPLOYEE") ? <ul className="grid gap-2">
        {team.members.filter(person => person.role === "EMPLOYEE").map(person => <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
          <span>{person.name}</span>
          <form action={unlinkEmployee}>
            <input type="hidden" name="team" value={team.id} />
            <input type="hidden" name="member" value={person.id} />
            <button className="secondary" aria-label={`Remover ${person.name} da equipe ${team.name}`}>Remover da equipe</button>
          </form>
        </li>)}
      </ul> : <EmptyState>Nenhum funcionário vinculado a esta equipe.</EmptyState>}
    </section>)}
    {!member ? <EmptyState>Nenhum integrante cadastrado nas suas equipes.</EmptyState> : <>
      <div className="card grid gap-4">
        <form action="/equipe" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="semana" value={week[0]} />
          <label className="min-w-0 flex-1">Pessoa<select name="pessoa" defaultValue={member.id}>
            {teams.map(team => <optgroup key={team.id} label={team.name}>{team.members.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}
          </select></label>
          <label>Início do histórico<input type="date" name="inicio" defaultValue={range.from} required /></label>
          <label>Fim do histórico<input type="date" name="fim" defaultValue={range.to} required /></label>
          <button className="secondary">Ver escala e histórico</button>
        </form>
        {range.invalid && <p role="alert" className="warning">Selecione um período de até 31 dias, com início anterior ou igual ao fim.</p>}
        <WeekNav base="/equipe" week={week} member={member.id} range={range} />
      </div>
      <p className="small">Informe pausas como 12:00-13:00, 15:00-15:15. Para marcar folga, deixe os três campos vazios.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {week.map(day => {
          const shift = shifts.find(item => item.day === day);
          const confirmWarning = query.aviso?.startsWith("warnings-") && query.semana === day;
          return <section key={day} className={shift?.edits.length ? "card schedule-changed grid content-start gap-3" : "card grid content-start gap-3"}>
            <h2><DayLabel day={day} /> {holidays.find(h => h.day === day)?.name}</h2>{shift?.edits.length ? <span className="chip chip-pending w-fit">Escala alterada</span> : null}<PlanDetails plan={shift} />
            {member.id !== user.id && <form action={saveShift} className="grid gap-3">
              <input type="hidden" name="day" value={day} /><input type="hidden" name="member" value={member.id} />
              <input type="hidden" name="inicio" value={range.from} /><input type="hidden" name="fim" value={range.to} />
              <div className="grid grid-cols-2 gap-2">
                <label>Entrada<input type="time" name="start" defaultValue={confirmWarning ? query.start ?? "" : shift?.start ?? ""} /></label>
                <label>Saída<input type="time" name="end" defaultValue={confirmWarning ? query.end ?? "" : shift?.end ?? ""} /></label>
              </div>
              <label>Pausas<input name="pauses" maxLength={95} defaultValue={confirmWarning ? query.pauses ?? "" : shift?.pauses ?? ""} placeholder="12:00-13:00" /></label>
              {confirmWarning && <label className="check-row"><input type="checkbox" name="confirmed" /> Salvar mesmo assim</label>}
              <button className="button">Salvar dia</button>
            </form>}
          </section>;
        })}
      </div>
      <PointHistory people={[member]} range={range} history={history} />
    </>}
  </>;
}
