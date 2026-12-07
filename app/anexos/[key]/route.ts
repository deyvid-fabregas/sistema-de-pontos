import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { attachmentBytes } from "../../../lib/attachments";
import { attachmentAccessScope } from "../../../lib/leaves";

export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const user = await requireUser();
  const { key } = await params;
  if (!/^[a-f0-9-]{36}\.(jpg|png|pdf|webp)$/.test(key)) return new Response(null, { status: 404 });
  const where = attachmentAccessScope(user, key);
  if (!await db.adjustment.count({ where }) && !await db.leave.count({ where })) return new Response(null, { status: 404 });
  const bytes = await attachmentBytes(key);
  const extension = key.split(".").pop()!;
  const contentTypes: Record<string, string> = { jpg: "image/jpeg", png: "image/png", pdf: "application/pdf", webp: "image/webp" };
  const contentType = contentTypes[extension];
  if (!contentType) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": contentType, "Content-Disposition": 'attachment; filename="anexo.' + extension + '"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
