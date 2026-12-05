import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { attachmentBytes } from "../../../lib/attachments";
import { decisionScope } from "../../../lib/leaves";

export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const user = await requireUser();
  const { key } = await params;
  if (!/^[a-f0-9-]{36}\.(jpg|png|pdf)$/.test(key)) return new Response(null, { status: 404 });
  const where = { attachmentKey: key, OR: [{ userId: user.id }, { user: decisionScope(user) }] };
  if (!await db.adjustment.count({ where }) && !await db.leave.count({ where })) return new Response(null, { status: 404 });
  const bytes = await attachmentBytes(key);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="anexo.' + key.split(".").pop() + '"', "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
