import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db, lockTeam } from "./db";
import { audit } from "./audit";
import { hashPassword } from "./password";
import type { Actor } from "./service";

export type ImportRow = {line:number;name:string;email:string;teamId:number;team:string;error:string};
export async function previewImport(actor:Actor,source:string) {
  if(actor.role!=="CEO" && actor.role!=="SUPERVISOR") return [];
  const lines=source.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  if(lines.length<2 || lines.length>501 || source.length>200000) return [];
  const separator=lines[0].includes(";")?";":",";
  const fields=(line:string) => {
    const values:string[]=[];let value="",quoted=false;
    for(let i=0;i<line.length;i++) {
      if(line[i]==='"') { if(quoted && line[i+1]==='"'){value+='"';i++;}else quoted=!quoted; }
      else if(line[i]===separator && !quoted){values.push(value.trim());value="";}
      else value+=line[i];
    }
    return quoted?[]:[...values,value.trim()];
  };
  if(fields(lines[0]).map(s=>s.toLowerCase().replace("-","")).join(",")!=="nome,email,equipe")return [];
  const teams=await db.team.findMany({where:actor.role==="CEO"?{}:{supervisorId:actor.id},select:{id:true,name:true}});
  const seen=new Set<string>();
  const rows=lines.slice(1).map((line,i):ImportRow=>{
    const values=fields(line);const [name="",raw="",team=""]=values;const email=raw.toLowerCase();
    const target=teams.find(t=>t.name===team);
    const error=values.length!==3 || name.length<3 || name.length>191 || email.length>191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?"Nome ou e-mail inválido":!target?"Equipe indisponível":seen.has(email)?"E-mail repetido no arquivo":"";
    seen.add(email);return {line:i+2,name,email,team,teamId:target?.id??0,error};
  });
  const existing=await db.user.findMany({where:{email:{in:[...seen]}},select:{email:true}});
  const used=new Set(existing.map(u=>u.email.toLowerCase()));
  return rows.map(row=>({...row,error:row.error || (used.has(row.email)?"E-mail indisponível":"")}));
}

export async function confirmImport(actor:Actor,source:string) {
  const rows=await previewImport(actor,source);
  if(!rows.length || rows.some(row=>row.error)) return null;
  const credentials: (ImportRow & { password: string; passwordHash: string })[] = [];
  for(const row of rows){const password=randomBytes(18).toString("base64url");credentials.push({...row,password,passwordHash:await hashPassword(password)});}
  try {
    return await db.$transaction(async tx=>{
      for(const id of [...new Set(rows.map(r=>r.teamId))].sort((a,b)=>a-b)){
        const team=await lockTeam(tx,id);
        if(!team || actor.role==="SUPERVISOR" && team.supervisorId!==actor.id)return null;
      }
      for(const row of credentials) {
        const {name,email,teamId,passwordHash}=row;
        const user=await tx.user.create({data:{name,email,teamId,passwordHash,mustChangePassword:true,role:"EMPLOYEE"}});
        await audit(tx,actor,"Importação de funcionário","Conta",user.id,undefined,{name,email,teamId});
      }
      return credentials.map(r=>[r.name,r.email,r.password]);
    },{timeout:60000});
  } catch(error) {
    if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002")return null;
    throw error;
  }
}
