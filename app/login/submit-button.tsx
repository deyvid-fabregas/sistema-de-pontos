"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle, LogIn } from "lucide-react";

export function SubmitButton() {
  const { pending } = useFormStatus();

  return <button className="button disabled:cursor-wait disabled:opacity-70" type="submit" disabled={pending} aria-live="polite">
    {pending ? <LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden /> : <LogIn size={18} aria-hidden />}
    {pending ? "Entrando..." : "Entrar"}
  </button>;
}
