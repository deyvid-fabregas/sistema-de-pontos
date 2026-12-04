import Link from "next/link";
import { requireUser } from "../../lib/auth";
import { db } from "../../lib/db";
import { entryRestriction, todayState } from "../../lib/service";
import { clock, dayKey, shortDay, validClock, weekday } from "../../lib/time";
import { actionLabel } from "../../lib/work";
import { punch } from "../actions";
import { Events, Heading, Notice, PlanDetails } from "../ui";

export default async function Today({ searchParams }: { searchParams: Promise<{ aviso?: string; liberacao?: string }> }) {
  const user = await requireUser();
  const now = new Date();
  const state = await todayState(db, user.id, now);
  const { aviso, liberacao } = await searchParams;
  const restriction = state.next === "IN" ? entryRestriction(user.role, state.day, state.plan, now) : null;
  const release = restriction?.code === "early" ? restriction.release
    : aviso === "early" && typeof liberacao === "string" && validClock(liberacao) ? liberacao : null;
  const today = dayKey(now);
  return <>
    <Heading title="Hoje" description={`${weekday(today)} ${shortDay(today)} · Controle de jornada`} />
    <Notice code={aviso} />
    {release && <p role="status" className="warning">Registro de entrada liberado apenas a partir das {release}.</p>}
    <div className="grid gap-5 md:grid-cols-[1.18fr_1fr]">
      <section className="grid content-start gap-5 rounded-2xl bg-accent-dark p-6 text-white sm:p-8">
        <div><p className="text-sm text-emerald-100">Horário do servidor · São Paulo</p><p className="mt-1 text-5xl font-semibold tabular-nums">{clock(now)}</p></div>
        <div><h2>Registro de ponto</h2>{state.day !== today && <p className="mt-1 text-sm text-emerald-100">Turno de {shortDay(state.day)}</p>}</div>
        {restriction?.code === "no-shift" ? <p className="text-emerald-100">A entrada exige um turno previsto para hoje.</p>
          : state.next && !state.alreadyRecorded ? <form action={punch}>
          <input type="hidden" name="day" value={state.day} /><input type="hidden" name="slot" value={state.next} />
          <button className="min-h-12 w-full rounded-lg bg-white px-4 py-2 font-bold text-accent-dark hover:bg-mint sm:w-auto">{actionLabel(state.next)}</button>
        </form> : <p className="text-emerald-100">{state.alreadyRecorded ? "Uma correção alterou esta sequência. Consulte o histórico para solicitar outro ajuste." : "Jornada encerrada."}</p>}
      </section>
      <div className="grid gap-5">
        <section className="card grid gap-3"><h2>Turno previsto</h2><PlanDetails plan={state.plan} /></section>
        <section className="card grid gap-3"><h2>Batidas do turno</h2><Events events={state.events} day={state.day} /><Link href="/historico" className="w-fit text-sm font-semibold text-accent underline">Ver histórico</Link></section>
      </div>
    </div>
  </>;
}
