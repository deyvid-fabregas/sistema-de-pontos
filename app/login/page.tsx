import { redirect } from "next/navigation";
import { currentUser } from "../../lib/auth";
import { signIn } from "../actions";
import { SubmitButton } from "./submit-button";

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  if (await currentUser()) redirect("/");
  const { erro } = await searchParams;
  return <main className="mx-auto grid min-h-dvh max-w-5xl place-items-center gap-8 px-4 py-10 sm:px-8 md:grid-cols-2">
    <section className="w-full self-stretch rounded-3xl bg-accent-dark p-8 text-white md:flex md:flex-col md:justify-center md:p-12">
      <p className="mb-5 text-sm font-semibold text-emerald-100">Controle de jornada</p>
      <h1 className="text-4xl sm:text-5xl">Ponto e Escala</h1>
      <p className="mt-4 max-w-sm leading-relaxed text-emerald-100">Registre seu ponto, acompanhe sua escala e solicite correções de horário.</p>
    </section>
    <section className="card grid w-full max-w-md gap-5">
      <div><h2>Entrar</h2><p className="small mt-1">Use o e-mail e a senha da sua conta.</p></div>
      {erro && <p role="alert" className="warning">E-mail ou senha inválidos.</p>}
      <form action={signIn} className="grid gap-4">
        <label>E-mail<input name="email" type="email" autoComplete="username" maxLength={191} required /></label>
        <label>Senha<input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
        <SubmitButton />
      </form>
    </section>
  </main>;
}
