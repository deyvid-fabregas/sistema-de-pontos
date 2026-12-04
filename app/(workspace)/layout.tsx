import Link from "next/link";
import { requireUser } from "../../lib/auth";
import { signOut } from "../actions";
import { roleName } from "../ui";

export default async function Workspace({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const links = [
    ["/", "Hoje"], ["/historico", "Histórico"], ["/escala", "Minha escala"],
    ...(user.role === "SUPERVISOR" ? [["/equipe", "Escalas da equipe"], ["/resumo", "Resumo semanal"]] : []),
    ...(user.role === "SUPERVISOR" || user.role === "REVIEWER" ? [["/ajustes", "Ajustes"]] : []),
    ...(user.role === "CEO" ? [["/ceo", "Administração"]] : []),
  ];
  return <>
    <a href="#conteudo" className="sr-only focus:not-sr-only">Ir para o conteúdo</a>
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2 font-bold"><span aria-hidden className="grid size-8 place-items-center rounded-lg bg-accent text-white">◷</span>Ponto e Escala</Link>
        <div className="flex flex-wrap items-center gap-3">
          <div><p className="text-sm font-semibold">{user.name}</p><p className="text-xs text-muted">{roleName[user.role]}</p></div>
          <form action={signOut}><button className="secondary">Sair</button></form>
        </div>
      </div>
      <nav aria-label="Menu principal" className="mx-auto flex max-w-6xl flex-wrap gap-x-1 gap-y-1 px-4 pb-3 sm:px-8">
        {links.map(([href, title]) => <Link key={href} href={href} className="rounded-lg px-2.5 py-2 text-sm font-semibold text-accent-dark hover:bg-mint">{title}</Link>)}
      </nav>
    </header>
    <main id="conteudo" className="mx-auto grid max-w-6xl gap-5 px-4 py-7 sm:gap-6 sm:px-8 sm:py-10">{children}</main>
  </>;
}
