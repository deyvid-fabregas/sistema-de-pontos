import "dotenv/config";
import { db } from "../lib/db";

async function numberPunches() {
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM PunchCounter WHERE id=1 FOR UPDATE`;
    const rows = await tx.punch.findMany({ where: { nsr: null }, include: { user: { select: { name: true } } }, orderBy: [{ at: "asc" }, { id: "asc" }] });
    if (!rows.length) return;
    const counter = await tx.punchCounter.update({ where: { id: 1 }, data: { value: { increment: rows.length } } });
    let number = counter.value - rows.length;
    for (const row of rows) await tx.punch.update({ where: { id: row.id }, data: { nsr: ++number, employeeName: row.user.name, companyName: process.env.COMPANY_NAME, companyCnpj: process.env.COMPANY_CNPJ } });
  }, { timeout: 60000 });
}
numberPunches().catch(() => { process.exitCode = 1; console.error("Falha ao numerar as batidas de demonstração."); }).finally(() => db.$disconnect());
