import { addDays, clock, dayKey, shortDay } from "../lib/time";
import type { timeHistory } from "../lib/views";
import { label } from "../lib/work";
import { PunchLocation } from "./punch-location";
import { AdjustmentStatus, DayLabel, EmptyState, Events } from "./ui";

export function PointHistory({ people, range, history }: {
  people: { id: number; name: string }[];
  range: { from: string; to: string };
  history: Awaited<ReturnType<typeof timeHistory>>;
}) {
  const days: string[] = [];
  for (let day = range.to; day >= range.from; day = addDays(day, -1)) days.push(day);
  return <section className="grid gap-3">
    <h2>Histórico e pedidos de ajuste</h2>
    {people.map(person => {
      const activity = days.map(day => ({ day, ...history(person.id, day) }))
        .filter(view => view.originals.length > 0 || view.adjustments.length > 0 || view.pendingAttestation);
      return <details key={person.id} className="card" open={people.length === 1}>
        <summary className="font-semibold">{person.name}</summary>
        {!activity.length && <div className="mt-3"><EmptyState>Nenhum registro neste período.</EmptyState></div>}
        <div className="mt-3 grid gap-4">
          {activity.map(view => <article key={view.day} className="grid gap-3 border-t border-line pt-3">
            <h3 className="font-bold"><DayLabel day={view.day} /></h3>
            {view.pendingAttestation && <span className="chip chip-pending w-fit">Atestado em análise</span>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div><h4 className="font-semibold">Batidas originais</h4>
                {view.originals.length ? <ul className="grid gap-2">{[...view.originals].sort((a,b) => +a.at - +b.at).map(item =>
                  <li key={item.id}><strong>{label(item.slot)} · {clock(item.at)}{dayKey(item.at) !== view.day && " · " + shortDay(dayKey(item.at))}</strong><br/><PunchLocation punch={item}/></li>
                )}</ul> : <EmptyState>Nenhuma batida neste turno.</EmptyState>}
              </div>
              <div><h4 className="font-semibold">Batidas consideradas</h4><Events day={view.day} events={view.events} /></div>
            </div>
            {view.adjustments.map(item => <div key={item.id} className="rounded-lg bg-paper p-3 text-sm">
              <p className="flex flex-wrap items-center gap-2 font-semibold">{label(item.slot)}<AdjustmentStatus status={item.status} /></p>
              <p>{item.proposedAt ? `${shortDay(dayKey(item.proposedAt))} às ${clock(item.proposedAt)}` : "Exclusão do cálculo"} · {item.reason}</p>
              <p className="small">Solicitado em {shortDay(dayKey(item.createdAt))} às {clock(item.createdAt)}</p>
              {item.decidedAt && <p className="small">{item.decidedBy?.name} · {shortDay(dayKey(item.decidedAt))} às {clock(item.decidedAt)}</p>}
            </div>)}
          </article>)}
        </div>
      </details>;
    })}
  </section>;
}
