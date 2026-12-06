import Link from "next/link";
import { ArrowRight, CalendarDays, CircleCheck, Clock3, History, LockKeyhole, LogIn, LogOut, Timer } from "lucide-react";
import { accountRequirement, requireUser } from "../../lib/auth";
import { db } from "../../lib/db";
import { entryRestriction, todayState } from "../../lib/service";
import { dayKey, shortDay, validClock, zone } from "../../lib/time";
import { actionLabel } from "../../lib/work";
import { punch } from "../actions";
import { Events, Notice, PlanDetails, roleName } from "../ui";
import { LocationFields } from "../location-fields";
import { LiveClock } from "./live-clock";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: zone });

export default async function Today({ searchParams }: { searchParams: Promise<{ aviso?: string; liberacao?: string }> }) {
  const user = await requireUser(true);
  const now = new Date();
  const requirement = accountRequirement(user);
  if (requirement) return <>
    <h1>Hoje</h1>
    <section className="card grid gap-4">
      <h2>Registrar ponto</h2>
      <p>{requirement} em Minha conta para liberar o registro de ponto.</p>
      <Link href="/conta" className="secondary w-fit">Minha conta</Link>
    </section>
  </>;
  const state = await todayState(db, user.id, now, user.role);
  const { aviso, liberacao } = await searchParams;
  const restriction = state.next === "IN" ? entryRestriction(user.role, state.day, state.plan, now) : null;
  const release = restriction?.code === "early" ? restriction.release
    : aviso === "early" && typeof liberacao === "string" && validClock(liberacao) ? liberacao : null;
  const today = dayKey(now);
  const ActionIcon = state.next === "IN" ? LogIn : state.next === "OUT" ? LogOut : Timer;
  const actionStyle = state.next === "IN" ? "button" : state.next === "OUT" ? "button button-danger" : "button button-dark";

  return <>
    <h1>Hoje</h1>
    <Notice code={aviso} />
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <section className="hero grid content-start gap-6 rounded-3xl border border-slate-800 p-5 text-white shadow-sm sm:p-8">
        <div className="grid gap-2">
          <p className="text-sm font-semibold text-amber-300">{roleName[user.role]}</p>
          <h2 className="break-words text-2xl sm:text-3xl">Olá, {user.name.split(" ")[0]}</h2>
          <p className="text-sm text-slate-300 first-letter:uppercase">{dateFormat.format(now)}</p>
        </div>
        <div className="grid gap-2">
          <p className="flex items-center gap-2 text-sm text-slate-300"><Clock3 size={17} aria-hidden />Horário de São Paulo</p>
          <LiveClock key={now.getTime()} serverTime={now.getTime()} />
        </div>
        <div className="grid gap-2 border-t border-slate-700 pt-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200"><CalendarDays size={17} aria-hidden />Turno previsto{state.day !== today && " · " + shortDay(state.day)}</h3>
          <div className="[&_.small]:text-slate-300"><PlanDetails plan={state.plan} /></div>
          {state.plan?.entryFrom && state.plan.entryUntil && (user.role === "EMPLOYEE" || user.role === "SUPERVISOR") &&
            <p>Entrada autorizada em {shortDay(state.day)}, das {state.plan.entryFrom} às {state.plan.entryUntil}.</p>}
        </div>
        {release && <div role="status" className="warning">
          <LockKeyhole size={18} aria-hidden />
          <span>Entrada disponível a partir das <strong className="tabular-nums">{release}</strong>.</span>
        </div>}
        {restriction?.code === "window-ended" ? <p>O horário autorizado para a entrada terminou.</p> : restriction?.code === "late" ? <p>O turno terminou. Solicite um ajuste no histórico.</p> : restriction?.code === "no-shift" ? <p className="flex gap-2 text-sm text-slate-200"><LockKeyhole size={18} className="shrink-0" aria-hidden />A entrada exige um turno previsto para hoje.</p>
          : state.next && !state.alreadyRecorded ? <form action={punch}>
          <input type="hidden" name="day" value={state.day} /><input type="hidden" name="slot" value={state.next} />
          <LocationFields />
          <button className={actionStyle + " punch-button"}><ActionIcon size={22} aria-hidden />{actionLabel(state.next)}</button>
        </form> : <p className="flex gap-2 text-sm text-slate-200">
          {state.alreadyRecorded ? <History size={18} className="shrink-0" aria-hidden /> : <CircleCheck size={18} className="shrink-0 text-emerald-300" aria-hidden />}
          {state.alreadyRecorded ? "Uma correção alterou esta sequência. Consulte o histórico para solicitar outro ajuste." : "Jornada encerrada."}
        </p>}
      </section>
      <section className="card grid content-start gap-4">
        <h2 className="flex items-center gap-2.5"><History size={21} className="text-amber-700" aria-hidden />Batidas do turno</h2>
        <Events events={state.events} day={state.day} />
        {state.originals.map(p => <a className="secondary w-fit" key={p.id} href={"/comprovante/" + p.id}>Comprovante NSR {p.nsr}</a>)}
        <Link href="/historico" className="secondary w-fit">Ver histórico<ArrowRight size={16} aria-hidden /></Link>
      </section>
    </div>
  </>;
}
