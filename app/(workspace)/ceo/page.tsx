import { redirect } from "next/navigation";
import { administrationDirectory } from "../../../lib/administration";
import { requireUser } from "../../../lib/auth";
import { addDays, clock, dayKey, duration, shortDay } from "../../../lib/time";
import { attendanceIssue, historyRange, selectedWeek, timeHistory, weeklyShifts } from "../../../lib/views";
import { label, type Plan } from "../../../lib/work";
import { DayLabel, Events, Heading, Notice, PlanDetails, roleName } from "../../ui";
import { addAccount, saveGlobalShift } from "./actions";

type Filters = { pessoa?: string; equipe?: string; inicio?: string; fim?: string; semana?: string; aviso?: string };
const adjustmentStatus = { PENDING: "Pendente", APPROVED: "Aprovado", REJECTED: "Recusado" };

export default async function Administration({ searchParams }: { searchParams: Promise<Filters> }) {
  const actor = await requireUser();
  const directory = await administrationDirectory(actor);
  if (!directory) redirect("/");
  const query = await searchParams;
  const { people, teams } = directory;
  const team = teams.find(item => String(item.id) === query.equipe);
  const member = people.find(item => String(item.id) === query.pessoa);
  const filtered = people.filter(person => (!team || person.teamId === team.id) && (!member || person.id === member.id));
  const selected = member && filtered.includes(member) ? member : undefined;
  const week = selectedWeek(query.semana);
  const range = historyRange(query.inicio, query.fim);
  const ids = filtered.map(person => person.id);
  const [history, summary, shifts] = await Promise.all([
    timeHistory(ids, range.from, range.to),
    timeHistory(ids, week[0], week[6]),
    selected ? weeklyShifts(selected.id, week) : [],
  ]);
  const dates: string[] = [];
  for (let day = range.to; day >= range.from; day = addDays(day, -1)) dates.push(day);
  const today = dayKey();

  return <>
    <Heading title="Administração" description="Gerencie contas e escalas e consulte os registros de toda a empresa." />
    <Notice code={query.aviso} />
    <section className="card grid gap-4">
      <h2>Criar conta</h2>
      <form action={addAccount} className="grid gap-3 sm:grid-cols-2">
        <label>Nome completo<input name="name" minLength={3} maxLength={191} required /></label>
        <label>E-mail<input name="email" type="email" maxLength={191} required /></label>
        <label>Senha inicial<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
        <label>Cargo<select name="role">{Object.entries(roleName).map(([role, name]) => <option key={role} value={role}>{name}</option>)}</select></label>
        <label>Equipe e supervisor<select name="team"><option value="">Sem vínculo</option>
          {teams.map(item => <option key={item.id} value={item.id}>{item.name} · {item.supervisor.name}</option>)}
        </select></label>
        <p className="small self-end">Para uma conta de CEO, selecione “Sem vínculo”.</p>
        <button className="button justify-self-start">Criar conta</button>
      </form>
    </section>
    <section className="card grid gap-4">
      <h2>Filtros de escalas e registros</h2>
      {range.invalid && <p role="alert" className="warning">Escolha um período de até 31 dias, com início anterior ou igual ao fim.</p>}
      <form action="/ceo" className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label>Equipe<select name="equipe" defaultValue={team?.id ?? ""}><option value="">Todas as equipes</option>
          {teams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>Pessoa<select name="pessoa" defaultValue={member?.id ?? ""}><option value="">Todas as contas</option>
          {people.map(item => <option key={item.id} value={item.id}>{item.name} · {item.email}</option>)}
        </select></label>
        <label>Semana da escala e do resumo<input type="date" name="semana" defaultValue={week[0]} required /></label>
        <label>Início do histórico<input type="date" name="inicio" defaultValue={range.from} required /></label>
        <label>Fim do histórico<input type="date" name="fim" defaultValue={range.to} required /></label>
        <button className="secondary">Aplicar filtros</button>
      </form>
    </section>
    <section id="escalas" className="grid gap-3">
      <h2>Escalas e auditoria</h2>
      {!selected ? <p className="small">Selecione uma pessoa para consultar e editar a escala e ver as revisões.</p> : <>
        <p className="small">Informe pausas como 12:00-13:00, 15:00-15:15. Para marcar folga, deixe os horários e as pausas vazios.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {week.map(day => {
            const shift = shifts.find(item => item.day === day);
            return <article key={day} className="card grid content-start gap-3">
              <h3 className="font-bold"><DayLabel day={day} /></h3><PlanDetails plan={shift} />
              <form action={saveGlobalShift} className="grid gap-3">
                <input type="hidden" name="day" value={day} /><input type="hidden" name="member" value={selected.id} />
                <input type="hidden" name="equipe" value={team?.id ?? ""} />
                <input type="hidden" name="inicio" value={range.from} /><input type="hidden" name="fim" value={range.to} />
                <div className="grid grid-cols-2 gap-2">
                  <label>Entrada<input type="time" name="start" defaultValue={shift?.start ?? ""} /></label>
                  <label>Saída<input type="time" name="end" defaultValue={shift?.end ?? ""} /></label>
                </div>
                <label>Pausas<input name="pauses" maxLength={95} defaultValue={shift?.pauses ?? ""} /></label>
                <button className="button">Salvar dia</button>
              </form>
              {shift?.edits.map(edit => <details key={edit.id} className="text-sm">
                <summary>{edit.editor.name} · {shortDay(dayKey(edit.changedAt))} às {clock(edit.changedAt)}</summary>
                <div className="mt-2 grid gap-2"><div><p className="small">Antes</p><PlanDetails plan={edit.before as Plan | null} /></div>
                  <div><p className="small">Depois</p><PlanDetails plan={edit.after as Plan} /></div></div>
              </details>)}
            </article>;
          })}
        </div>
      </>}
    </section>
    <section className="grid gap-3">
      <h2>Resumo semanal</h2>
      {filtered.length === 0 && <p className="small">Nenhuma conta corresponde aos filtros.</p>}
      {filtered.map(person => <details key={person.id} className="card" open={filtered.length === 1}>
        <summary className="font-semibold">{person.name} · {roleName[person.role]}</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="grid-table">
            <thead><tr><th scope="col">Dia</th><th scope="col">Previsto</th><th scope="col">Realizado</th><th scope="col">Situação</th></tr></thead>
            <tbody>{week.map(day => {
              const view = summary(person.id, day);
              const issue = attendanceIssue(person.role, day, today, view);
              return <tr key={day}>
                <td className="whitespace-nowrap"><DayLabel day={day} /></td>
                <td className="whitespace-nowrap">{view.plan?.start ? duration(view.expected) : "—"}</td>
                <td className="whitespace-nowrap">{view.actual === null ? "—" : duration(view.actual)}</td>
                <td>{issue && <span className="warning">{issue}</span>}
                  {view.pending > 0 && <span className="chip">{view.pending} ajuste(s) pendente(s)</span>}
                  {!issue && view.pending === 0 && "—"}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </details>)}
    </section>
    <section className="grid gap-3">
      <h2>Histórico e pedidos de ajuste</h2>
      {filtered.map(person => {
        const activity = dates.map(day => ({ day, ...history(person.id, day) }))
          .filter(view => view.originals.length > 0 || view.adjustments.length > 0);
        return <details key={person.id} className="card" open={filtered.length === 1}>
          <summary className="font-semibold">{person.name}</summary>
          {!activity.length && <p className="small mt-3">Nenhum registro neste período.</p>}
          <div className="mt-3 grid gap-4">
            {activity.map(view => <article key={view.day} className="grid gap-3 border-t border-line pt-3">
              <h3 className="font-bold"><DayLabel day={view.day} /></h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><h4 className="font-semibold">Batidas originais</h4><Events day={view.day} events={new Map(view.originals.map(item => [item.slot, item.at]))} /></div>
                <div><h4 className="font-semibold">Batidas consideradas</h4><Events day={view.day} events={view.events} /></div>
              </div>
              {view.adjustments.map(item => <div key={item.id} className="rounded-lg bg-paper p-3 text-sm">
                <p className="font-semibold">{label(item.slot)} · {adjustmentStatus[item.status]}</p>
                <p>{item.proposedAt ? `${shortDay(dayKey(item.proposedAt))} às ${clock(item.proposedAt)}` : "Exclusão do cálculo"} · {item.reason}</p>
                <p className="small">Solicitado em {shortDay(dayKey(item.createdAt))} às {clock(item.createdAt)}</p>
                {item.decidedAt && <p className="small">{item.decidedBy?.name} · {shortDay(dayKey(item.decidedAt))} às {clock(item.decidedAt)}</p>}
              </div>)}
            </article>)}
          </div>
        </details>;
      })}
    </section>
  </>;
}
