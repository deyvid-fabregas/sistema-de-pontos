"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BarChart3, Building2, CalendarDays, ClipboardCheck, Clock3, History, Menu, Users, X } from "lucide-react";

const pages = {
  "/": { title: "Hoje", icon: Clock3 },
  "/escala": { title: "Minha escala", short: "Escala", icon: CalendarDays },
  "/historico": { title: "Histórico", icon: History },
  "/equipe": { title: "Minha equipe", short: "Equipe", icon: Users },
  "/resumo": { title: "Resumo semanal", short: "Resumo", icon: BarChart3 },
  "/ajustes": { title: "Ajustes", icon: ClipboardCheck },
  "/afastamentos": { title: "Afastamentos", icon: CalendarDays },
  "/espelho": { title: "Espelho mensal", icon: History },
  "/gestao": { title: "Gestão de pessoal", icon: Users },
  "/notificacoes": { title: "Notificações", icon: Bell },
  "/conta": { title: "Minha conta", icon: Users },
  "/ceo": { title: "Painel CEO", icon: Building2 },
};

export type Destination = keyof typeof pages;

export function Navigation({ links, children }: { links: Destination[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const open = menuPath === pathname;
  const direct = links.length === 4 ? links
    : links.includes("/equipe") ? ["/", "/escala", "/equipe"] as const : links.slice(0, 3);

  function navigationLink(href: Destination, mobile = false) {
    const page = pages[href];
    const Icon = page.icon;
    return <Link key={href} href={href} onClick={() => setMenuPath(null)} aria-current={href === pathname ? "page" : undefined}
      className={mobile ? "bottom-link" : "sidebar-link"}>
      <Icon size={19} aria-hidden />{mobile && "short" in page ? page.short : page.title}
    </Link>;
  }

  return <>
    <nav aria-label="Menu principal" className="hidden gap-1 lg:grid">{links.map(href => navigationLink(href))}</nav>
    <nav aria-label="Atalhos" className="bottom-nav lg:hidden">
      {direct.map(href => navigationLink(href, true))}
      {links.length !== 4 && <button type="button" className="bottom-link" aria-expanded={open} aria-controls="menu-mobile"
        onClick={() => setMenuPath(open ? null : pathname)}>
        {open ? <X size={19} aria-hidden /> : <Menu size={19} aria-hidden />}{links.length === 3 ? "Conta" : "Mais"}
      </button>}
      {links.length !== 4 && <div id="menu-mobile" hidden={!open} className="bottom-menu">
        {links.filter(href => !direct.some(item => item === href)).map(href => navigationLink(href))}
        {children}
      </div>}
    </nav>
  </>;
}
