"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton() {
  const { pending } = useFormStatus();

  return <button className="button disabled:cursor-wait disabled:opacity-70" type="submit" disabled={pending} aria-live="polite">
    {pending ? "Entrando..." : "Entrar"}
  </button>;
}
