import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, CircleAlert, CircleCheck, Clock3, Inbox } from "lucide-react";
import type { Role } from "@prisma/client";
import type { LucideIcon } from "lucide-react";
import type { Plan } from "../lib/work";
import { breaks, label, slots } from "../lib/work";
import { addDays, clock, dayKey, shortDay, weekday } from "../lib/time";

export const roleName: Record<Role, string> = {
  EMPLOYEE: "Funcionário", SUPERVISOR: "Supervisor", REVIEWER: "Responsável por ajustes", CEO: "CEO",
};

const notices: Record<string, string> = {
  "permission-saved": "Permissão de entrada atualizada.",
  "choose-members": "Marque pelo menos uma pessoa para alterar a autorização.",
  "window-ended": "O horário autorizado para a entrada terminou.",
  "account-updated": "Acesso atualizado.",
  "team-leader": "Substitua o supervisor ou responsável por ajustes da equipe antes de desativar a conta.",
  "last-ceo": "É necessário manter pelo menos um CEO ativo.",
  "team-not-empty": "Remova os vínculos antes de excluir a equipe.",
  "trusted-ip-required": "Para salvar IPs permitidos, habilite a origem confiável do IP no proxy e na aplicação.",
  "radius-advisory": "Equipe atualizada. O raio é menor que o limite de precisão. Confira se ele é compatível com o GPS usado no local.",
  "team-updated": "Equipe atualizada.",
  "location-required": "Permita o acesso à localização para registrar esta batida.",
  "location-blocked": "A localização ou o IP está fora da política da equipe. Confira a permissão do navegador e a rede utilizada.",
  template: "Modelo salvo.",
  holiday: "Feriado atualizado.",
  anonymized: "Cadastro anonimizado.",
  retention: "A conta deve estar desativada e o prazo de retenção configurado e cumprido.",
  late: "O turno terminou. Solicite um ajuste no histórico.",
  closed: "O período está fechado. O CEO precisa reabri-lo antes desta alteração.",
  retroactive: "Somente o CEO altera dias anteriores a hoje.",
  "period-updated": "Situação do período atualizada.",
  "too-old": "O prazo para solicitar ajuste terminou.",
  "decision-reason": "Informe um motivo de recusa de 5 a 500 caracteres.",
  "invalid-file": "Envie um PDF, JPG ou PNG com até 5 MB.",
  "invalid-attestation-file": "O documento do atestado deve ser PDF, JPG, PNG ou WEBP com até 5 MB.",
  "attestation-attachment-required": "Anexe o documento do atestado.",
  "ceo-no-approver": "O CEO não pode solicitar atestado para si porque não há aprovador para esse pedido.",
  "leave-saved": "Afastamento registrado.",
  cancelled: "Pedido cancelado.",
  "team-created": "Equipe criada.",
  "team-name-used": "Já existe uma equipe com esse nome.",
  "team-supervisor": "Supervisor da equipe atualizado.",
  "team-member": "Vínculo de equipe atualizado.",
  "employee-unavailable": "Nenhum funcionário sem equipe está disponível com esse e-mail.",
  "no-shift": "Entrada bloqueada porque não há turno previsto para hoje.",
  "account": "Conta criada.",
  "email-used": "Já existe uma conta com esse e-mail.",
  punch: "Batida registrada.",
  shift: "Escala atualizada.",
  request: "Pedido de ajuste enviado.",
  decision: "Decisão registrada.",
  unchanged: "Os dados informados já estão registrados.",
  invalid: "Confira os campos e as datas informadas.",
  denied: "Sua conta não tem acesso a esta operação.",
  stale: "O registro já mudou. Confira o estado atualizado abaixo.",
  sequence: "O horário entra em conflito com a ordem das batidas.",
  pending: "Já existe um pedido pendente para esta batida.",
};

