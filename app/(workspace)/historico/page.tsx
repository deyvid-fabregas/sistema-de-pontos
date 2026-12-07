import { requireUser } from "../../../lib/auth";
import { addDays, clock, dayKey, shortDay } from "../../../lib/time";
import { label, slots } from "../../../lib/work";
import { historyRange, timeHistory } from "../../../lib/views";
import { cancelRequest, sendAdjustment } from "../../actions";
import { AdjustmentStatus, DayLabel, Events, Heading, Notice } from "../../ui";

export default async function History({ searchParams }: { searchParams: Promise<{ inicio?: string; fim?: string; aviso?: string }> }) {
  const user = await requireUser();
  const { inicio, fim, aviso } = await searchParams;
  const { from, to, invalid } = historyRange(inicio, fim);
  const data = await timeHistory([user.id], from, to, new Map([[user.id, user.role]]));
  const today = dayKey();
  const days: string[] = [];
  for (let day = to; day >= from; day = addDays(day, -1)) days.push(day);

  return <>
    <Heading title="Histórico de ponto" description="Veja suas batidas e solicite correções por dia." />
    <Notice code={aviso} />
    {invalid && <p role="alert" className="warning">Selecione um período de até 31 dias, com início anterior ou igual ao fim.</p>}
    <form action="/historico" className="card grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <label>Início<input type="date" name="inicio" defaultValue={from} required /></label>
      <label>Fim<input type="date" name="fim" defaultValue={to} required /></label>
      <button className="button">Filtrar período</button>
    </form>
    <div className="grid gap-3">
      {days.map(day => {
        const view = data(user.id, day);
        return <details key={day} className="card" open={day === to || view.originals.length > 0 || view.adjustments.length > 0 || view.pendingAttestation}>
          <summary className="flex flex-wrap items-center gap-2 font-bold"><DayLabel day={day} /> <span className="small">{view.events.size} batidas{view.pending ? ` · ${view.pending} pendente(s)` : ""}</span>
            {view.pendingAttestation && <span className="chip chip-pending">Atestado em análise</span>}
          </summary>
          <div className="mt-4 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <section className="grid content-start gap-2"><h3 className="font-semibold">Batidas originais</h3><Events day={day} events={new Map(view.originals.map(item => [item.slot, item.at]))} /></section>
              <section className="grid content-start gap-2"><h3 className="font-semibold">Batidas consideradas</h3><Events day={day} events={view.events} /></section>
            </div>
        {view.originals.map(p => <a className="secondary w-fit" key={p.id} href={"/comprovante/" + p.id}>Comprovante NSR {p.nsr} · {p.locationStatus ?? "Sem avaliação"}</a>)}
            {view.adjustments.length > 0 && <section className="grid gap-2"><h3 className="font-semibold">Pedidos de ajuste</h3>
              {view.adjustments.map(item => <div key={item.id} className="rounded-lg bg-paper p-3 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{label(item.slot)}<AdjustmentStatus status={item.status} /></p>
                <p>{item.proposedAt ? `${shortDay(dayKey(item.proposedAt))} às ${clock(item.proposedAt)}` : "Exclusão do cálculo"} · {item.reason}</p>
                {item.attachmentKey && <a className="secondary" href={"/anexos/" + item.attachmentKey}>Baixar anexo</a>}
                {item.decisionReason && <p>Motivo da recusa · {item.decisionReason}</p>}
                {item.status === "PENDING" && <form action={cancelRequest}><input type="hidden" name="id" value={item.id} /><button className="secondary">Cancelar pedido</button></form>}
                {item.decidedAt && <p className="small">{item.decidedBy?.name}{item.decidedByRole === "CEO" && " (CEO)"} · {shortDay(dayKey(item.decidedAt))} às {clock(item.decidedAt)}</p>}
              </div>)}
            </section>}
            {day <= today && <details className="rounded-xl border border-line p-3">
              <summary className="font-semibold text-accent">Solicitar correção</summary>
              <form action={sendAdjustment} className="mt-4 grid gap-3">
                <input type="hidden" name="day" value={day} /><input type="hidden" name="from" value={from} /><input type="hidden" name="to" value={to} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>Batida<select name="slot">{slots.map(slot => <option key={slot} value={slot}>{label(slot)}</option>)}</select></label>
                  <label>Operação<select name="operation"><option value="set">Incluir ou corrigir horário</option><option value="remove">Excluir do cálculo</option></select></label>
                  <label>Data da batida<input type="date" name="localDay" defaultValue={day} min={day} max={addDays(day, 1)} /></label>
                  <label>Novo horário<input type="time" name="time" /></label>
                </div>
                <label>Anexo opcional (PDF, JPG ou PNG, até 5 MB)<input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png" /></label>
                <label>Motivo<textarea name="reason" rows={2} minLength={5} maxLength={500} required /></label>
                <button className="button justify-self-start">Enviar pedido</button>
              </form>
            </details>}
          </div>
        </details>;
      })}
    </div>
  </>;
}
