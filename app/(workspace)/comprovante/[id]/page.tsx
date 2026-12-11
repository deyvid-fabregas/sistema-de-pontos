import { notFound } from "next/navigation";
import { requireUser } from "../../../../lib/auth";
import { db } from "../../../../lib/db";
import { reportScope } from "../../../../lib/reports";
import { dayKey, clock } from "../../../../lib/time";
import { label } from "../../../../lib/work";
import { PrintButton } from "../../../print-button";
import { PunchLocation } from "../../../punch-location";

export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) notFound();
  const punch = await db.punch.findFirst({ where: { id, user: reportScope(actor) }, include: { user: { select: { name: true } } } });
  if (!punch) notFound();
  return <article className="card grid gap-3"><h1>Comprovante de registro de ponto</h1><p>NSR {punch.nsr ?? "pendente de numeração"}</p>
    <p>Empregador · {punch.companyName ?? "Não informado"} · CNPJ {punch.companyCnpj ?? "não informado"}</p>
    <p>Pessoa · {punch.employeeName ?? punch.user.name}</p><p>{label(punch.slot)} · {dayKey(punch.at)} às {clock(punch.at)} (São Paulo)</p><p>Localização · {punch.locationStatus ?? "Sem avaliação"}</p>
    {(actor.id === punch.userId || actor.role === "CEO" || actor.role === "SUPERVISOR") && <PunchLocation punch={punch}/>}
    <PrintButton /></article>;
}
