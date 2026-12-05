import "dotenv/config";
import { db } from "../lib/db";

db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } })
  .then(result => console.log("Sessões expiradas removidas:", result.count))
  .catch(() => { process.exitCode = 1; console.error("Falha ao limpar sessões."); })
  .finally(() => db.$disconnect());
