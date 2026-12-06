"use client";

import { useState } from "react";
import { confirmEnrollment, startEnrollment } from "./security-actions";

export function Security({ required }: { required: boolean }) {
  const [secret, setSecret] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  async function start(form: FormData) {
    const result = await startEnrollment(form);
    setSecret(result || "");
    setMessage(result ? "" : "Confira sua senha atual.");
  }

  async function confirm(form: FormData) {
    const result = await confirmEnrollment(form);
    setSecret("");
    if (result) setCodes(result);
    else setMessage("Código inválido ou expirado. Inicie novamente.");
  }

  return <div className="grid gap-4">
    <span className={`chip w-fit ${codes.length ? "chip-success" : required ? "chip-pending" : ""}`}>
      {codes.length ? "Ativada" : required ? "Obrigatória para o seu papel" : "Desativada"}
    </span>
    {codes.length > 0 ? <>
      <p>Guarde estes códigos de recuperação. Cada um pode ser usado uma vez.</p>
      <ul className="grid grid-cols-2 gap-2">{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul>
      <a className="secondary w-fit" href="/conta">Concluir</a>
    </> : secret ? <form className="grid gap-3" action={confirm}>
      <p id="authenticator-help">Cadastre esta chave no autenticador com 6 dígitos e intervalo de 30 segundos.</p>
      <code className="break-all">{secret}</code>
      <label>Código do autenticador<input name="code" inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]{6}" required aria-describedby="authenticator-help" /></label>
      <button className="button w-fit">Confirmar ativação</button>
    </form> : <form className="grid gap-3" action={start}>
      <label>Senha atual<input name="password" type="password" autoComplete="current-password" required
        maxLength={128} aria-describedby={message ? "security-error" : undefined} /></label>
      <button className="secondary w-fit">Configurar autenticador</button>
    </form>}
    {message && <p id="security-error" role="alert" className="rounded-xl bg-rose-100 p-3 text-sm text-rose-900">{message}</p>}
  </div>;
}