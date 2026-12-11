import "./test-database";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Role } from "@prisma/client";
import { administrationDirectory, createAccount, setEntryWindow } from "../lib/administration";
import { createCeo } from "../lib/create-ceo";
import { anonymize } from "../lib/privacy";
import { beginEnrollment, finishEnrollment, openSecret, totpAt } from "../lib/totp";
import { reminders } from "../lib/reminders";
import { editTeam, editAccount } from "../lib/management";
import { previewImport, confirmImport } from "../lib/import-employees";
import { locationCheck, coordinates, saveLocation } from "../lib/location";
import { saveTemplate, applySchedule } from "../lib/bulk";
import { monthlyReport, csv } from "../lib/reports";
import { setPeriod } from "../lib/periods";
import { attachmentAccessScope, decisionScope, saveLeave, decideLeave } from "../lib/leaves";
import { attachmentBytes, withAttachment } from "../lib/attachments";
import { authenticate, changePassword, digest, setActive } from "../lib/access";
import { db } from "../lib/db";
import { hashPassword, matchesPassword } from "../lib/password";
import { cancelAdjustment, changeShift, decideAdjustment, entryRestriction, managedTeams, recordPunch, requestAdjustment, reviewQueue } from "../lib/service";
import { addDays, clock, dayKey, localInstant } from "../lib/time";
import { addExistingEmployee, changeTeamSupervisor, createTeam, moveTeamMember, removeEmployee } from "../lib/teams";
import { attendanceIssue, timeHistory } from "../lib/views";
import { activeDay, parsePlan, plannedTimes, workedMinutes } from "../lib/work";

