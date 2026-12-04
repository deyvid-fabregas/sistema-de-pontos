import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Role } from "@prisma/client";
import { db } from "../lib/db";
import { hashPassword, matchesPassword } from "../lib/password";
import { changeShift, decideAdjustment, managedTeams, recordPunch, requestAdjustment, reviewQueue } from "../lib/service";
import { addDays, dayKey, localInstant } from "../lib/time";
import { timeHistory } from "../lib/views";
import { activeDay, parsePlan, plannedTimes } from "../lib/work";

async function run() {
  const reference = randomUUID();
  const ids: number[] = [];
  const teams: number[] = [];
  const password = "Senha de integração";
  const passwordHash = await hashPassword(password);
  const create = async (role: Role, index: number) => {
    const user = await db.user.create({ data: { role, name: role, email: `${reference}-${index}@test.example`, passwordHash } });
    ids.push(user.id);
    return user;
  };
  try {
    const overnight = parsePlan("22:00", "06:00", "23:40-00:00,02:00-02:30");
    assert.ok(overnight);
    assert.equal(localInstant("2026-12-04", "08:00")?.toISOString(), "2026-12-04T11:00:00.000Z");
    assert.equal(plannedTimes("2026-12-04", overnight)?.worked, 430);
    const yesterdayEvents = new Map([["IN", localInstant("2026-12-04", "22:00")!]]);
    assert.equal(activeDay("2026-12-05", localInstant("2026-12-05", "01:00")!, overnight, yesterdayEvents, new Map()), "2026-12-04");
    assert.equal(await matchesPassword(password, passwordHash), true);
    assert.equal(await matchesPassword("senha incorreta", passwordHash), false);
    const employee = await create("EMPLOYEE", 1);
    const supervisor = await create("SUPERVISOR", 2);
    const reviewer = await create("REVIEWER", 3);
    const outsider = await create("SUPERVISOR", 4);
    const team = await db.team.create({ data: { name: reference, supervisorId: supervisor.id, reviewerId: reviewer.id } });
    teams.push(team.id);
    await db.user.updateMany({ where: { id: { in: [employee.id, supervisor.id] } }, data: { teamId: team.id } });

    const today = dayKey();
    const past = addDays(today, -2);
    assert.equal((await managedTeams(outsider)).length, 0);
    assert.equal(await changeShift(outsider, employee.id, today, "08:00", "17:00", "12:00-13:00"), "denied");
    assert.equal(await changeShift(supervisor, employee.id, today, "08:00", "17:00", "12:00-13:00"), "shift");
    assert.equal(await changeShift(supervisor, employee.id, today, "09:00", "18:00", "12:00-13:00"), "shift");
    const audits = await db.shiftEdit.findMany({ where: { shift: { userId: employee.id, day: today } }, orderBy: { id: "asc" } });
    assert.equal(audits.length, 2);
    assert.equal(audits[1].editorId, supervisor.id);
    assert.deepEqual(audits[1].before, { start: "08:00", end: "17:00", pauses: "12:00-13:00" });

    assert.equal(await recordPunch(employee.id, today, "OUT"), "stale");
    const concurrent = await Promise.all([recordPunch(employee.id, today, "IN"), recordPunch(employee.id, today, "IN")]);
    assert.deepEqual(concurrent.sort(), ["punch", "stale"]);
    for (const slot of ["B1_START", "B1_END", "OUT"]) assert.equal(await recordPunch(employee.id, today, slot), "punch");
    assert.equal(await db.punch.count({ where: { userId: employee.id, day: today } }), 4);

    const original = localInstant(past, "08:15")!;
    await db.punch.create({ data: { userId: employee.id, day: past, slot: "IN", at: original } });
    assert.equal(await requestAdjustment(employee, past, "IN", "set", past, "08:00", "Corrigir a entrada registrada"), "request");
    assert.equal(await requestAdjustment(employee, past, "IN", "set", past, "08:05", "Reenvio para a mesma batida"), "pending");
    const employeeRequest = (await reviewQueue(supervisor)).find(item => item.userId === employee.id)!;
    assert.ok(employeeRequest);
    assert.equal(await decideAdjustment(outsider, employeeRequest.id, "APPROVED"), "denied");
    assert.equal(await decideAdjustment(reviewer, employeeRequest.id, "APPROVED"), "denied");
    assert.equal(await decideAdjustment(supervisor, employeeRequest.id, "APPROVED"), "decision");
    assert.equal(await decideAdjustment(supervisor, employeeRequest.id, "REJECTED"), "stale");
    assert.equal(await requestAdjustment(employee, past, "OUT", "set", past, "17:00", "Registrar a saída esquecida"), "request");
    const departure = (await reviewQueue(supervisor)).find(item => item.userId === employee.id && item.slot === "OUT")!;
    assert.equal(await decideAdjustment(supervisor, departure.id, "APPROVED"), "decision");
    const result = (await timeHistory([employee.id], past, past))(employee.id, past);
    assert.equal(result.originals[0].at.getTime(), original.getTime());
    assert.equal(result.events.get("IN")?.getTime(), localInstant(past, "08:00")?.getTime());
    assert.equal(result.actual, 540);
    assert.equal(result.pending, 0);

    assert.equal(await requestAdjustment(supervisor, past, "IN", "set", past, "08:00", "Entrada esquecida no plantão"), "request");
    const escalation = (await reviewQueue(reviewer)).find(item => item.userId === supervisor.id)!;
    assert.ok(escalation);
    assert.ok(!(await reviewQueue(supervisor)).some(item => item.id === escalation.id));
    assert.equal(await decideAdjustment(supervisor, escalation.id, "APPROVED"), "denied");
    assert.equal(await decideAdjustment(reviewer, escalation.id, "REJECTED"), "decision");
    assert.equal((await db.adjustment.findUnique({ where: { id: escalation.id } }))?.status, "REJECTED");
    console.log("Integração OK: senha, escopo de equipe, auditoria, concorrência, jornada, correções e encaminhamento.");
  } finally {
    await db.$transaction([
      db.adjustment.deleteMany({ where: { userId: { in: ids } } }),
      db.punch.deleteMany({ where: { userId: { in: ids } } }),
      db.shiftEdit.deleteMany({ where: { editorId: { in: ids } } }),
      db.shift.deleteMany({ where: { userId: { in: ids } } }),
      db.team.deleteMany({ where: { id: { in: teams } } }),
      db.user.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
