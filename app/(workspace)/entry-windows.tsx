import type { Role } from "@prisma/client";
import { clock } from "../../lib/time";
import { Notice, roleName } from "../ui";
import { updatePunchPermission } from "./entry-window-action";

type Candidate = {
  id: number; name: string; email: string; role: Role;
  shifts: { start: string | null; end: string | null; entryFrom: string | null; entryUntil: string | null }[];
};

export function EntryWindows({ base, day, today, candidates, notice }: {
  base: "/ceo" | "/equipe"; day: string; today: string; candidates: Candidate[]; notice?: string;
}) {
  return <section id="autorizacoes" className="card grid gap-4">
    <h3 className="font-display text-xl font-bold">Autorizações de entrada</h3>
    <form action={base + "#autorizacoes"} className="flex flex-wrap items-end gap-3">
      <label>Dia da autorização<input type="date" name="dia" defaultValue={day} min={today} required /></label>
      <button className="secondary">Carregar pessoas do dia</button>
    </form>
    <Notice code={notice} />
    <form action={updatePunchPermission} className="grid gap-4">
      <input type="hidden" name="batch" value="1" /><input type="hidden" name="day" value={day} />
      <fieldset className="grid gap-1">
        <legend className="font-bold">Marque as pessoas para {day.split("-").reverse().join("/")}</legend>
        <div className="max-h-72 overflow-y-auto">
          {candidates.map(person => {
            const shift = person.shifts[0];
            return <label key={person.id} className="check-row">
              <input type="checkbox" name="member" value={person.id} disabled={!shift?.start} />
              <span>{person.name} · {roleName[person.role]} <span className="small">({person.email})</span>
                <span className="small block">{shift?.start ? `Turno ${shift.start}–${shift.end}` : "Sem turno previsto"}
                  {shift?.entryFrom && ` · Entrada autorizada das ${shift.entryFrom} às ${shift.entryUntil}`}</span>
              </span>
            </label>;
          })}
          {!candidates.length && <p>Nenhuma pessoa disponível para autorização.</p>}
        </div>
      </fieldset>
      {candidates.some(p => p.shifts[0]?.start) ? <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Liberar a partir de<input type="time" name="entryFrom" required defaultValue={day === today ? clock(new Date()) : ""} /></label>
          <label>Permitir até<input type="time" name="entryUntil" required /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="button">Salvar para as pessoas marcadas</button>
          <button className="secondary" name="operation" value="remove" formNoValidate>Restaurar horário normal das marcadas</button>
        </div>
      </> : <p className="small">Escolha outro dia ou cadastre um turno para habilitar a seleção.</p>}
    </form>
  </section>;
}
