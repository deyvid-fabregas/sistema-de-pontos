import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { requireUser } from "../../lib/auth";
import { signOut } from "../actions";
import { Brand } from "../brand";
import { roleName } from "../ui";
import { Navigation, type Destination } from "./navigation";

export default async function Workspace({ children }: { children: React.ReactNode }) {
  const user = await requireUser(true);
  const links: Destination[] = ["/", "/escala", "/historico"];
  if (user.role === "SUPERVISOR") links.push("/equipe", "/resumo");
  if (user.role === "REVIEWER") links.push("/resumo");
  if (user.role !== "EMPLOYEE") links.push("/ajustes");
  if (user.role === "CEO") links.push("/ceo");

  if (user.role === "CEO" || user.role === "SUPERVISOR") links.push("/gestao");
  links.push("/espelho", "/afastamentos", "/notificacoes", "/conta");
  const account = <div className="grid gap-3 border-t border-slate-700 pt-4">
    <div className="flex items-center gap-3">
      <UserRound size={19} className="shrink-0 text-amber-400" aria-hidden />
      <div className="min-w-0 break-words"><p className="text-sm font-semibold text-white">{user.name}</p><p className="text-xs text-slate-300">{roleName[user.role]}</p></div>
    </div>
    <form action={signOut}><button className="sidebar-link w-full"><LogOut size={18} aria-hidden />Sair</button></form>
  </div>;

  return <>
    <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3">Ir para o conteúdo</a>
    <header className="workspace-sidebar">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="w-fit"><Brand /></Link>
        {links.length === 4 && <form action={signOut} className="lg:hidden">
          <button aria-label="Sair" className="sidebar-link px-2.5"><LogOut size={19} aria-hidden /></button>
        </form>}
      </div>
      <Navigation links={links}>{account}</Navigation>
      <div className="mt-auto hidden lg:block">{account}</div>
    </header>
    <main id="conteudo" className="workspace-main">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5 sm:gap-6">{children}</div>
    </main>
  </>;
}
