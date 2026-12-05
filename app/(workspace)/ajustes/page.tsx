import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { reviewQueue } from "../../../lib/service";
import { clock, dayKey, shortDay } from "../../../lib/time";
import { label } from "../../../lib/work";
import { reviewAdjustment } from "../../actions";
import { AdjustmentStatus, EmptyState, Heading, Notice } from "../../ui";

export default async function Adjustments({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const user = await requireUser();
  if (user.role === "EMPLOYEE") redirect("/");
  const items = await reviewQueue(user);
  const { aviso } = await searchParams;
  return <>
    <Heading title="Ajustes de ponto" description={user.role === "CEO" ? "Avalie os pedidos de outras pessoas de toda a empresa." : user.role === "REVIEWER" ? "Pedidos de supervisores encaminhados para sua decisão." : "Avalie as solicitações de correção da sua equipe."} />
    <Notice code={aviso} />
    {!items.length && <EmptyState>Nenhum pedido disponível.</EmptyState>}
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(item => <article key={item.id} className="card grid content-start gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2>{item.user.name}</h2><AdjustmentStatus status={item.status} /></div>
        <div><p className="font-semibold">{label(item.slot)} · {shortDay(item.day)}/{item.day.slice(0, 4)}</p>
          <p className="small">{item.proposedAt ? `Novo horário em ${shortDay(dayKey(item.proposedAt))} às ${clock(item.proposedAt)}` : "Pedido de exclusão do cálculo"}</p></div>
        <p className="break-words">{item.reason}</p>
        {item.attachmentKey && <a className="secondary" href={"/anexos/" + item.attachmentKey}>Baixar anexo</a>}
        {item.decisionReason && <p>Motivo da recusa · {item.decisionReason}</p>}
        {item.status === "PENDING" ? <form action={reviewAdjustment} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={item.id} />
          <button name="decision" value="APPROVED" className="button">Aprovar</button>
          <label>Motivo da recusa (mínimo de 5 caracteres)<input name="reason" maxLength={500} /></label>
          <button name="decision" value="REJECTED" className="secondary">Recusar</button>
        </form> : item.decidedAt && <p className="small">Decidido por {item.decidedBy?.name}{item.decidedByRole === "CEO" && " (CEO)"} em {shortDay(dayKey(item.decidedAt))} às {clock(item.decidedAt)}</p>}
      </article>)}
    </div>
  </>;
}
