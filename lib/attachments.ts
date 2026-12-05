import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

function directory() {
  const root = path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || ".private-uploads");
  const relative = path.relative(path.resolve("public"), root);
  if (!relative || (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative))) {
    throw new Error("UPLOAD_DIR precisa apontar para um diretório privado.");
  }
  return root;
}

function extension(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString() === "%PDF-") return "pdf";
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "jpg";
  return null;
}

export async function withAttachment(file: FormDataEntryValue | null, save: (key?: string) => Promise<string>) {
  if (!file || (typeof file !== "string" && !file.size)) return save();
  if (typeof file === "string" || file.size > 5 * 1024 * 1024) return "invalid-file";
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = extension(bytes);
  if (!ext) return "invalid-file";
  const key = randomUUID() + "." + ext;
  await mkdir(directory(), { recursive: true, mode: 0o700 });
  const target = path.join(directory(), key);
  await writeFile(target, bytes, { flag: "wx", mode: 0o600 });
  let retained = false;
  try {
    const code = await save(key);
    retained = code === "request" || code === "leave-saved";
    return code;
  } finally {
    if (!retained) await unlink(target);
  }
}

export function attachmentBytes(key: string) {
  if (!/^[a-f0-9-]{36}\.(jpg|png|pdf)$/.test(key)) throw new Error("Anexo inválido");
  return readFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ directory(), key));
}
