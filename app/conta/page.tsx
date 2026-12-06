import Link from "next/link";
import { ArrowLeft, Download, FileText, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { requireUser, sessionDigest } from "../../lib/auth";
import { changePassword } from "../../lib/access";
import { db } from "../../lib/db";
import { requiresTotp } from "../../lib/totp";
import { privacyVersion } from "../../lib/privacy";
import { Security } from "./security";
import { signOut } from "../actions";
import { Heading, roleName, Section } from "../ui";
import { PasswordForm } from "./password-form";
import { zone } from "../../lib/time";

async function save(data: FormData) {
  "use server";
  const user = await requireUser(true);
  const current = String(data.get("current") ?? "");
  const next = String(data.get("next") ?? "");
  if (next !== data.get("confirm")) redirect("/conta?resultado=confirm");
  if (next.length < 10 || next.length > 128) redirect("/conta?resultado=length");
  if (next === current) redirect("/conta?resultado=reused");
  const ok = await changePassword(user.id, await sessionDigest(), current, next);
  redirect(ok ? "/conta?resultado=ok" : "/conta?resultado=current");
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
  const firstAccess = user.mustChangePassword;
  const accepted = user.privacyVersion === privacyVersion;
  const required = requiresTotp(user.role);
  const names = user.name.trim().split(/\s+/);
  const initials = (names[0][0] ?? "") + (names.length > 1 ? names[names.length - 1][0] : "");
  return <main className="mx-auto grid max-w-2xl gap-5 px-4 py-6 sm:gap-6 sm:py-10">
    {!firstAccess && <Link href="/" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-muted hover:underline">
      <ArrowLeft size={17} aria-hidden />Voltar para Hoje</Link>}
    <Heading title={firstAccess ? "Defina sua nova senha" : "Minha conta"}
      description={firstAccess ? "Troque a senha inicial para liberar o acesso ao sistema." : "Gerencie a segurança e a privacidade da sua conta."} />
    {!firstAccess && <div className="card flex items-center gap-4">
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-slate-900 font-display text-xl font-bold text-amber-300">{initials.toLocaleUpperCase("pt-BR")}</span>
      <div className="grid min-w-0 gap-1 break-words"><strong>{user.name}</strong><span className="small">{user.email}</span>
        <span className="chip w-fit">{roleName[user.role]}</span></div>
    </div>}
    <Section title="Senha" icon={KeyRound} description="Confirme sua senha atual para escolher uma nova.">
      <PasswordForm action={save} result={resultado} />
    </Section>
    {!firstAccess && <>
      <Section title="Autenticação em dois fatores" icon={ShieldCheck} description="Use um código do autenticador para proteger seu login.">
        {!user.totpEnabled && process.env.TOTP_ENCRYPTION_KEY ? <Security required={required} /> : <>
        <span className={`chip w-fit ${user.totpEnabled ? "chip-success" : required ? "chip-pending" : ""}`}>
          {user.totpEnabled ? "Ativada" : required ? "Obrigatória para o seu papel" : "Desativada"}
        </span>
        {!user.totpEnabled && <p className="small">Solicite a configuração da chave 2FA ao administrador.</p>}
        </>}
      </Section>
      <Section title="Privacidade e dados" icon={FileText} description="Consulte a política vigente e acesse seus dados pessoais.">
        <span className={`chip w-fit ${accepted ? "chip-success" : "chip-pending"}`}>
          {accepted ? "Política vigente aceita" + (user.privacyAcceptedAt ? " em " + user.privacyAcceptedAt.toLocaleDateString("pt-BR", { timeZone: zone }) : "") : "Aceite pendente"}
        </span>
        <Link href="/privacidade" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-accent underline underline-offset-4">
          <FileText size={18} aria-hidden />Ler política de privacidade</Link>
        {accepted ? <a href="/conta/dados" className="secondary w-fit"><Download size={18} aria-hidden />Exportar meus dados (JSON)</a>
          : <form action={accept} className="grid gap-3">
            <label className="check-row"><input type="checkbox" name="accept" required />Li e aceito a política (versão {privacyVersion})</label>
            <button className="button w-fit">Registrar aceite</button>
          </form>}
      </Section>
      <footer className="border-t border-line pt-4"><form action={signOut}><button className="secondary"><LogOut size={18} aria-hidden />Sair</button></form></footer>
    </>}
  </main>;
}