export function Notice({ code }: { code?: string }) {
  if (code?.startsWith("warnings-")) {
    const labels: Record<string,string> = { intervalo: "intervalo inferior a uma hora", duracao: "jornada superior a dez horas", descanso: "descanso entre jornadas inferior a onze horas" };
    return <p role="alert" className="warning">Confira a escala · {code.slice(9).split("-").map(key => labels[key]).filter(Boolean).join(", ")}. Confirme “Salvar mesmo assim” para registrar.</p>;
  }
  if (typeof code !== "string" || !Object.hasOwn(notices, code)) return null;
  const success = ["team-created", "team-supervisor", "team-member", "account", "punch", "shift", "request", "decision", "leave-saved"].includes(code);
  const Icon = success ? CircleCheck : CircleAlert;
  return <p role="status" className={success ? "warning border-emerald-200 bg-emerald-50 text-emerald-900" : "warning"}>
    <Icon size={18} aria-hidden />{notices[code]}
  </p>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-3 rounded-xl border border-dashed border-stone-300 bg-stone-50 p-3 text-sm text-muted">
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-slate-700"><Inbox size={18} aria-hidden /></span>
    <p>{children}</p>
  </div>;
}

const adjustmentStatus = {
  CANCELLED: ["Cancelado", "chip"],
  PENDING: ["Pendente", "chip-pending"],
  APPROVED: ["Aprovado", "chip-success"],
  REJECTED: ["Recusado", "chip-danger"],
} as const;

export function AdjustmentStatus({ status }: { status: keyof typeof adjustmentStatus }) {
  const [label, tone] = adjustmentStatus[status];
  return <span className={"chip " + tone}>{label}</span>;
}

export function Heading({ title, description }: { title: string; description: string }) {
  return <header className="grid gap-2"><h1>{title}</h1><p className="text-muted">{description}</p></header>;
}

export function Section({ title, icon: Icon, description, children }: {
  title: string; icon: LucideIcon; description: string; children: React.ReactNode;
}) {
  return <section className="card grid gap-5">
    <header className="grid gap-1">
      <h2 className="flex items-center gap-2"><Icon size={20} aria-hidden className="shrink-0 text-accent" />{title}</h2>
      <p className="small">{description}</p>
    </header>
    {children}
  </section>;
}

export function PlanDetails({ plan }: { plan?: Plan | null }) {
  if (!plan) return <span>Sem programação</span>;
  if (!plan.start) return <span>Folga</span>;
  return <div className="grid gap-1 tabular-nums"><strong>{plan.start}–{plan.end}{plan.end! < plan.start ? " (+1 dia)" : ""}</strong>
    <span className="small">{breaks(plan).map(([from, to]) => `${from}–${to}`).join(" · ") || "Sem pausa prevista"}</span>
  </div>;
}

export function WeekNav({ base, week, member, range }: {
  base: string; week: string[]; member?: number; range?: { from: string; to: string };
}) {
  const href = (day: string) => {
    const query = new URLSearchParams({ semana: day });
    if (member) query.set("pessoa", String(member));
    if (range) {
      query.set("inicio", range.from);
      query.set("fim", range.to);
    }
    return `${base}?${query}`;
  };
  return <nav aria-label="Navegar por semanas" className="flex flex-wrap items-center gap-2">
    <Link className="secondary" href={href(addDays(week[0], -7))} aria-label="Semana anterior"><ArrowLeft size={17} aria-hidden /></Link>
    <span className="px-2 text-sm font-semibold tabular-nums">{shortDay(week[0])}–{shortDay(week[6])}/{week[6].slice(0, 4)}</span>
    <Link className="secondary" href={href(addDays(week[0], 7))} aria-label="Próxima semana"><ArrowRight size={17} aria-hidden /></Link>
    <Link className="secondary" href={href(dayKey())}><CalendarDays size={17} aria-hidden />Semana atual</Link>
  </nav>;
}

export function DayLabel({ day }: { day: string }) {
  return <><span className="capitalize">{weekday(day)}</span> <time dateTime={day}>{shortDay(day)}</time></>;
}

export function Events({ events, day }: { events: Map<string, Date>; day: string }) {
  if (!events.size) return <EmptyState>Nenhuma batida neste turno.</EmptyState>;
  return <dl className="grid gap-2">{slots.map(slot => {
    const at = events.get(slot);
    return at ? <div key={slot} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-stone-50 px-3 py-2.5 text-sm">
      <dt className="flex items-center gap-2"><Clock3 size={15} className="shrink-0 text-slate-500" aria-hidden />{label(slot)}</dt><dd className="font-bold"><time dateTime={at.toISOString()}>{clock(at)}{dayKey(at) !== day && ` · ${shortDay(dayKey(at))}`}</time></dd>
    </div> : null;
  })}</dl>;
}
