import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser, sessionDigest } from "../../lib/auth";
import { changePassword } from "../../lib/access";
import { db } from "../../lib/db";
import { requiresTotp } from "../../lib/totp";
import { privacyVersion } from "../../lib/privacy";
import { Security } from "./security";
import { signOut } from "../actions";

async function save(data: FormData) {
  "use server";
  const user = await requireUser(true);
  const ok = await changePassword(user.id, await sessionDigest(), String(data.get("current") ?? ""), String(data.get("next") ?? ""));
  redirect(ok ? "/conta?resultado=ok" : "/conta?resultado=erro");
}

async function accept(form: FormData) {
  "use server";
  const user=await requireUser(true);
  if(form.get("accept")==="on" && !user.mustChangePassword) await db.user.update({where:{id:user.id},data:{privacyVersion,privacyAcceptedAt:new Date()}});
  redirect("/conta");
}
export default async function Account({ searchParams }: { searchParams: Promise<{ resultado?: string }> }) {
  const user = await requireUser(true);
  const { resultado } = await searchParams;
  return <main className="mx-auto grid max-w-lg gap-4 p-5"><h1>Minha conta</h1><p>{user.name} · {user.email}</p>
    {user.mustChangePassword && <p className="warning">Troque a senha inicial para acessar o sistema.</p>}
    {resultado && <p role="status">{resultado === "ok" ? "Senha alterada. As outras sessões foram encerradas." : "Confira a senha atual e escolha uma senha diferente, de 10 a 128 caracteres."}</p>}
    <form action={save} className="card grid gap-4">
      <label>Senha atual<input name="current" type="password" autoComplete="current-password" maxLength={128} required /></label>
      <label>Nova senha (10 a 128 caracteres)<input name="next" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
      <button className="button">Alterar senha</button>
    </form>{!user.mustChangePassword && <Link className="secondary" href="/">Voltar para Hoje</Link>}
    {!user.mustChangePassword && user.privacyVersion!==privacyVersion && <form action={accept} className="card grid gap-3"><Link href="/privacidade">Ler política de privacidade</Link><label className="check-row"><input type="checkbox" name="accept" required/>Li e aceito a política, versão {privacyVersion}.</label><button className="button">Registrar aceite</button></form>}
    {!user.mustChangePassword && (user.totpEnabled ? <p>Autenticação em dois fatores ativada.</p> : <>{requiresTotp(user.role) && <p className="warning">Seu papel exige a ativação do autenticador.</p>}{process.env.TOTP_ENCRYPTION_KEY ? <Security/> : <p>Solicite a configuração da chave 2FA ao administrador.</p>}</>)}
    <Link href="/privacidade" className="secondary">Política de privacidade</Link>
    {user.privacyVersion===privacyVersion && !user.mustChangePassword && <a href="/conta/dados" className="secondary">Exportar meus dados em JSON</a>}
    <form action={signOut}><button className="secondary">Sair</button></form></main>;
}
