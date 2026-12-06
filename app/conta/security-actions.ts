"use server";
import { requireUser, sessionDigest } from "../../lib/auth";
import { beginEnrollment, finishEnrollment } from "../../lib/totp";
export async function startEnrollment(form: FormData) {
  const user=await requireUser(true);
  return beginEnrollment(user.id,await sessionDigest(),String(form.get("password")??""));
}
export async function confirmEnrollment(form:FormData) {
  const user=await requireUser(true);
  return finishEnrollment(user.id,await sessionDigest(),String(form.get("code")??""));
}
