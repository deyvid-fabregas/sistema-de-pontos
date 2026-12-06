"use server";

import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth";
import { setEntryWindow } from "../../lib/administration";
import { validDay } from "../../lib/time";

const field = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
const id = (value: string) => /^\d{1,10}$/.test(value) && Number(value) <= 2147483647 ? Number(value) : 0;

export async function updatePunchPermission(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO" && actor.role !== "SUPERVISOR") redirect("/");
  const members = data.getAll("member").map(value => id(String(value)));
  const day = field(data, "day");
  const result = await setEntryWindow(actor, members, day, data.get("operation") === "remove" ? null :
    { entryFrom: field(data, "entryFrom"), entryUntil: field(data, "entryUntil") });
  if (actor.role === "SUPERVISOR" || data.has("batch")) {
    const back = new URLSearchParams({ dia: day, autorizacao: result });
    const base = actor.role === "CEO" ? "/ceo" : "/equipe";
    redirect(`${base}?${back}#autorizacoes`);
  }
  const back = new URLSearchParams({ pessoa: String(members[0]), aviso: result });
  if (validDay(day)) back.set("semana", day);
  redirect(`/ceo?${back}#escalas`);
}
