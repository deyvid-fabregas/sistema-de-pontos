import dotenv from "dotenv";

// Carregue as credenciais de teste antes de instanciar o Prisma.
dotenv.config({ path: ".env.test.local" });
dotenv.config();
const url = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith("_test")) {
  throw new Error("Os testes criam e removem batidas. Configure TEST_DATABASE_URL para um banco descartável com nome terminado em _test.");
}
process.env.DATABASE_URL = url;
