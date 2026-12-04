import type { Role } from "@prisma/client";
import { roleName } from "../../ui";
import { addTeam, assignSupervisor, transferMember } from "./actions";

export function TeamManagement({ people, teams }: {
  people: { id: number; name: string; role: Role; teamId: number | null }[];
  teams: { id: number; name: string; supervisorId: number }[];
}) {
  const supervisors = people.filter(person => person.role === "SUPERVISOR");
  const reviewers = people.filter(person => person.role === "REVIEWER");
  const members = people.filter(person => person.role === "SUPERVISOR" || person.role === "EMPLOYEE");
  const teamNames = new Map(teams.map(team => [team.id, team.name]));
  return <section id="equipes" className="card grid gap-4">
    <h2>Gestão de equipes</h2>
    <form action={addTeam} className="grid items-end gap-3 sm:grid-cols-2">
      <label>Nome da equipe<input name="name" minLength={2} maxLength={191} required /></label>
      <label>Supervisor responsável<select name="supervisor" required defaultValue="">
        <option value="" disabled>Selecione um supervisor</option>
        {supervisors.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <label>Responsável por ajustes<select name="reviewer" required defaultValue="">
        <option value="" disabled>Selecione um responsável</option>
        {reviewers.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <button className="button justify-self-start">Criar equipe</button>
    </form>
    {teams.length > 0 && <div className="grid gap-3 border-t border-line pt-4">
      <h3 className="font-semibold">Alterar liderança</h3>
      {teams.map(team => <form key={team.id} action={assignSupervisor} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="team" value={team.id} />
        <label className="min-w-0 flex-1">{team.name}<select name="supervisor" defaultValue={team.supervisorId} required>
          {supervisors.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select></label>
        <button className="secondary">Salvar supervisor</button>
      </form>)}
    </div>}
    <form action={transferMember} className="grid items-end gap-3 border-t border-line pt-4 sm:grid-cols-2">
      <h3 className="font-semibold sm:col-span-2">Vincular, transferir ou remover integrante</h3>
      <label>Pessoa<select name="member" defaultValue="" required>
        <option value="" disabled>Selecione um funcionário ou supervisor</option>
        {members.map(person => <option key={person.id} value={person.id}>
          {person.name} · {roleName[person.role]} · {person.teamId ? teamNames.get(person.teamId) : "Sem equipe"}
        </option>)}
      </select></label>
      <label>Equipe de destino<select name="team" defaultValue="" required>
        <option value="" disabled>Selecione o destino</option>
        <option value="none">Sem equipe</option>
        {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
      </select></label>
      <p className="small">A equipe de vínculo de um supervisor é independente das equipes que ele lidera.</p>
      <button className="button justify-self-start">Salvar vínculo</button>
    </form>
  </section>;
}
