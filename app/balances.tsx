import { db } from "../lib/db";
import { addDays, duration, validDay, weekOf } from "../lib/time";
import { timeHistory } from "../lib/views";
import type { Prisma, Role } from "@prisma/client";

export async function Balances({ people, week, scope, selectedMonth }: { selectedMonth?: string; people: { id: number; role: Role; name: string }[]; week: string[]; scope?: Prisma.UserWhereInput }) {
  const month = selectedMonth && validDay(selectedMonth + "-01") ? selectedMonth : week[0].slice(0, 7);
  const weeksByPerson = new Map<number,Map<string,number>>();
  const closed = await db.periodClose.findMany({ where: { closedAt: { not: null }, reopenedAt: null, month: { lte: month } }, select: { month: true } });
  const ids = people.map(person => person.id);
  const roles = new Map(people.map(person => [person.id, person.role] as const));
  const months = new Set([month, ...closed.map(row => row.month)]);
  const bank = new Map<number,number>();
  const monthly = new Map<number,number>();
  for (const key of months) {
    const from = key + "-01";
    const next = new Date(from);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const to = addDays(next.toISOString().slice(0,10), -1);
    const history = await timeHistory(ids, from, to, roles, scope);
    for (const person of people) {
      let total = 0;
      for (let day = from; day <= to; day = addDays(day, 1)) {
        const view = history(person.id, day);
        const balance = person.role === "CEO" && !view.events.size ? 0 : view.balance;
        total += balance;
        if (key === month) {
          const weeks = weeksByPerson.get(person.id) ?? new Map<string,number>();
          const monday = weekOf(day)[0];
          weeks.set(monday, (weeks.get(monday) ?? 0) + balance);
          weeksByPerson.set(person.id, weeks);
        }
      }
      if (key === month) monthly.set(person.id, total);
      if (closed.some(row => row.month === key)) bank.set(person.id, (bank.get(person.id) ?? 0) + total);
    }
  }
  const history = await timeHistory(ids, week[0], week[6], roles, scope);
  return <section className="card grid gap-3"><h2>Saldos · {month}</h2>{people.map(person => {
    const days = week.map(day => history(person.id, day));
    return <details key={person.id}><summary>{person.name} · Semana {duration(days.reduce((n,d) => n + (person.role === "CEO" && !d.events.size ? 0 : d.balance), 0))} · Mês {duration(monthly.get(person.id) ?? 0)} · Banco {duration(bank.get(person.id) ?? 0)}</summary>
      <h3 className="mt-3 font-semibold">Totais das semanas no mês</h3>
      {[...(weeksByPerson.get(person.id) ?? [])].map(([monday,total])=><p key={monday} className="small">Semana de {monday} · {duration(total)}</p>)}
      <h3 className="mt-3 font-semibold">Detalhes da semana selecionada</h3>
      {days.map((day,i) => <p key={week[i]} className="small">{week[i]} · {day.outsideShift && person.role !== "CEO" ? "Entrada fora do turno" : `Atraso ${duration(day.late)}`} · Extra {duration(day.extra)} · Saldo {duration(person.role === "CEO" && !day.events.size ? 0 : day.balance)} {day.leave && "· Abonado"}{day.pendingAttestation && <span className="chip chip-pending ml-2">Atestado em análise</span>}</p>)}
    </details>; })}</section>;
}
