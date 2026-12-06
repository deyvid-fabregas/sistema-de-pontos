import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import { createCeo, ProvisioningError } from "../lib/create-ceo";
import { db } from "../lib/db";

async function initialPassword() {
  if (process.env.CEO_INITIAL_PASSWORD !== undefined) return process.env.CEO_INITIAL_PASSWORD;
  if (!process.stdin.isTTY || !process.stderr.isTTY) throw new ProvisioningError("Defina CEO_INITIAL_PASSWORD ou execute em terminal interativo.");
  const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true, historySize: 0 });
  try {
    process.stderr.write("Senha inicial (digitação oculta): ");
    const password = await prompt.question("");
    process.stderr.write("\nConfirme a senha: ");
    if (await prompt.question("") !== password) throw new ProvisioningError("As senhas diferem.");
    return password;
  } finally {
    prompt.close();
    process.stderr.write("\n");
  }
}

async function run() {
  let args;
  try {
    args = parseArgs({ options: { name: { type: "string" }, email: { type: "string" }, "permitir-outro": { type: "boolean" } } }).values;
  } catch {
    throw new ProvisioningError("Use --name, --email e, se necessário, --permitir-outro.");
  }
  if (!args.name || !args.email) throw new ProvisioningError("Informe --name e --email.");
  await createCeo(args.name, args.email, await initialPassword(), args["permitir-outro"]);
  console.log("Conta de CEO criada com troca de senha obrigatória.");
}

run().catch(error => {
  console.error(error instanceof ProvisioningError ? error.message : "Falha ao provisionar o CEO. Verifique o banco e as migrações.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
