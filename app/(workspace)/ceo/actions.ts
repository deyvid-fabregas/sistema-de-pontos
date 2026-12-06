"use server";

import { redirect } from "next/navigation";
import { setPeriod } from "../../../lib/periods";
import { setActive } from "../../../lib/access";
import { createAccount, setEntryWindow } from "../../../lib/administration";
import { requireUser } from "../../../lib/auth";
import { changeShift } from "../../../lib/service";
import { changeTeamSupervisor, createTeam, moveTeamMember } from "../../../lib/teams";
import { validDay } from "../../../lib/time";

const field = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
const id = (value: string) => /^\d{1,10}$/.test(value) && Number(value) <= 2147483647 ? Number(value) : 0;

export async function addTeam(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const result = await createTeam(actor, field(data, "name"), id(field(data, "supervisor")), id(field(data, "reviewer")));
  redirect(`/ceo?aviso=${result}#equipes`);
}

export async function assignSupervisor(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const result = await changeTeamSupervisor(actor, id(field(data, "team")), id(field(data, "supervisor")));
  redirect(`/ceo?aviso=${result}#equipes`);
}

export async function transferMember(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const destination = field(data, "team");
  const result = await moveTeamMember(actor, id(field(data, "member")), destination === "none" ? null : id(destination));
  redirect(`/ceo?aviso=${result}#equipes`);
}

export async function addAccount(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const team = field(data, "team");
  const result = await createAccount(actor, field(data, "name"), field(data, "email").toLowerCase(),
    data.get("password"), field(data, "role"), team ? id(team) : null);
  redirect(`/ceo?aviso=${result}`);
}

export async function saveGlobalShift(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const member = id(field(data, "member"));
  const day = field(data, "day");
  const result = await changeShift(actor, member, day, field(data, "start"), field(data, "end"), field(data, "pauses"), data.get("confirmed") === "on");
  const back = new URLSearchParams({ aviso: result, pessoa: String(member) });
  if (validDay(day)) back.set("semana", day);
  if (result.startsWith("warnings-")) {
    for (const key of ["start", "end", "pauses"]) back.set(key, field(data, key));
  }
  for (const key of ["equipe", "inicio", "fim"]) {
    const value = field(data, key);
    if (key === "equipe" ? id(value) > 0 : validDay(value)) back.set(key, value);
  }
  redirect(`/ceo?${back}#escalas`);
}

export async function updatePunchPermission(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const members = data.getAll("member").map(value => id(String(value)));
  const day = field(data, "day");
  const result = await setEntryWindow(actor, members, day, data.get("operation") === "remove" ? null :
    { entryFrom: field(data, "entryFrom"), entryUntil: field(data, "entryUntil") });
  if (data.has("batch")) {
    const back = new URLSearchParams({ dia: day, autorizacao: result });
    redirect(`/ceo?${back}#autorizacoes`);
  }
  const back = new URLSearchParams({ pessoa: String(members[0]), aviso: result });
  if (validDay(day)) back.set("semana", day);
  redirect(`/ceo?${back}#escalas`);
}

export async function updateActive(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "CEO") redirect("/");
  const state = field(data, "active");
  if (state !== "true" && state !== "false") redirect("/ceo?aviso=invalid");
  const result = await setActive(actor.id, id(field(data, "member")), state === "true", actor.ip);
  redirect("/ceo?aviso=" + result);
}

export async function updatePeriod(data: FormData) {
  const actor = await requireUser();
  const operation = field(data, "operation");
  if (operation !== "close" && operation !== "reopen") redirect("/ceo?aviso=invalid");
  const code = await setPeriod(actor, field(data, "month"), operation === "close");
  redirect("/ceo?aviso=" + code);
}
