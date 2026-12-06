"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";

const errors = {
  current: "Senha atual incorreta.",
  reused: "A nova senha precisa ser diferente da atual.",
  length: "A nova senha deve ter de 10 a 128 caracteres.",
  confirm: "A confirmação é diferente da nova senha.",
};

function PasswordField({ name, label, error }: {
  name: "current" | "next" | "confirm"; label: string; error: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const description = [name === "next" && "password-help", error && "password-error"].filter(Boolean).join(" ");
  return <div className="grid gap-1.5">
    <label htmlFor={name}>{label}</label>
    <div className="relative">
      <input id={name} name={name} type={visible ? "text" : "password"} required
        minLength={name === "current" ? undefined : 10} maxLength={128} className="pr-12"
        autoComplete={name === "current" ? "current-password" : "new-password"}
        aria-invalid={error || undefined} aria-describedby={description || undefined} />
      <button type="button" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} aria-controls={name}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-muted"
        onClick={() => setVisible(!visible)}><Icon size={19} aria-hidden /></button>
    </div>
    {name === "next" && <p className="small" id="password-help">Use de 10 a 128 caracteres e diferente da atual</p>}
  </div>;
}

function SubmitPassword() {
  const { pending } = useFormStatus();
  return <button className="button w-fit disabled:opacity-60" disabled={pending}>{pending ? "Alterando senha…" : "Alterar senha"}</button>;
}

export function PasswordForm({ action, result }: { action: (data: FormData) => Promise<void>; result?: string }) {
  const [mismatch, setMismatch] = useState(false);
  const code = mismatch ? "confirm" : result;
  const message = code && Object.hasOwn(errors, code) ? errors[code as keyof typeof errors] : null;
  return <form action={action} className="grid gap-4" onChange={() => setMismatch(false)} onSubmit={event => {
    const fields = new FormData(event.currentTarget);
    if (fields.get("next") !== fields.get("confirm")) {
      event.preventDefault();
      setMismatch(true);
      event.currentTarget.querySelector<HTMLInputElement>("#confirm")?.focus();
    }
  }}>
    <PasswordField name="current" label="Senha atual" error={code === "current"} />
    <PasswordField name="next" label="Nova senha" error={code === "reused" || code === "length"} />
    <PasswordField name="confirm" label="Confirmar nova senha" error={code === "confirm"} />
    {message && <p id="password-error" role="alert" className="rounded-xl bg-rose-100 p-3 text-sm font-semibold text-rose-900">{message}</p>}
    {code === "ok" && <p role="status" className="rounded-xl bg-emerald-100 p-3 text-sm font-semibold text-emerald-900">Senha alterada. As outras sessões foram encerradas.</p>}
    <SubmitPassword />
  </form>;
}
