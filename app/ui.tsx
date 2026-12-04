import Link from "next/link";
import type { Role } from "@prisma/client";
import type { Plan } from "../lib/work";
import { breaks, label, slots } from "../lib/work";
import { addDays, clock, dayKey, shortDay, weekday } from "../lib/time";

export const roleName: Record<Role, string> = {
  EMPLOYEE: "Funcionário", SUPERVISOR: "Supervisor", REVIEWER: "Responsável por ajustes", CEO: "CEO",
};

const notices: Record<string, string> = {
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
  return typeof code === "string" && Object.hasOwn(notices, code)
    ? <p role="status" className="rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold">{notices[code]}</p>
    : null;
}

export function Heading({ title, description }: { title: string; description: string }) {
  return <header className="grid gap-2"><h1>{title}</h1><p className="text-muted">{description}</p></header>;
}

export function PlanDetails({ plan }: { plan?: Plan | null }) {
  if (!plan) return <span>Sem programação</span>;
  if (!plan.start) return <span>Folga</span>;
  return <div className="grid gap-1"><strong>{plan.start}–{plan.end}{plan.end! < plan.start ? " (+1 dia)" : ""}</strong>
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
    <Link className="secondary" href={href(addDays(week[0], -7))} aria-label="Semana anterior">←</Link>
    <span className="px-2 text-sm font-semibold">{shortDay(week[0])}–{shortDay(week[6])}/{week[6].slice(0, 4)}</span>
    <Link className="secondary" href={href(addDays(week[0], 7))} aria-label="Próxima semana">→</Link>
    <Link className="secondary" href={href(dayKey())}>Semana atual</Link>
  </nav>;
}

export function DayLabel({ day }: { day: string }) {
  return <><span className="capitalize">{weekday(day)}</span> <time dateTime={day}>{shortDay(day)}</time></>;
}

export function Events({ events, day }: { events: Map<string, Date>; day: string }) {
  if (!events.size) return <p className="small">Nenhuma batida.</p>;
  return <dl className="grid gap-2">{slots.map(slot => {
    const at = events.get(slot);
    return at ? <div key={slot} className="flex justify-between gap-3 border-b border-line pb-2 text-sm">
      <dt>{label(slot)}</dt><dd className="font-semibold"><time dateTime={at.toISOString()}>{clock(at)}{dayKey(at) !== day && ` · ${shortDay(dayKey(at))}`}</time></dd>
    </div> : null;
  })}</dl>;
}
