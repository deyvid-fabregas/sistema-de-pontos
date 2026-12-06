"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { isIP } from "node:net";
import { logout, requireUser, setSessionCookie } from "../lib/auth";
import { authenticate } from "../lib/access";
import { coordinates } from "../lib/location";
import { withAttachment } from "../lib/attachments";
import { cancelAdjustment, changeShift, decideAdjustment, recordPunch, requestAdjustment } from "../lib/service";
import { validDay } from "../lib/time";

const value = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const positiveId = (input: string) => /^\d{1,10}$/.test(input) && Number(input) <= 2147483647 ? Number(input) : 0;

export async function signIn(data: FormData) {
  const email = value(data, "email").toLowerCase();
  const password = data.get("password");
  if (typeof password !== "string" || password.length > 128 || email.length > 191) redirect("/login?erro=1");
  const address = process.env.TRUST_PROXY_IP === "true" ? (await headers()).get("x-real-ip") : null;
  const session = await authenticate(email, password, address && isIP(address) ? address : "local", value(data,"code").slice(0,64));
  if (!session) redirect("/login?erro=1");
  await setSessionCookie(session.token, session.expiresAt);
  redirect(session.mustChangePassword ? "/conta" : "/");
}

export async function signOut() {
  await logout();
  redirect("/login");
}

export async function punch(data: FormData) {
  const user = await requireUser();
  const result = await recordPunch(user.id, value(data, "day"), value(data, "slot"), coordinates(data.get("latitude"),data.get("longitude"),data.get("accuracy")), user.ip);
  if (typeof result === "string") redirect(`/?aviso=${result}`);
  const back = new URLSearchParams({ aviso: result.code });
  if (result.code === "early") back.set("liberacao", result.release);
  redirect(`/?${back}`);
}

export async function saveShift(data: FormData) {
  const user = await requireUser();
  const day = value(data, "day");
  const member = positiveId(value(data, "member"));
  const result = await changeShift(user, member, day, value(data, "start"), value(data, "end"), value(data, "pauses"), data.get("confirmed") === "on");
  const back = new URLSearchParams({ aviso: result, pessoa: String(member) });
  if (validDay(day)) back.set("semana", day);
  if (result.startsWith("warnings-")) {
    for (const key of ["start", "end", "pauses"]) back.set(key, value(data, key));
  }
  for (const key of ["inicio", "fim"]) {
    const date = value(data, key);
    if (validDay(date)) back.set(key, date);
  }
  redirect(`/equipe?${back}`);
}

export async function sendAdjustment(data: FormData) {
  const user = await requireUser();
  const day = value(data, "day");
  const result = await withAttachment(data.get("attachment"), key => requestAdjustment(user, day, value(data, "slot"), value(data, "operation"),
    value(data, "localDay"), value(data, "time"), value(data, "reason"), key));
  const back = new URLSearchParams({ aviso: result });
  const from = value(data, "from");
  const to = value(data, "to");
  if (validDay(from) && validDay(to)) {
    back.set("inicio", from);
    back.set("fim", to);
  }
  redirect(`/historico?${back}`);
}

export async function reviewAdjustment(data: FormData) {
  const actor = await requireUser();
  const result = await decideAdjustment(actor, positiveId(value(data, "id")), value(data, "decision"), value(data, "reason"));
  redirect(`/ajustes?aviso=${result}`);
}

export async function cancelRequest(data: FormData) {
  const actor = await requireUser();
  const code = await cancelAdjustment(actor, positiveId(value(data, "id")));
  redirect("/historico?aviso=" + code);
}