async function run() {
  const reference = randomUUID();
  const testIp = "2001:db8:" + reference.replaceAll("-", "").slice(0,24).match(/.{4}/g)!.join(":");
  const previousUploadDir = process.env.UPLOAD_DIR;
  const uploadDir = await mkdtemp(path.join(tmpdir(), "ponto-afastamentos-"));
  process.env.UPLOAD_DIR = uploadDir;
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
    assert.equal(activeDay("2026-12-05", localInstant("2026-12-05", "01:00")!, overnight, new Map(), new Map()), "2026-12-04");
    assert.equal(await matchesPassword(password, passwordHash), true);
    assert.equal(await matchesPassword("senha incorreta", passwordHash), false);
    const firstEmail = reference + "-ceo@test.example";
    await assert.rejects(createCeo("Direção", firstEmail, "curta"), /10 e 128/);
    const firstCeoId = await createCeo("Direção", firstEmail.toUpperCase(), password);
    ids.push(firstCeoId);
    const initial = await db.user.findUniqueOrThrow({ where: { email: firstEmail } });
    assert.equal(initial.role, "CEO");
    assert.ok(initial.active && initial.mustChangePassword);
    assert.equal(initial.privacyAcceptedAt, null);
    assert.notEqual(initial.passwordHash, password);
    assert.ok(await matchesPassword(password, initial.passwordHash));
    assert.equal((await db.auditLog.findFirstOrThrow({ where: { action: "Criação de CEO", targetId: String(initial.id) } })).actorId, null);
    await assert.rejects(createCeo("Outra", firstEmail, password, true), /já cadastrado/);
    const nextEmail = reference + "-ceo2@test.example";
    await assert.rejects(createCeo("Outra", nextEmail, password), /Já existe CEO/);
    ids.push(await createCeo("Outra", nextEmail, password, true));
    const employee = await create("EMPLOYEE", 1);
    const supervisor = await create("SUPERVISOR", 2);
    const reviewer = await create("REVIEWER", 3);
    const outsider = await create("SUPERVISOR", 4);
    const otherSupervisor = await create("SUPERVISOR", 6);
    const ceo = await create("CEO", 5);
    const team = await db.team.create({ data: { name: reference, supervisorId: supervisor.id, reviewerId: reviewer.id } });
    teams.push(team.id);
    await db.user.updateMany({ where: { id: { in: [employee.id, supervisor.id] } }, data: { teamId: team.id } });

    const locked = await create("EMPLOYEE", 95);
    for (let i = 0; i < 10; i++) assert.equal(await authenticate(locked.email, "inválida"), null);
    assert.equal(await authenticate(locked.email, password), null);
    assert.ok(await authenticate(employee.email, password));
    assert.equal(await db.loginAttempt.count({ where: { email: locked.email, ip: null } }), 11);
    assert.equal(await db.loginEvent.count({ where: { email: locked.email, ip: null } }), 11);
    const previousTrust = process.env.TRUST_PROXY_IP;
    try {
      process.env.TRUST_PROXY_IP = "false";
      assert.equal(await saveLocation(ceo,team.id,"","","","REGISTRAR",testIp),"trusted-ip-required");
    } finally {
      if (previousTrust === undefined) delete process.env.TRUST_PROXY_IP;
      else process.env.TRUST_PROXY_IP = previousTrust;
    }
    const punchUser = await create("CEO", 96);
    await db.user.update({ where: { id: punchUser.id }, data: { teamId: team.id } });
    await db.team.update({ where: { id: team.id }, data: { allowedIps: testIp, locationMode: "BLOQUEAR" } });
    assert.equal(await recordPunch(punchUser.id,dayKey(),"IN"), "location-blocked");
    await db.team.update({ where: { id: team.id }, data: { locationMode: "REGISTRAR" } });
    assert.equal(await recordPunch(punchUser.id,dayKey(),"IN"), "punch");
    assert.equal((await db.punch.findFirstOrThrow({ where: { userId: punchUser.id } })).locationStatus, "IP indisponível");
    await db.team.update({ where: { id: team.id }, data: { allowedIps: null } });
    const today = dayKey();
    const gps = { latitude: -23.55, longitude: -46.63, accuracy: 8 };
    const past = addDays(today, -2);
    assert.deepEqual(entryRestriction("EMPLOYEE", today, overnight, localInstant(addDays(today, 1), "06:01")!), { code: "late" });
    assert.equal(await changeShift(supervisor, employee.id, past, "08:00", "17:00", ""), "retroactive");
    assert.equal(await requestAdjustment(employee, addDays(today,-31), "IN", "set", addDays(today,-31), "08:00", "Registro antigo"), "too-old");
    const leaveDay = addDays(today,-3);
    assert.equal(await saveLeave(employee, employee.id, "ABONO", leaveDay, leaveDay, "Pedido próprio"), "denied");
    assert.equal(await saveLeave(employee, employee.id, "FERIAS", leaveDay, leaveDay, "Descanso anual"), "leave-saved");
    const leave = await db.leave.findFirstOrThrow({ where: { userId: employee.id } });
    assert.equal(await decideLeave(outsider, leave.id, "APPROVED"), "denied");
    assert.equal(await decideLeave(supervisor, leave.id, "APPROVED"), "decision");

    const pdf = Buffer.from("%PDF-1.7\natestado");
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const webp = Buffer.alloc(12);
    webp.write("RIFF", 0);
    webp.write("WEBP", 8);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const attestationDay = addDays(today, -4);
    const ceoApprovalDay = addDays(today, -5);
    const ceoRejectionDay = addDays(today, -6);
    const directDay = addDays(today, -7);
    const pngApprovalDay = addDays(today, -10);
    const reviewerRequestDay = addDays(today, -8);
    const reviewerOwnDay = addDays(today, -9);
    for (const day of [attestationDay, ceoApprovalDay, ceoRejectionDay, directDay, pngApprovalDay]) {
      assert.equal(await changeShift(ceo, employee.id, day, "08:00", "17:00", "12:00-13:00", true), "shift");
    }
    const otherTeam = await db.team.create({ data: { name: reference + "-other", supervisorId: otherSupervisor.id, reviewerId: reviewer.id } });
    teams.push(otherTeam.id);

    const countAttestations = () => db.leave.count({ where: { userId: employee.id, type: "ATESTADO" } });
    const emptyCount = await countAttestations();
    assert.equal(await withAttachment(null, key => saveLeave(employee, employee.id, "ATESTADO", attestationDay, attestationDay, "Atestado sem arquivo", key), "attestation"), "attestation-attachment-required");
    assert.equal(await countAttestations(), emptyCount);
    assert.equal(await saveLeave(supervisor, employee.id, "ATESTADO", attestationDay, attestationDay, "Direto sem arquivo"), "attestation-attachment-required");
    assert.equal(await countAttestations(), emptyCount);
    assert.equal(await saveLeave(ceo, ceo.id, "ATESTADO", today, today, "Atestado próprio", "sem-anexo"), "denied");
    assert.equal(await countAttestations(), emptyCount);

    const createAttestation = async (actor: { id: number; role: Role }, userId: number, day: string, bytes: Buffer, name: string) =>
      withAttachment(new File([Uint8Array.from(bytes)], name), key => saveLeave(actor, userId, "ATESTADO", day, day, "Documento médico", key), "attestation");
    for (const [fileName, bytes] of [
      ["arquivo.png", Buffer.from("isto não é PNG")],
      ["arquivo.jpg", Buffer.from("isto não é JPEG")],
      ["arquivo.gif", Buffer.from("GIF89a texto")],
      ["arquivo.txt", Buffer.from("texto sem imagem")],
      ["arquivo.docx", Buffer.from("documento sem imagem")],
    ] as const) {
      assert.equal(await createAttestation(employee, employee.id, attestationDay, bytes, fileName), "invalid-attestation-file");
    }
    assert.equal(await createAttestation(employee, employee.id, attestationDay, Buffer.from("isto é texto"), "arquivo.jpg"), "invalid-attestation-file");
    assert.equal(await countAttestations(), emptyCount);

    assert.equal(await createAttestation(employee, employee.id, attestationDay, pdf, "comprovante.bin"), "leave-saved");
    assert.equal(await createAttestation(employee, employee.id, ceoApprovalDay, jpg, "foto.webp"), "leave-saved");
    assert.equal(await createAttestation(employee, employee.id, ceoRejectionDay, webp, "imagem.png"), "leave-saved");
    assert.equal(await createAttestation(employee, employee.id, pngApprovalDay, png, "atestado.png"), "leave-saved");
    const pendingAttestation = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: attestationDay } });
    const pendingJpg = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: ceoApprovalDay } });
    const pendingWebp = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: ceoRejectionDay } });
    const pendingPng = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: pngApprovalDay } });
    for (const item of [pendingAttestation, pendingJpg, pendingWebp, pendingPng]) {
      assert.equal(item.status, "PENDING");
      assert.ok(item.attachmentKey);
      assert.deepEqual(await attachmentBytes(item.attachmentKey!), item.id === pendingAttestation.id ? pdf : item.id === pendingJpg.id ? jpg : item.id === pendingPng.id ? png : webp);
      assert.ok(item.attachmentKey!.endsWith(item.id === pendingAttestation.id ? ".pdf" : item.id === pendingJpg.id ? ".jpg" : item.id === pendingPng.id ? ".png" : ".webp"));
      assert.equal((await db.leave.count({ where: attachmentAccessScope(employee, item.attachmentKey!) })), 1);
      assert.equal((await db.leave.count({ where: attachmentAccessScope(supervisor, item.attachmentKey!) })), 1);
      assert.equal((await db.leave.count({ where: attachmentAccessScope(ceo, item.attachmentKey!) })), 1);
      assert.equal((await db.leave.count({ where: attachmentAccessScope(outsider, item.attachmentKey!) })), 0);
      assert.equal((await db.leave.count({ where: attachmentAccessScope(otherSupervisor, item.attachmentKey!) })), 0);
    }
    const employeeNotices = await db.notification.findMany({ where: { eventKey: "afastamento-" + pendingAttestation.id } });
    assert.ok(employeeNotices.some(item => item.userId === supervisor.id));
    assert.ok(employeeNotices.some(item => item.userId === ceo.id));
    assert.ok((await db.leave.findMany({
      where: { OR: [{ userId: ceo.id }, { user: decisionScope(ceo) }], status: "PENDING" },
    })).some(item => item.id === pendingAttestation.id));
    assert.ok((await db.leave.findMany({
      where: { OR: [{ userId: supervisor.id }, { user: decisionScope(supervisor) }], status: "PENDING" },
    })).some(item => item.id === pendingAttestation.id));
    const pendingView = (await timeHistory([employee.id], attestationDay, attestationDay, new Map([[employee.id, employee.role]])))(employee.id, attestationDay);
    assert.equal(pendingView.pendingAttestation, true);
    assert.equal(pendingView.leave, undefined);
    assert.equal(pendingView.balance, -480);
    assert.equal(attendanceIssue("EMPLOYEE", attestationDay, today, pendingView), "Sem batidas");

    assert.equal(await decideLeave(otherSupervisor, pendingAttestation.id, "APPROVED"), "denied");
    assert.equal(await decideLeave(supervisor, pendingAttestation.id, "APPROVED"), "decision");
    const approvedView = (await timeHistory([employee.id], attestationDay, attestationDay, new Map([[employee.id, employee.role]])))(employee.id, attestationDay);
    assert.equal(approvedView.leave?.type, "ATESTADO");
    assert.equal(approvedView.actual, approvedView.expected);
    assert.equal(approvedView.balance, 0);
    assert.equal(attendanceIssue("EMPLOYEE", attestationDay, today, approvedView), "");
    assert.equal(await decideLeave(ceo, pendingJpg.id, "APPROVED"), "decision");
    assert.equal(await decideLeave(ceo, pendingPng.id, "APPROVED"), "decision");
    assert.equal(await decideLeave(ceo, pendingWebp.id, "REJECTED"), "decision");
    const rejectedView = (await timeHistory([employee.id], ceoRejectionDay, ceoRejectionDay, new Map([[employee.id, employee.role]])))(employee.id, ceoRejectionDay);
    assert.equal(rejectedView.leave, undefined);
    assert.equal(rejectedView.balance, -480);
    assert.equal(attendanceIssue("EMPLOYEE", ceoRejectionDay, today, rejectedView), "Sem batidas");

    assert.equal(await createAttestation(supervisor, employee.id, directDay, pdf, "direto.pdf"), "leave-saved");
    const directAttestation = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: directDay } });
    assert.equal(directAttestation.status, "APPROVED");
    assert.ok(directAttestation.attachmentKey?.endsWith(".pdf"));
    const ceoDirectDay = addDays(today, -11);
    assert.equal(await createAttestation(ceo, employee.id, ceoDirectDay, webp, "direto-ceo.webp"), "leave-saved");
    const ceoDirectAttestation = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: ceoDirectDay } });
    assert.equal(ceoDirectAttestation.status, "APPROVED");
    assert.ok(ceoDirectAttestation.attachmentKey?.endsWith(".webp"));
    assert.equal(await createAttestation(supervisor, supervisor.id, reviewerRequestDay, pdf, "supervisor.pdf"), "leave-saved");
    const supervisorAttestation = await db.leave.findFirstOrThrow({ where: { userId: supervisor.id, type: "ATESTADO", start: reviewerRequestDay } });
    assert.equal(supervisorAttestation.status, "PENDING");
    assert.equal((await db.leave.count({ where: attachmentAccessScope(reviewer, supervisorAttestation.attachmentKey!) })), 1);
    assert.equal((await db.leave.count({ where: attachmentAccessScope(ceo, supervisorAttestation.attachmentKey!) })), 1);
    assert.equal((await db.leave.count({ where: attachmentAccessScope(employee, supervisorAttestation.attachmentKey!) })), 0);
    assert.equal(await decideLeave(reviewer, supervisorAttestation.id, "APPROVED"), "decision");
    assert.equal(await createAttestation(reviewer, reviewer.id, reviewerOwnDay, webp, "revisor.webp"), "leave-saved");
    const reviewerAttestation = await db.leave.findFirstOrThrow({ where: { userId: reviewer.id, type: "ATESTADO", start: reviewerOwnDay } });
    assert.equal(reviewerAttestation.status, "PENDING");
    assert.equal(await decideLeave(ceo, reviewerAttestation.id, "APPROVED"), "decision");

    const rollbackBefore = await readdir(uploadDir);
    await assert.rejects(withAttachment(new File([Uint8Array.from(pdf)], "falha.pdf"), async () => { throw new Error("Falha de gravação simulada"); }, "attestation"), /Falha de gravação simulada/);
    assert.deepEqual(await readdir(uploadDir), rollbackBefore);

    assert.equal(await requestAdjustment(employee, leaveDay, "IN", "set", leaveDay, "08:00", "Pedido cancelável"), "request");
    const cancel = await db.adjustment.findFirstOrThrow({ where: { userId: employee.id, day: leaveDay } });
    assert.equal(await cancelAdjustment(outsider, cancel.id), "denied");
    assert.equal(await cancelAdjustment(employee, cancel.id), "cancelled");
    assert.equal(await cancelAdjustment(employee, cancel.id), "stale");
    const checkedDay = addDays(today, 10);
    assert.equal(await changeShift(supervisor, employee.id, checkedDay, "07:00", "19:00", ""), "warnings-intervalo-duracao");
    assert.equal(await changeShift(supervisor, employee.id, checkedDay, "07:00", "19:00", "", true), "shift");
    assert.equal((await db.shiftEdit.findFirstOrThrow({ where: { shift: { userId: employee.id, day: checkedDay } } })).warningsConfirmed, true);
    const absence = { events: new Map<string, Date>(), expected: 480, actual: null };
    assert.equal(attendanceIssue("CEO", past, today, absence), "");
    assert.equal(attendanceIssue("EMPLOYEE", past, today, absence), "Sem batidas");
    const shortWorkday = new Map([
      ["IN", localInstant(today, "08:00")!],
      ["OUT", localInstant(today, "08:03")!],
    ]);
    const shortView = { events: shortWorkday, expected: 480, actual: workedMinutes(shortWorkday) };
    assert.equal(shortView.actual, 3);
    assert.equal(attendanceIssue("EMPLOYEE", today, today, shortView), "Jornada abaixo do previsto · faltam 7h 57min");
    assert.equal(attendanceIssue("EMPLOYEE", today, today, { ...shortView, expected: 3 }), "");
    assert.equal(attendanceIssue("CEO", today, today, { ...shortView, expected: 0 }), "");
    const plan = parsePlan("08:00", "17:00", "");
    for (const role of ["EMPLOYEE", "SUPERVISOR", "REVIEWER"] as const) {
      assert.deepEqual(entryRestriction(role, today, plan, localInstant(today, "07:49")!), { code: "early", release: "07:50" });
      assert.equal(entryRestriction(role, today, plan, localInstant(today, "07:50")!), null);
      assert.deepEqual(entryRestriction(role, today, parsePlan("", "", ""), new Date()), { code: "no-shift" });
    }
    assert.equal(entryRestriction("CEO", today, plan, localInstant(today, "07:00")!), null);
    const batchMembers: number[] = [];
    for (const role of ["EMPLOYEE", "SUPERVISOR"] as const) {
      const target = await create(role, role === "EMPLOYEE" ? 198 : 199);
      batchMembers.push(target.id);
      const window = { entryFrom: "00:00", entryUntil: "23:59" };
      assert.equal(await setEntryWindow(supervisor, target.id, today, window), "denied");
      assert.equal(await setEntryWindow(ceo, target.id, today, window), "no-shift");
      assert.deepEqual(await recordPunch(target.id, today, "IN"), { code: "no-shift" });
      const beforeShift = clock(new Date()) < "12:00";
      const [start, end] = beforeShift ? ["22:00", "23:00"] : ["01:00", "02:00"];
      assert.equal(await changeShift(ceo, target.id, today, start, end, "", true), "shift");
      assert.equal(await setEntryWindow(ceo, target.id, today, window), "permission-saved");
      assert.equal(await setEntryWindow(ceo, target.id, today, null), "permission-saved");
      assert.deepEqual(await recordPunch(target.id, today, "IN"), beforeShift ? { code: "early", release: "21:50" } : { code: "late" });
      assert.equal(await setEntryWindow(ceo, target.id, today, window), "permission-saved");
      const limited = { ...plan!, entryFrom: "10:00", entryUntil: "13:00" };
      assert.deepEqual(entryRestriction(role, today, limited, localInstant(today, "09:59")!), { code: "early", release: "10:00" });
      assert.equal(entryRestriction(role, today, limited, localInstant(today, "10:00")!), null);
      assert.equal(entryRestriction(role, today, limited, new Date(+localInstant(today, "13:00")! + 59999)), null);
      assert.deepEqual(entryRestriction(role, today, limited, localInstant(today, "13:01")!), { code: "window-ended" });
      assert.deepEqual(entryRestriction(role, today, limited, localInstant(addDays(today, 1), "10:00")!), { code: "window-ended" });
      if (role === "EMPLOYEE") assert.equal(await recordPunch(target.id, today, "IN"), "location-required");
      assert.equal(await recordPunch(target.id, today, "IN", role === "EMPLOYEE" ? gps : null), "punch");
      assert.equal(await recordPunch(target.id, today, "IN"), "stale");
    }
    assert.equal(await setEntryWindow(ceo, reviewer.id, today, null), "denied");
    const batchShifts = { userId: { in: batchMembers }, day: today };
    assert.equal(await setEntryWindow(ceo, [...batchMembers, employee.id], today, null), "no-shift");
    assert.equal(await db.shift.count({ where: { ...batchShifts, entryUntil: "23:59" } }), 2);
    assert.equal(await setEntryWindow(ceo, batchMembers, today, null), "permission-saved");
    assert.equal(await db.shift.count({ where: { ...batchShifts, entryUntil: null } }), 2);
    assert.equal(await setEntryWindow(ceo, batchMembers, today, { entryFrom: "08:00", entryUntil: "23:59" }), "permission-saved");
    assert.equal(await db.shift.count({ where: { ...batchShifts, entryFrom: "08:00", entryUntil: "23:59" } }), 2);
    const supervisedDay = addDays(today, 1);
    const colleague = await create("EMPLOYEE", 201);
    await db.user.update({ where: { id: colleague.id }, data: { teamId: team.id } });
    const staff = [employee.id, colleague.id];
    const authorization = { entryFrom: "10:00", entryUntil: "13:00" };
    for (const userId of staff) {
      assert.equal(await changeShift(supervisor, userId, supervisedDay, "08:00", "12:00", "", true), "shift");
    }
    assert.equal(await setEntryWindow(supervisor, staff, supervisedDay, authorization), "permission-saved");
    assert.equal(await setEntryWindow(outsider, staff, supervisedDay, null), "denied");
    assert.equal(await setEntryWindow(supervisor, [...staff, supervisor.id], supervisedDay, null), "denied");
    await db.user.update({ where: { id: colleague.id }, data: { teamId: null } });
    assert.equal(await setEntryWindow(supervisor, staff, supervisedDay, null), "denied");
    const staffShifts = { userId: { in: staff }, day: supervisedDay };
    assert.equal(await db.shift.count({ where: { ...staffShifts, ...authorization } }), 2);
    await db.user.update({ where: { id: colleague.id }, data: { teamId: team.id } });
    assert.equal(await setEntryWindow(supervisor, staff, supervisedDay, null), "permission-saved");
    assert.equal(await db.shift.count({ where: { ...staffShifts, entryUntil: null } }), 2);
    assert.deepEqual(await recordPunch(employee.id, today, "IN"), { code: "no-shift" });
    assert.deepEqual(await recordPunch(reviewer.id, today, "IN"), { code: "no-shift" });
    if (clock(new Date()) < "23:48") {
      assert.equal(await changeShift(ceo, outsider.id, today, "23:59", "06:00", "", true), "shift");
      assert.deepEqual(await recordPunch(outsider.id, today, "IN"), { code: "early", release: "23:49" });
      assert.equal(await db.punch.count({ where: { userId: outsider.id, day: today } }), 0);
    }
    assert.equal(await recordPunch(ceo.id, today, "IN"), "punch");
    assert.equal(await recordPunch(ceo.id, today, "OUT"), "punch");
    assert.equal(await administrationDirectory(outsider), null);
    assert.ok((await administrationDirectory(ceo))?.people.some(person => person.id === reviewer.id));
    const newEmail = `${reference}-account@test.example`;
    assert.equal(await createAccount(supervisor, "Conta de Teste", newEmail, password, "CEO", null), "denied");
    assert.equal(await createAccount(ceo, "Conta de Teste", newEmail, password, "EMPLOYEE", team.id), "account");
    const created = await db.user.findUniqueOrThrow({ where: { email: newEmail } });
    ids.push(created.id);
    assert.equal(created.mustChangePassword, true);
    const first = await authenticate(newEmail, password, testIp);
    const second = await authenticate(newEmail, password, testIp);
    assert.ok(first && second);
    assert.equal(await changePassword(created.id, digest(first.token), "incorreta", password + "2"), false);
    assert.equal(await changePassword(created.id, digest(first.token), password, password + "2"), true);
    assert.equal(await db.session.count({ where: { userId: created.id } }), 1);
    assert.equal(await setActive(supervisor.id, created.id, false), "denied");
    assert.equal(await setActive(ceo.id, supervisor.id, false), "team-leader");
    assert.equal(await setActive(ceo.id, created.id, false), "account-updated");
    assert.equal(await authenticate(newEmail, password + "2", testIp), null);
    assert.equal(await db.session.count({ where: { userId: created.id } }), 0);
    assert.equal(await setActive(ceo.id, created.id, true), "account-updated");
    await Promise.all(Array.from({ length: 5 }, () => authenticate(newEmail, "incorreta", testIp)));
    assert.equal(await authenticate(newEmail, password + "2", testIp), null);
    assert.equal(await authenticate(employee.email, password, testIp), null);
    assert.equal(await changeShift(supervisor, supervisor.id, today, "08:00", "17:00", ""), "denied");
    assert.equal(await requestAdjustment(reviewer, past, "IN", "set", past, "08:00", "Ajuste sem equipe"), "request");
    const review = (await reviewQueue(ceo)).find(row => row.userId === reviewer.id)!;
    assert.equal(await decideAdjustment(reviewer, review.id, "APPROVED"), "denied");
    assert.equal(await decideAdjustment(ceo, review.id, "APPROVED"), "decision");
    assert.equal(created.teamId, team.id);
    assert.equal(await matchesPassword(password, created.passwordHash), true);
    assert.equal(await createAccount(ceo, "Conta de Teste", newEmail, password, "EMPLOYEE", team.id), "email-used");
    assert.equal(await changeShift(ceo, reviewer.id, today, "00:00", "23:59", "", true), "shift");
    assert.equal((await db.shiftEdit.findFirst({ where: { shift: { userId: reviewer.id, day: today } } }))?.editorId, ceo.id);
    assert.equal(await recordPunch(reviewer.id, today, "IN"), "punch");
    assert.equal((await managedTeams(outsider)).length, 0);
    assert.equal(await changeShift(outsider, employee.id, today, "08:00", "17:00", "12:00-13:00"), "denied");
    assert.equal(await changeShift(supervisor, employee.id, today, "08:00", "17:00", "12:00-13:00"), "shift");
    assert.equal(await changeShift(supervisor, employee.id, today, "09:00", "18:00", "12:00-13:00"), "shift");
    const audits = await db.shiftEdit.findMany({ where: { shift: { userId: employee.id, day: today } }, orderBy: { id: "asc" } });
    assert.equal(audits.length, 2);
    assert.equal(audits[1].editorId, supervisor.id);
    assert.deepEqual(audits[1].before, { start: "08:00", end: "17:00", pauses: "12:00-13:00" });
    assert.equal(await changeShift(ceo, employee.id, today, "00:00", "23:59", "12:00-13:00", true), "shift");

    assert.equal(await setPeriod(supervisor, "2098-06", true), "denied");
    // Mês reservado pelo teste. Recusa executar sobre um fechamento já existente.
    assert.equal(await db.periodClose.count({ where: { month: "2098-06" } }), 0);
    const closedAttestationDay = "2098-06-05";
    assert.equal(await createAttestation(employee, employee.id, closedAttestationDay, pdf, "periodo.pdf"), "leave-saved");
    const periodAttestation = await db.leave.findFirstOrThrow({ where: { userId: employee.id, type: "ATESTADO", start: closedAttestationDay } });
    try {
      assert.equal(await setPeriod(ceo, "2098-06", true), "period-updated");
      assert.equal(await changeShift(ceo, employee.id, "2098-06-05", "08:00", "12:00", ""), "closed");
      assert.equal(await saveLeave(ceo, employee.id, "ABONO", "2098-05-31", "2098-06-01", "Teste entre meses"), "closed");
      assert.equal(await createAttestation(ceo, employee.id, "2098-06-06", pdf, "atestado-fechado.pdf"), "closed");
      assert.equal(await decideLeave(ceo, periodAttestation.id, "APPROVED"), "closed");
      assert.equal(await setPeriod(ceo, "2098-06", false), "period-updated");
      assert.equal(await decideLeave(ceo, periodAttestation.id, "APPROVED"), "decision");
      assert.equal(await changeShift(ceo, employee.id, "2098-06-05", "08:00", "12:00", ""), "shift");
    } finally {
      await db.periodEvent.deleteMany({ where: { month: "2098-06", actorId: ceo.id } });
      await db.periodClose.deleteMany({ where: { month: "2098-06", closedById: ceo.id } });
    }
    assert.equal(await recordPunch(employee.id, today, "OUT"), "stale");
    const concurrent = await Promise.all([recordPunch(employee.id, today, "IN", gps), recordPunch(employee.id, today, "IN", gps)]);
    assert.deepEqual(concurrent.sort(), ["punch", "stale"]);
    for (const slot of ["B1_START", "B1_END", "OUT"]) {
      assert.equal(await recordPunch(employee.id, today, slot), "location-required");
      assert.equal(await recordPunch(employee.id, today, slot, gps), "punch");
      const saved = await db.punch.findUniqueOrThrow({where:{userId_day_slot:{userId:employee.id,day:today,slot}},select:{latitude:true,longitude:true,accuracy:true}});
      assert.deepEqual(saved, gps);
    }
    assert.equal(await db.punch.count({ where: { userId: employee.id, day: today } }), 4);

    const marks = await db.punch.findMany({ where: { userId: employee.id, day: today }, orderBy: { id: "asc" } });
    assert.equal(new Set(marks.map(p => p.nsr)).size, 4);
    assert.ok(marks.every(p => p.nsr !== null));
    assert.equal(await monthlyReport(outsider, today.slice(0,7), employee.id, null), null);
    assert.ok((await monthlyReport(supervisor, today.slice(0,7), employee.id, null))?.length);
    assert.ok(csv([["=abc", "maçã"]]).startsWith("\uFEFF\"'=abc\";"));
    const prior = await db.punchCounter.findUniqueOrThrow({ where: { id: 1 } });
    await assert.rejects(db.$transaction(async tx => {
      await tx.punchCounter.update({ where: { id: 1 }, data: { value: { increment: 1 } } });
      throw new Error("Rollback do teste");
    }));
    assert.equal((await db.punchCounter.findUniqueOrThrow({ where: { id: 1 } })).value, prior.value);
    const original = localInstant(past, "08:15")!;
    await db.punch.create({ data: { userId: employee.id, day: past, slot: "IN", at: original } });
    assert.equal(await requestAdjustment(employee, past, "IN", "set", past, "08:00", "Corrigir a entrada registrada"), "request");
    assert.equal(await requestAdjustment(employee, past, "IN", "set", past, "08:05", "Reenvio para a mesma batida"), "pending");
    const employeeRequest = (await reviewQueue(supervisor)).find(item => item.userId === employee.id)!;
    assert.ok(employeeRequest);
    assert.equal(await decideAdjustment(outsider, employeeRequest.id, "APPROVED"), "denied");
    assert.equal(await decideAdjustment(reviewer, employeeRequest.id, "APPROVED"), "denied");
    assert.ok((await reviewQueue(ceo)).some(row => row.id === employeeRequest.id));
    assert.equal(await decideAdjustment(supervisor, employeeRequest.id, "APPROVED"), "decision");
    assert.equal(await decideAdjustment(supervisor, employeeRequest.id, "REJECTED"), "stale");
    assert.equal(await requestAdjustment(employee, past, "OUT", "set", past, "17:00", "Registrar a saída esquecida"), "request");
    const departure = (await reviewQueue(supervisor)).find(item => item.userId === employee.id && item.slot === "OUT")!;
    assert.equal(await decideAdjustment(supervisor, departure.id, "APPROVED"), "decision");
    const employeeRoles = new Map([[employee.id, employee.role]]);
    const result = (await timeHistory([employee.id], past, past, employeeRoles))(employee.id, past);
    assert.equal(result.originals[0].at.getTime(), original.getTime());
    assert.equal(result.events.get("IN")?.getTime(), localInstant(past, "08:00")?.getTime());
    assert.equal(result.actual, 540);
    assert.equal(result.pending, 0);

    assert.equal(await requestAdjustment(supervisor, past, "IN", "set", past, "08:00", "Entrada esquecida no plantão"), "request");
    const escalation = (await reviewQueue(reviewer)).find(item => item.userId === supervisor.id)!;
    assert.ok(escalation);
    assert.ok(!(await reviewQueue(supervisor)).some(item => item.id === escalation.id));
    assert.equal(await decideAdjustment(supervisor, escalation.id, "APPROVED"), "denied");
    assert.equal(await decideAdjustment(reviewer, escalation.id, "REJECTED"), "decision-reason");
    assert.equal(await decideAdjustment(reviewer, escalation.id, "REJECTED", "Horário incorreto"), "decision");
    assert.equal((await db.adjustment.findUnique({ where: { id: escalation.id } }))?.status, "REJECTED");
    const secondTeamName = `${reference}-second`;
    assert.equal(await createTeam(supervisor, secondTeamName, outsider.id, reviewer.id), "denied");
    assert.equal(await createTeam(ceo, secondTeamName, employee.id, reviewer.id), "invalid");
    assert.equal(await createTeam(ceo, secondTeamName, outsider.id, reviewer.id), "team-created");
    const secondTeam = await db.team.findUniqueOrThrow({ where: { name: secondTeamName } });
    teams.push(secondTeam.id);
    assert.equal(await createTeam(ceo, secondTeamName, outsider.id, reviewer.id), "team-name-used");
    const employeeEmail = `${reference}-new-employee@test.example`;
    assert.equal(await createAccount(supervisor, "Funcionário de Teste", employeeEmail, password, "EMPLOYEE", secondTeam.id), "denied");
    assert.equal(await createAccount(supervisor, "Funcionário de Teste", employeeEmail, password, "SUPERVISOR", team.id), "denied");
    assert.equal(await createAccount(supervisor, "Funcionário de Teste", employeeEmail, password, "EMPLOYEE", team.id), "account");
    const newEmployee = await db.user.findUniqueOrThrow({ where: { email: employeeEmail } });
    ids.push(newEmployee.id);
    assert.equal(newEmployee.teamId, team.id);
    assert.equal(await addExistingEmployee(outsider, secondTeam.id, employeeEmail), "employee-unavailable");
    assert.equal(await removeEmployee(outsider, team.id, newEmployee.id), "denied");
    assert.equal(await removeEmployee(supervisor, team.id, newEmployee.id), "team-member");
    assert.equal(await addExistingEmployee(supervisor, secondTeam.id, employeeEmail), "denied");
    assert.equal(await addExistingEmployee(outsider, secondTeam.id, employeeEmail), "team-member");
    assert.equal(await addExistingEmployee(outsider, secondTeam.id, reviewer.email), "employee-unavailable");
    assert.equal(await moveTeamMember(supervisor, employee.id, secondTeam.id), "denied");
    assert.equal(await moveTeamMember(ceo, employee.id, secondTeam.id), "team-member");
    assert.equal(await moveTeamMember(ceo, supervisor.id, secondTeam.id), "team-member");
    assert.equal(await changeShift(supervisor, employee.id, today, "00:00", "19:00", "", true), "denied");
    const oldHistory = await timeHistory([employee.id], past, past, employeeRoles, { team: { supervisorId: supervisor.id } });
    assert.equal(oldHistory(employee.id, past).originals.length, 0);
    const newHistory = await timeHistory([employee.id], past, past, employeeRoles, { team: { supervisorId: outsider.id } });
    assert.equal(newHistory(employee.id, past).originals[0].at.getTime(), original.getTime());
    assert.equal(await changeTeamSupervisor(outsider, secondTeam.id, supervisor.id), "denied");
    assert.equal(await changeTeamSupervisor(ceo, secondTeam.id, reviewer.id), "invalid");
    assert.equal(await changeTeamSupervisor(ceo, secondTeam.id, supervisor.id), "team-supervisor");
    assert.equal(await changeShift(outsider, employee.id, today, "00:00", "19:00", "", true), "denied");
    assert.equal(await changeShift(supervisor, employee.id, today, "00:00", "19:00", "", true), "shift");
    assert.equal(await removeEmployee(supervisor, secondTeam.id, employee.id), "team-member");
    assert.equal((await timeHistory([employee.id], past, past, employeeRoles))(employee.id, past).originals[0].at.getTime(), original.getTime());
    assert.equal(await moveTeamMember(ceo, employee.id, team.id), "team-member");
    assert.equal(await editTeam(supervisor,team.id,"rename","Equipe nova",0),"denied");
    assert.equal(await editTeam(ceo,team.id,"delete","",0),"team-not-empty");
    assert.equal(await editAccount(ceo,reviewer.id,reviewer.name,reviewer.email,"EMPLOYEE"),"team-leader");
    const file="nome;e-mail;equipe\nImportação de teste;"+reference+"-csv@test.example;"+team.name;
    assert.ok((await previewImport(outsider,file))[0].error);
    assert.ok(await confirmImport(supervisor,file));
    ids.push((await db.user.findUniqueOrThrow({where:{email:reference+"-csv@test.example"}})).id);
    assert.equal(await confirmImport(supervisor,file),null);
    const policy={latitude:0,longitude:0,radius:100,allowedIps:null,locationMode:"BLOQUEAR"};
    assert.equal(locationCheck(policy,coordinates("0","1","5")).blocked,true);
    assert.equal(locationCheck(policy,coordinates("0","0","5")).blocked,false);
    assert.equal(locationCheck(policy,null).blocked,true);
    assert.equal(await saveTemplate(supervisor,reference,"08:00","12:00",""),"template");
    const template=await db.shiftTemplate.findFirstOrThrow({where:{creatorId:supervisor.id,name:reference}});
    const batch={team:team.id,person:employee.id,start:addDays(today,14),end:addDays(today,14),source:"",template:template.id,weekdays:[0,1,2,3,4,5,6],confirmed:false,includeHolidays:true};
    assert.equal(await applySchedule(outsider,batch),"denied");
    assert.equal(await applySchedule(supervisor,batch),"shift");
    await changeShift(ceo, employee.id, today, "07:00", "11:00", "", true);
    await changeShift(ceo, created.id, today, "07:00", "11:00", "", true);
    const reminderTime = localInstant(today,"06:55")!;
    await Promise.all([reminders(reminderTime),reminders(reminderTime)]);
    assert.equal(await db.notification.count({where:{userId:created.id,eventKey:"lembrete-"+today}}),1);
    assert.ok(await db.notification.count({where:{userId:employee.id,eventKey:{startsWith:"decisao-ajuste-"}}}));
    if(await db.user.count({where:{role:"CEO",active:true}})===1) assert.equal(await setActive(ceo.id,ceo.id,false),"last-ceo");
    const oldDay="2002-02-11", oldMonth=oldDay.slice(0,7);
    assert.equal(await db.periodClose.count({where:{month:oldMonth}}),0,"Use banco descartável para o ensaio de fechamento.");
    try {
      assert.equal(await requestAdjustment(ceo,oldDay,"IN","set",oldDay,"09:00","Entrada antiga do CEO"),"request");
      const before=await db.adjustment.create({data:{userId:reviewer.id,day:oldDay,slot:"IN",reason:"Pedido antes do fechamento",proposedAt:localInstant(oldDay,"08:00")}});
      assert.equal(await setPeriod(ceo,oldMonth,true),"period-updated");
      assert.equal(await requestAdjustment(ceo,oldDay,"OUT","set",oldDay,"17:00","Saída antiga do CEO"),"closed");
      assert.equal(await decideAdjustment(ceo,before.id,"APPROVED"),"closed");
      assert.equal(await cancelAdjustment(reviewer,before.id),"closed");
      assert.equal(await setPeriod(ceo,oldMonth,false),"period-updated");
      assert.equal(await decideAdjustment(ceo,before.id,"APPROVED"),"decision");
    } finally {
      await db.periodEvent.deleteMany({where:{month:oldMonth,actorId:ceo.id}});
      await db.periodClose.deleteMany({where:{month:oldMonth,closedById:ceo.id}});
    }
    process.env.TOTP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    const mfaUser=await create("EMPLOYEE",90);
    const mfaIp=reference+"-mfa";
    const session=await authenticate(mfaUser.email,password,mfaIp);
    assert.ok(session);
    const sessionKey=digest(session.token);
    assert.ok(await beginEnrollment(mfaUser.id,sessionKey,password));
    const pending=await db.session.findUniqueOrThrow({where:{tokenHash:sessionKey}});
    const secret=openSecret(pending.pendingSecret!,mfaUser.id);
    const otp=totpAt(secret,Math.floor(Date.now()/30000));
    const codes=await finishEnrollment(mfaUser.id,sessionKey,otp);
    assert.ok(codes);
    assert.equal(await authenticate(mfaUser.email,password,mfaIp,otp),null);
    assert.ok(await authenticate(mfaUser.email,password,mfaIp,codes[0]));
    assert.equal(await authenticate(mfaUser.email,password,mfaIp,codes[0]),null);
    process.env.RETENTION_DAYS="10";
    assert.equal(await anonymize(supervisor,mfaUser.id),"denied");
    assert.equal(await anonymize(ceo,mfaUser.id),"retention");
    await setActive(ceo.id,mfaUser.id,false);
    assert.equal(await anonymize(ceo,mfaUser.id),"retention");
    await db.user.update({where:{id:mfaUser.id},data:{deactivatedAt:new Date(Date.now()-11*86400000)}});
    assert.equal(await anonymize(ceo,mfaUser.id),"anonymized");
    assert.equal(await setActive(ceo.id,mfaUser.id,true),"denied");
    console.log("Integração OK: contas, gestão e transferência de equipes, escopo do histórico, escalas, concorrência e ajustes.");
  } finally {
    try {
      await db.$transaction([
        db.shiftTemplate.deleteMany({where:{creatorId:{in:ids}}}),
        db.leave.deleteMany({ where: { userId: { in: ids } } }),
        db.loginAttempt.deleteMany({ where: { email: { startsWith: reference } } }),
        db.loginEvent.deleteMany({ where: { email: { startsWith: reference } } }),
        db.loginLock.deleteMany({ where: { scope: { in: [digest("ip:" + testIp), digest("email:" + reference + "-account@test.example"), digest("email:" + reference + "-1@test.example")] } } }),
        db.adjustment.deleteMany({ where: { userId: { in: ids } } }),
        db.punch.deleteMany({ where: { userId: { in: ids } } }),
        db.shiftEdit.deleteMany({ where: { editorId: { in: ids } } }),
        db.shift.deleteMany({ where: { userId: { in: ids } } }),
        db.team.deleteMany({ where: { id: { in: teams } } }),
        db.user.deleteMany({ where: { id: { in: ids } } }),
      ]);
    } finally {
      if (previousUploadDir === undefined) delete process.env.UPLOAD_DIR;
      else process.env.UPLOAD_DIR = previousUploadDir;
      await rm(uploadDir, { recursive: true, force: true });
    }
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
