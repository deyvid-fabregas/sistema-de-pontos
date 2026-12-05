import { db } from "../../../lib/db";
import { requireUser } from "../../../lib/auth";
import { clock, dayKey, shortDay } from "../../../lib/time";
import { selectedWeek, weeklyShifts } from "../../../lib/views";
import type { Plan } from "../../../lib/work";
import { DayLabel, Heading, PlanDetails, WeekNav } from "../../ui";

export default async function Schedule({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const user = await requireUser();
  const week = selectedWeek((await searchParams).semana);
  const holidays = await db.holiday.findMany({where:{day:{in:week}}});
  const shifts = await weeklyShifts(user.id, week);
  return <>
    <Heading title="Minha escala" description="Consulte os turnos, as folgas e as alterações da semana." />
    <WeekNav base="/escala" week={week} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {week.map(day => {
        const shift = shifts.find(item => item.day === day);
        return <section key={day} className={`card grid content-start gap-3 ${shift?.edits.length ? "schedule-changed" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2><DayLabel day={day} /> {holidays.find(h => h.day === day)?.name}</h2>{shift?.edits.length ? <span className="chip chip-pending">Escala alterada</span> : null}</div>
          <PlanDetails plan={shift} />
          {shift?.edits.map((edit, index) => <details key={edit.id} open={index === 0}>
            <summary className="text-sm font-semibold">{edit.editor.name} · {shortDay(dayKey(edit.changedAt))} às {clock(edit.changedAt)}</summary>
            <div className="mt-2 grid gap-2 text-sm"><div><p className="small">Antes</p><PlanDetails plan={edit.before as Plan | null} /></div>
              <div><p className="small">Depois</p><PlanDetails plan={edit.after as Plan} /></div></div>
          </details>)}
        </section>;
      })}
    </div>
  </>;
}
