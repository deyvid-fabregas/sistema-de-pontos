"use client";
import { useState } from "react";
import type { ImportRow } from "../../../lib/import-employees";
import { preview, importCsv } from "./actions";

export function ImportEmployees() {
  const [source,setSource]=useState("");
  const [rows,setRows]=useState<ImportRow[]>([]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function check(file?:File) {
    setSource("");setRows([]);setMessage("");
    if(!file)return;
    if(file.size>200000){setMessage("Arquivo excede 200 KB.");return;}
    setBusy(true);
    try {
      const text=await file.text();const parsed=await preview(text);
      setRows(parsed);setSource(text);
      if(!parsed.length)setMessage("Use o cabeçalho nome;e-mail;equipe e até 500 linhas.");
    } catch { setMessage("Falha ao validar o arquivo."); } finally {setBusy(false);}
  }
  async function confirm(){
    setBusy(true);
    try {
      const data=await importCsv(source);
      if(!data){setMessage("Confira novamente os dados e o vínculo das equipes.");setRows([]);return;}
      const url=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"}));
      const link=document.createElement("a");link.href=url;link.download="senhas-iniciais.csv";link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);setSource("");setRows([]);setMessage("Importação concluída. Guarde o arquivo de senhas baixado.");
    } catch {setMessage("Falha ao confirmar a importação. Consulte as contas antes de repetir.");} finally {setBusy(false);}
  }
  return <section className="card grid gap-3"><h2>Importar funcionários</h2><label>CSV com nome, e-mail e nome da equipe<input type="file" accept=".csv" disabled={busy} onChange={e=>void check(e.target.files?.[0])}/></label>
    {rows.map(r=><p key={r.line}>Linha {r.line} · {r.name} · {r.email} · {r.team} · {r.error||"Válida"}</p>)}
    {rows.length>0 && <button className="button" disabled={busy||rows.some(r=>r.error)} onClick={confirm}>Confirmar e baixar senhas uma vez</button>}<p role="status">{message}</p></section>;
}
