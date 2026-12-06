import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { dayKey, clock } from "../../../lib/time";
async function read(form:FormData) {
  "use server";
  const user=await requireUser();
  const id=Number(form.get("id"));
  if (!Number.isSafeInteger(id) || id<1 || id>2147483647) redirect("/notificacoes");
  await db.notification.updateMany({where:{userId:user.id,id,readAt:null},data:{readAt:new Date()}});
  redirect("/notificacoes");
}
export default async function Notifications({searchParams}:{searchParams:Promise<{pagina?:string}>}) {
  const user=await requireUser();
  const page=Math.min(100000,Math.max(1,Math.trunc(Number((await searchParams).pagina)||1)));
  const rows=await db.notification.findMany({where:{userId:user.id},orderBy:{id:"desc"},skip:(page-1)*30,take:31});
  return <><h1>Notificações</h1>{!rows.length && <p>Nenhuma notificação.</p>}{rows.slice(0,30).map(r=><article key={r.id} className="card grid gap-2"><p>{r.message}</p><p className="small">{dayKey(r.createdAt)} às {clock(r.createdAt)} · {r.readAt?"Lida":"Não lida"}</p>{!r.readAt && <form action={read}><input type="hidden" name="id" value={r.id}/><button className="secondary">Marcar como lida</button></form>}</article>)}
  <div className="flex gap-3">{page>1 && <Link className="secondary" href={"?pagina="+(page-1)}>Anterior</Link>}{rows.length>30 && <Link className="secondary" href={"?pagina="+(page+1)}>Próxima</Link>}</div></>;
}
