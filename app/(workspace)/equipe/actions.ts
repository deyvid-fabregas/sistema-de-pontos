"use server";

import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { createAccount } from "../../../lib/administration";
import { addExistingEmployee, removeEmployee } from "../../../lib/teams";

const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const id = (data: FormData, key: string) => {
  const value = Number(text(data, key));
  return Number.isInteger(value) && value > 0 && value <= 2147483647 ? value : 0;
};

export async function createEmployee(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "SUPERVISOR") redirect("/");
  const result = await createAccount(actor, text(data, "name"), text(data, "email").toLowerCase(),
    data.get("password"), "EMPLOYEE", id(data, "team"));
  redirect(`/equipe?aviso=${result}`);
}

export async function linkEmployee(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "SUPERVISOR") redirect("/");
  const result = await addExistingEmployee(actor, id(data, "team"), text(data, "email").toLowerCase());
  redirect(`/equipe?aviso=${result}`);
}

export async function unlinkEmployee(data: FormData) {
  const actor = await requireUser();
  if (actor.role !== "SUPERVISOR") redirect("/");
  const result = await removeEmployee(actor, id(data, "team"), id(data, "member"));
  redirect(`/equipe?aviso=${result}`);
}
