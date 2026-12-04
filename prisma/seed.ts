import "dotenv/config";
import { db } from "../lib/db";
import { hashPassword } from "../lib/password";
import { addDays, dayKey, localInstant, weekOf } from "../lib/time";

const accounts = [
  { email: "ana@ponto.example", name: "Ana Beatriz Lima", role: "EMPLOYEE" },
  { email: "lucas@ponto.example", name: "Lucas Pereira", role: "EMPLOYEE" },
  { email: "marina@ponto.example", name: "Marina Costa", role: "SUPERVISOR" },
  { email: "rafael@ponto.example", name: "Rafael Nunes", role: "REVIEWER" },
  { email: "ceo@ponto.example", name: "Helena Duarte", role: "CEO" },
] as const;

async function main() {
  const passwordHash = await hashPassword("PontoDemo#2026");
  const users = await Promise.all(accounts.map(account => db.user.upsert({
    where: { email: account.email }, update: {}, create: { ...account, passwordHash },
  })));
  const [ana, lucas, marina, rafael] = users;
  const team = await db.team.upsert({
    where: { name: "Atendimento" }, update: {},
    create: { name: "Atendimento", supervisorId: marina.id, reviewerId: rafael.id },
  });
  await db.user.updateMany({ where: { id: { in: [ana.id, lucas.id, marina.id] }, teamId: null }, data: { teamId: team.id } });

  const current = weekOf(dayKey());
  const previous = weekOf(addDays(current[0], -7));
  for (const user of [ana, lucas, marina, rafael]) {
    for (const week of [previous, current]) {
      for (const [index, day] of week.entries()) {
        const working = index < 5;
        const special = user.id === ana.id && week === current && index === 2;
        const plan = working ? { start: special ? "09:00" : "08:00", end: special ? "18:00" : "17:00", pauses: "12:00-13:00" }
          : { start: null, end: null, pauses: "" };
        await db.$transaction(async tx => {
          const where = { userId_day: { userId: user.id, day } };
          if (await tx.shift.findUnique({ where })) return;
          const shift = await tx.shift.create({ data: { userId: user.id, day, ...plan } });
          if (special) {
            await tx.shiftEdit.create({ data: {
              shiftId: shift.id, editorId: marina.id, changedAt: new Date(),
              before: { start: "08:00", end: "17:00", pauses: "12:00-13:00" }, after: plan,
            } });
          }
        });
      }
    }
    for (const [index, day] of previous.slice(0, 5).entries()) {
      const events = [
        { slot: "IN", time: user.id === marina.id && index === 2 ? "08:22" : "08:02" },
        { slot: "B1_START", time: "12:00" }, { slot: "B1_END", time: "13:00" },
      ];
      if (user.id !== ana.id || index !== 3) events.push({ slot: "OUT", time: "17:04" });
      await db.punch.createMany({
        data: events.map(({ slot, time }) => ({ userId: user.id, day, slot, at: localInstant(day, time)! })),
        skipDuplicates: true,
      });
    }
  }

  const requests = [
    { userId: ana.id, day: previous[3], slot: "OUT", time: "17:05", reason: "Esqueci de registrar a saída após encerrar o atendimento." },
    { userId: marina.id, day: previous[2], slot: "IN", time: "08:00", reason: "Iniciei o plantão às 08:00, durante a abertura da unidade." },
  ];
  for (const { time, ...item } of requests) {
    const existing = await db.adjustment.findFirst({ where: item });
    if (!existing) await db.adjustment.create({ data: { ...item, proposedAt: localInstant(item.day, time), createdAt: new Date() } });
  }
  console.log(`Demonstração preparada. Semana histórica iniciada em ${previous[0]}.`);
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
