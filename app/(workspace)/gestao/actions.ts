"use server";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth";
import { anonymize } from "../../../lib/privacy";
import { editAccount, editTeam } from "../../../lib/management";
import { applySchedule, saveHoliday, saveTemplate } from "../../../lib/bulk";
import { saveLocation } from "../../../lib/location";
import { confirmImport, previewImport } from "../../../lib/import-employees";
import { csv } from "../../../lib/reports";

export async function manage(form:FormData) {
  const actor=await requireUser();
  const f=(key:string)=>String(form.get(key)??"").trim();
  const id=(key:string)=>/^\d{1,10}$/.test(f(key)) && Number(f(key))<=2147483647 ? Number(f(key)) : 0;
  const op=f("op");let code="invalid";
  switch(op) {
    case "anonymize": code=f("confirm")==="on"?await anonymize(actor,id("person")):"invalid";break;
    case "account": case "reset":
      code=await editAccount(actor,id("person"),f("name"),f("email"),f("role"),op==="reset"?String(form.get("password")??""):undefined);break;
    case "rename": case "reviewer": case "delete":
      code=await editTeam(actor,id("team"),op,f("name"),id("reviewer"));break;
    case "location":
      code=await saveLocation(actor,id("team"),f("lat"),f("lon"),f("radius"),f("mode"),f("ips"));break;
    case "holiday": case "remove-holiday":
      code=await saveHoliday(actor,f("day"),f("name"),op==="remove-holiday");break;
    case "template":
      code=await saveTemplate(actor,f("name"),f("start"),f("end"),f("pauses"));break;
    case "batch":
      code=await applySchedule(actor,{team:id("team"),person:id("person"),start:f("start"),end:f("end"),source:f("source"),template:id("template"),weekdays:form.getAll("weekday").map(Number),includeHolidays:f("holidays")==="on",confirmed:f("confirmed")==="on"});break;
  }
  redirect("/gestao?aviso="+encodeURIComponent(code));
}
export async function preview(source:string) {
  return previewImport(await requireUser(),source);
}
export async function importCsv(source:string) {
  const rows=await confirmImport(await requireUser(),source);
  return rows ? csv([["Nome","E-mail","Senha inicial"],...rows]) : null;
}
