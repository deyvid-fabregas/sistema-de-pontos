import { KeyRound, Mail, ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { currentUser } from "../../lib/auth";
import { signIn } from "../actions";
import { Brand } from "../brand";
import { SubmitButton } from "./submit-button";

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  if (await currentUser()) redirect("/");
  const { erro } = await searchParams;
  return <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-1">
    <section className="login-panel flex flex-col gap-10 border-b-4 border-amber-500 px-6 py-7 text-white lg:border-r-4 lg:border-b-0 lg:p-12">
      <Brand />
      <div className="hidden max-w-lg lg:my-auto lg:block">
        <h2 className="text-5xl leading-tight">Ponto e escalas da sua equipe</h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-slate-300">Registre sua jornada e acompanhe seus turnos e ajustes de horário.</p>
      </div>
    </section>
    <section className="grid auto-rows-max place-items-center px-4 py-10 lg:content-center lg:p-12">
      <div className="card grid w-full max-w-md gap-6">
        <div><h1>Entrar</h1><p className="small mt-2">Use o e-mail e a senha da sua conta.</p></div>
        {erro && <p role="alert" className="warning"><ShieldAlert size={18} aria-hidden />Dados de acesso inválidos ou temporariamente bloqueados.</p>}
        <form action={signIn} className="grid gap-4">
          <label><span className="flex items-center gap-2"><Mail size={16} aria-hidden />E-mail</span><input name="email" type="email" autoComplete="username" maxLength={191} required /></label>
          <label><span className="flex items-center gap-2"><KeyRound size={16} aria-hidden />Senha</span><input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
          <label>Código 2FA ou de recuperação (quando ativado)<input name="code" autoComplete="one-time-code" maxLength={24}/></label>
          <SubmitButton />
        </form>
      </div>
    </section>
  </main>;
}
