import Link from "next/link";
import { Indicators } from "./indicators";
import { Balances } from "../../balances";
import { redirect } from "next/navigation";
import { administrationDirectory } from "../../../lib/administration";
import { db } from "../../../lib/db";
import { requireUser } from "../../../lib/auth";
import { clock, dayKey, duration, shortDay, validDay } from "../../../lib/time";
import { attendanceIssue, historyRange, selectedWeek, timeHistory, weeklyShifts } from "../../../lib/views";
import { type Plan } from "../../../lib/work";
import { DayLabel, EmptyState, Heading, Notice, PlanDetails, roleName } from "../../ui";
import { addAccount, saveGlobalShift, updateActive, updatePeriod, updatePunchPermission } from "./actions";
import { PointHistory } from "../../point-history";
import { TeamManagement } from "./teams";

type Filters = { pagina?: string; q?:string; pessoa?: string; equipe?: string; inicio?: string; fim?: string; semana?: string; start?: string; end?: string; pauses?: string; aviso?: string; dia?: string; autorizacao?: string };

export default async function Administration({ searchParams }: { searchParams: Promise<Filters> }) {
  const actor = await requireUser();
  const query = await searchParams;
  const page = Math.min(100000, Math.max(1, Math.trunc(Number(query.pagina)||1)));
  const id = (value?:string) => value && /^\d{1,9}$/.test(value) ? Number(value) : undefined;
  const directory = await administrationDirectory(actor,page,(query.q??"").slice(0,191),id(query.equipe),id(query.pessoa));
  if (!directory) redirect("/");
  const href = (n:number) => "?" + new URLSearchParams({...query,pagina:String(n)});
  const { people, teams } = directory;
  const team = teams.find(item => String(item.id) === query.equipe);
  const member = people.find(item => String(item.id) === query.pessoa);
  const filtered = people.filter(person => (!team || person.teamId === team.id) && (!member || person.id === member.id));
  const roles = new Map(filtered.map(person => [person.id, person.role] as const));
  const selected = member && filtered.includes(member) ? member : undefined;
  const week = selectedWeek(query.semana);
  const holidays = await db.holiday.findMany({where:{day:{in:week}}});
  const range = historyRange(query.inicio, query.fim);
  const ids = filtered.map(person => person.id);
  const [history, summary, shifts] = await Promise.all([
    timeHistory(ids, range.from, range.to, roles),
    timeHistory(ids, week[0], week[6], roles),
    selected ? weeklyShifts(selected.id, week) : [],
  ]);
  const today = dayKey();
  const day = query.dia && validDay(query.dia) && query.dia >= today ? query.dia : today;
  const accounts = await db.user.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, email: true, role: true, active: true,
      shifts: { where: { day }, select: { start: true, end: true, entryFrom: true, entryUntil: true } } },
  });
  const candidates = accounts.filter(person => person.active && (person.role === "EMPLOYEE" || person.role === "SUPERVISOR"));

  return <>
    <Heading title="Painel CEO" description="Gerencie contas e escalas e consulte os registros de toda a empresa." />
    <Link className="secondary w-fit" href="/ceo/auditoria">Consultar auditoria e acessos</Link>
    <form className="card flex gap-3 items-end"><label>Buscar nome ou e-mail<input name="q" defaultValue={query.q}/></label><button className="secondary">Buscar</button></form>
    <div className="flex gap-2">{page>1 && <Link className="secondary" href={href(page-1)}>Anterior</Link>}{directory.more && <Link className="secondary" href={href(page+1)}>Próxima</Link>}</div>
    <Notice code={query.aviso} />
    <form action={updatePeriod} className="card grid gap-3"><h2>Fechamento de período</h2><label>Mês de referência<input type="month" name="month" defaultValue={today.slice(0, 7)} required /></label><div className="flex gap-2"><button name="operation" value="close" className="button">Fechar mês</button><button name="operation" value="reopen" className="secondary">Reabrir mês</button></div></form>
    {member && <form action={updateActive} className="card grid gap-3"><h2>Acesso de {member.name}</h2>
      <p>Conta {member.active ? "ativa" : "inativa"}</p><input type="hidden" name="member" value={member.id} />
      <button name="active" value={String(!member.active)} className="secondary justify-self-start">{member.active ? "Desativar conta" : "Reativar conta"}</button></form>}
    <TeamManagement people={people.filter(person => person.active)} teams={teams} />
    <section className="card grid gap-4">
      <h2>Criar conta</h2>
      <form action={addAccount} className="grid gap-3 sm:grid-cols-2">
        <label>Nome completo<input name="name" minLength={3} maxLength={191} required /></label>
        <label>E-mail<input name="email" type="email" maxLength={191} required /></label>
        <label>Senha inicial<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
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
      <form action="/ceo" className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label>Equipe<select name="equipe" defaultValue={team?.id ?? ""}><option value="">Todas as equipes</option>
          {teams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>Pessoa<select name="pessoa" defaultValue={member?.id ?? ""}><option value="">Todas as contas</option>
          {accounts.map(item => <option key={item.id} value={item.id}>{item.name} · {item.email}</option>)}
        </select></label>
        <label>Semana da escala e do resumo<input type="date" name="semana" defaultValue={week[0]} required /></label>
        <label>Início do histórico<input type="date" name="inicio" defaultValue={range.from} required /></label>
        <label>Fim do histórico<input type="date" name="fim" defaultValue={range.to} required /></label>
        <button className="secondary">Aplicar filtros</button>
      </form>
    </section>
    <section id="escalas" className="grid gap-3">
      <h2>Escalas e auditoria</h2>
      <section id="autorizacoes" className="card grid gap-4">
        <h3 className="font-display text-xl font-bold">Autorizações de entrada</h3>
        <form action="/ceo#autorizacoes" className="flex flex-wrap items-end gap-3">
          <label>Dia da autorização<input type="date" name="dia" defaultValue={day} min={today} required /></label>
          <button className="secondary">Carregar pessoas do dia</button>
        </form>
        <Notice code={query.autorizacao} />
        <form action={updatePunchPermission} className="grid gap-4">
          <input type="hidden" name="batch" value="1" /><input type="hidden" name="day" value={day} />
          <fieldset className="grid gap-1">
            <legend className="font-bold">Marque as pessoas para {day.split("-").reverse().join("/")}</legend>
            <div className="max-h-72 overflow-y-auto">
              {candidates.map(person => {
                const shift = person.shifts[0];
                return <label key={person.id} className="check-row">
                  <input type="checkbox" name="member" value={person.id} disabled={!shift?.start} />
                  <span>{person.name} · {roleName[person.role]} <span className="small">({person.email})</span>
                    <span className="small block">{shift?.start ? `Turno ${shift.start}–${shift.end}` : "Sem turno previsto"}
                      {shift?.entryFrom && ` · Entrada autorizada das ${shift.entryFrom} às ${shift.entryUntil}`}</span>
                  </span>
                </label>;
              })}
              {!candidates.length && <p>Nenhum funcionário ou supervisor ativo.</p>}
            </div>
          </fieldset>
          {candidates.some(p => p.shifts[0]?.start) ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>Liberar a partir de<input type="time" name="entryFrom" required defaultValue={day === today ? clock(new Date()) : ""} /></label>
              <label>Permitir até<input type="time" name="entryUntil" required /></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="button">Salvar para as pessoas marcadas</button>
              <button className="secondary" name="operation" value="remove" formNoValidate>Restaurar horário normal das marcadas</button>
            </div>
          </> : <p className="small">Escolha outro dia ou cadastre um turno para habilitar a seleção.</p>}
        </form>
      </section>
      {!selected ? <p className="small">Para consultar o histórico de uma escala individual, use o filtro Pessoa acima.</p> : <>
        <p className="small">Informe pausas como 12:00-13:00, 15:00-15:15. Para marcar folga, deixe os horários e as pausas vazios.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {week.map(day => {
            const shift = shifts.find(item => item.day === day);
          const confirmWarning = query.aviso?.startsWith("warnings-") && query.semana === day;
            return <article key={day} className={shift?.edits.length ? "card schedule-changed grid content-start gap-3" : "card grid content-start gap-3"}>
              <h3 className="font-bold"><DayLabel day={day} /> {holidays.find(h => h.day === day)?.name}</h3>{shift?.edits.length ? <span className="chip chip-pending w-fit">Escala alterada</span> : null}<PlanDetails plan={shift} />
              <form action={saveGlobalShift} className="grid gap-3">
                <input type="hidden" name="day" value={day} /><input type="hidden" name="member" value={selected.id} />
                <input type="hidden" name="equipe" value={team?.id ?? ""} />
                <input type="hidden" name="inicio" value={range.from} /><input type="hidden" name="fim" value={range.to} />
                <div className="grid grid-cols-2 gap-2">
                  <label>Entrada<input type="time" name="start" defaultValue={confirmWarning ? query.start ?? "" : shift?.start ?? ""} /></label>
                  <label>Saída<input type="time" name="end" defaultValue={confirmWarning ? query.end ?? "" : shift?.end ?? ""} /></label>
                </div>
                <label>Pausas<input name="pauses" maxLength={95} defaultValue={confirmWarning ? query.pauses ?? "" : shift?.pauses ?? ""} /></label>
                {confirmWarning && <label className="check-row"><input type="checkbox" name="confirmed" /> Salvar mesmo assim</label>}
              <button className="button">Salvar dia</button>
              </form>
              {day >= today && shift?.start && (selected.role === "EMPLOYEE" || selected.role === "SUPERVISOR") &&
                <form action={updatePunchPermission} className="grid gap-3 border-t border-line pt-3">
                  <h4 className="font-bold">Autorização de entrada · {shortDay(day)}</h4>
                  <p className="small">Neste dia, a entrada será permitida somente entre os horários definidos, no fuso de São Paulo.</p>
                  <input type="hidden" name="day" value={day} /><input type="hidden" name="member" value={selected.id} />
                  <label>Liberar a partir de<input type="time" name="entryFrom" required defaultValue={shift.entryFrom ?? (day === today ? clock(new Date()) : shift.start)} /></label>
                  <label>Permitir até<input type="time" name="entryUntil" required defaultValue={shift.entryUntil ?? ""} /></label>
                  <button className="secondary">Salvar autorização do dia</button>
                  {shift.entryFrom && <button name="operation" value="remove" formNoValidate className="secondary">Voltar ao horário normal</button>}
                </form>}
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
      {filtered.length === 0 && <EmptyState>Nenhuma conta corresponde aos filtros.</EmptyState>}
      {filtered.map(person => <details key={person.id} className="card" open={filtered.length === 1}>
        <summary className="font-semibold">{person.name} · {roleName[person.role]}</summary>
        <div className="table-scroll mt-3" tabIndex={0} role="region" aria-label="Horas e pendências da semana">
          <table className="grid-table">
            <thead><tr><th scope="col">Dia</th><th scope="col">Previsto</th><th scope="col">Realizado</th><th scope="col">Situação</th></tr></thead>
            <tbody>{week.map(day => {
              const view = summary(person.id, day);
              const issue = attendanceIssue(person.role, day, today, view);
              return <tr key={day}>
                <td className="whitespace-nowrap"><DayLabel day={day} /></td>
                <td className="whitespace-nowrap">{view.plan?.start ? duration(view.expected) : "—"}</td>
                <td className="whitespace-nowrap">{view.actual === null ? "—" : duration(view.actual)}</td>
                <td><div className="flex flex-wrap gap-1">{issue && <span className="chip chip-danger">{issue}</span>}
                  {view.pending > 0 && <span className="chip chip-pending">{view.pending} ajuste(s) pendente(s)</span>}
                  {!issue && view.pending === 0 && <span className={view.actual === null ? "chip" : "chip chip-success"}>Sem pendências</span>}</div></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </details>)}
    </section>
    <Indicators from={range.from} to={range.to} teamId={team?.id} page={page}/>
    <Balances people={filtered} week={week} />
    <PointHistory people={filtered} range={range} history={history} />
  </>;
}
