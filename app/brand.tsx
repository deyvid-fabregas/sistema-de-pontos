import { HardHat } from "lucide-react";

export function Brand() {
  return <span className="flex items-center gap-3 text-white">
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-500 text-slate-950"><HardHat size={23} aria-hidden /></span>
    <span className="grid gap-0.5">
      <strong className="font-display text-sm tracking-wide">AÉCIO CONSTRUTORA</strong>
      <span className="text-xs text-slate-300">Gestão de Ponto &amp; Escalas</span>
    </span>
  </span>;
}
