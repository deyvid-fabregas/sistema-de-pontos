import { requireUser } from "../../../lib/auth";
import { csv, monthlyReport, reportColumns } from "../../../lib/reports";
export async function GET(request: Request) {
  const actor = await requireUser();
  const query = new URL(request.url).searchParams;
  const month = query.get("mes") ?? "";
  const rows = await monthlyReport(actor, month, query.has("pessoa") ? Number(query.get("pessoa")) : null, query.has("equipe") ? Number(query.get("equipe")) : null);
  if (!rows) return new Response("Espelho indisponível.", { status: 404 });
  return new Response(csv([reportColumns, ...rows]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="espelho-' + month + '.csv"', "Cache-Control": "private, no-store" } });
}
