"use client";
import { useState } from "react";
import { startEnrollment, confirmEnrollment } from "./security-actions";
export function Security() {
  const [secret,setSecret]=useState("");
  const [codes,setCodes]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  return <section className="card grid gap-3"><h2>Autenticação em dois fatores</h2>
    {codes.length ? <><p>Guarde estes códigos de recuperação. Cada um pode ser usado uma vez.</p><ul>{codes.map(c=><li key={c}><code>{c}</code></li>)}</ul><a className="secondary" href="/conta">Concluir</a></> :
    secret ? <form className="grid gap-3" action={async f=>{const result=await confirmEnrollment(f);setSecret("");if(result)setCodes(result);else setMessage("Código inválido ou expirado. Inicie novamente.");}}><p>Cadastre esta chave no autenticador com 6 dígitos e intervalo de 30 segundos.</p><code className="break-all">{secret}</code><label>Código do autenticador<input name="code" inputMode="numeric" pattern="[0-9]{6}" required/></label><button className="button">Confirmar ativação</button></form> :
    <form className="grid gap-3" action={async f=>{const result=await startEnrollment(f);if(result){setSecret(result);setMessage("");}else setMessage("Confira sua senha atual.");}}><label>Senha atual<input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label><button className="secondary">Configurar autenticador</button></form>}
    <p role="status">{message}</p></section>;
}
