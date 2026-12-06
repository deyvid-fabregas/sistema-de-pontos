import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { addDays, clock, dayKey, duration, validDay } from "./time";
import { timeHistory } from "./views";
import { label, slots } from "./work";
import type { Actor } from "./service";

export function reportScope(actor: Actor): Prisma.UserWhereInput {
  if (actor.role === "CEO") return {};
  if (actor.role === "SUPERVISOR") return { OR: [{ id: actor.id }, { team: { supervisorId: actor.id } }] };
  if (actor.role === "REVIEWER") return { OR: [{ id: actor.id }, { role: "SUPERVISOR", team: { reviewerId: actor.id } }] };
  return { id: actor.id };
}

export const reportColumns = ["Pessoa", "Data", "Período", "Previsto", "Batidas originais", "Batidas consideradas", "Ajustes aprovados", "Abono", "Atraso", "Extra", "Saldo", "Localização das batidas"];
const marks = (events: Map<string,Date>) => slots.filter(slot => events.has(slot)).map(slot => label(slot) + " " + clock(events.get(slot)!)).join(" | ");

export async function monthlyReport(actor: Actor, month: string, person: number | null, team: number | null) {
  if (!validDay(month + "-01") || [person,team].some(id => id !== null && (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647))) return null;
  const scope = reportScope(actor);
  const people = await db.user.findMany({ where: { AND: [scope, person ? { id: person } : {}, team ? { teamId: team } : {}] }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } });
  if (!people.length) return null;
  const from = month + "-01";
  const next = new Date(from);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const to = addDays(next.toISOString().slice(0,10), -1);
  const roles = new Map(people.map(person => [person.id, person.role] as const));
  const history = await timeHistory(people.map(p => p.id), from, to, roles, scope);
  const period = await db.periodClose.findUnique({ where: { month } });
  const rows: string[][] = [];
  for (const p of people) for (let day = from; day <= to; day = addDays(day,1)) {
    const d = history(p.id, day);
    rows.push([p.name, day, period?.closedAt && !period.reopenedAt ? "Fechado" : "Aberto", duration(d.expected),
      marks(new Map(d.originals.map(row => [row.slot,row.at]))), marks(d.events),
      d.adjustments.filter(row => row.status === "APPROVED").map(row => label(row.slot) + " " + (row.proposedAt ? dayKey(row.proposedAt) + " " + clock(row.proposedAt) : "excluída") + " · " + row.reason).join(" | "),
      d.leave?.type ?? "", d.outsideShift && p.role !== "CEO" ? "Entrada fora do turno" : duration(d.late), duration(d.extra), duration(p.role === "CEO" && !d.events.size ? 0 : d.balance),
      d.originals.map(row => label(row.slot) + " · " + (row.locationStatus ?? "Sem avaliação")).join(" | ")]);
  }
  return rows;
}

export function csv(rows: string[][]) {
  const escape = (value: string) => '"' + (/^[\s]*[=+@\-\t\r]/.test(value) ? "'" : "") + value.replaceAll('"','""') + '"';
  return "\uFEFF" + rows.map(row => row.map(escape).join(";")).join("\r\n") + "\r\n";
}
