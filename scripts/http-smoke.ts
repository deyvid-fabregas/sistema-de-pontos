import "./test-database";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { db } from "../lib/db";
import { hashPassword } from "../lib/password";
import { privacyVersion } from "../lib/privacy";

async function unusedPort() {
  const socket=createServer();
  await new Promise<void>(resolve=>socket.listen(0,"127.0.0.1",resolve));
  const address=socket.address();
  assert.ok(address && typeof address==="object");
  await new Promise<void>((resolve,reject)=>socket.close(err=>err?reject(err):resolve()));
  return address.port;
}

async function run() {
  const port=await unusedPort();
  const base="http://127.0.0.1:"+port;
  const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,SESSION_SECURE_COOKIE:"false",REQUIRE_2FA_ROLES:"",SENTRY_DSN:""},stdio:"ignore",windowsHide:true});
  const email=randomUUID()+"@http.test";
  const password=randomBytes(20).toString("hex");
  try {
    let healthy=false;
    for(let i=0;i<100 && !healthy;i++){
      try{healthy=(await fetch(base+"/api/health")).ok;}catch{}
      if(!healthy)await delay(250);
    }
    assert.ok(healthy,"Health check do build de produção");
    const user=await db.user.create({data:{email,name:"Pessoa de teste HTTP",passwordHash:await hashPassword(password),mustChangePassword:true}});
    const entry=await fetch(base+"/",{redirect:"manual"});
    if (entry.status===200) {
      assert.match(await entry.text(),/<meta\b[^>]*http-equiv="refresh"[^>]*content="[^"]*url=\/login"/i);
    } else {
      assert.equal(entry.status,307);
      assert.equal(new URL(entry.headers.get("location")!,base).href,base+"/login");
    }
    const res=await fetch(base+"/login");
    assert.equal(res.status,200);
    assert.equal(res.headers.get("x-frame-options"),"DENY");
    assert.equal(res.headers.get("x-powered-by"),null);
    assert.match(res.headers.get("content-security-policy")??"",/nonce-/);
    const html=await res.text();
    const action=html.match(/name="(\$ACTION_ID_[a-f0-9]+)"/i)?.[1];
    assert.ok(action,"Identificador do formulário de login");
    const form=new FormData();form.set(action,"");form.set("email",email);form.set("password",password);
    async function loginToToday() {
      const login=await fetch(base+"/login",{method:"POST",headers:{Origin:base},body:form,redirect:"manual"});
      assert.equal(login.status,303);
      assert.equal(new URL(login.headers.get("location")!,base).href,base+"/");
      const cookie=login.headers.getSetCookie().find(c=>/^ponto_session=[^;]/.test(c))?.split(";")[0];
      assert.ok(cookie,"Cookie da sessão");
      return {headers:{Cookie:cookie},redirect:"manual" as const};
    }
    async function loadToday(options: Awaited<ReturnType<typeof loginToToday>>) {
      const today=await fetch(base+"/",options);
      assert.equal(today.status,200);
      const page=await today.text();
      assert.match(page,/<h1>Hoje<\/h1>/);
      for (const menu of ["Menu principal","Atalhos"]) {
        const firstLink=page.split(`aria-label="${menu}"`)[1]?.match(/<a\b[^>]*>/)?.[0] ?? "";
        assert.match(firstLink,/href="\/"/);
        assert.match(firstLink,/aria-current="page"/);
      }
      return page;
    }
    const options=await loginToToday();
    assert.match(await loadToday(options),/Troque sua senha inicial/);
    const firstAccess=await (await fetch(base+"/conta",options)).text();
    assert.match(firstAccess,/<h1>Defina sua nova senha<\/h1>/);
    assert.doesNotMatch(firstAccess,/<h2[^>]*>[^<]*Privacidade e dados/);
    const passwordAction=firstAccess.match(/name="(\$ACTION_ID_[a-f0-9]+)"/i)?.[1];
    assert.ok(passwordAction);
    const mismatch=new FormData();
    mismatch.set(passwordAction,"");
    mismatch.set("current",password);
    mismatch.set("next",password+"1");
    mismatch.set("confirm",password+"2");
    const invalid=await fetch(base+"/conta",{method:"POST",headers:{...options.headers,Origin:base},body:mismatch,redirect:"manual"});
    assert.equal(invalid.status,303);
    const errorUrl=new URL(invalid.headers.get("location")!,base);
    assert.equal(errorUrl.searchParams.get("resultado"),"confirm");
    assert.match(await (await fetch(errorUrl,options)).text(),/role="alert"[^>]*>A confirmação é diferente da nova senha/);
    const restricted=await fetch(base+"/conta/dados",options);
    assert.equal(new URL(restricted.headers.get("location")!,base).pathname,"/");
    await db.user.update({where:{id:user.id},data:{mustChangePassword:false}});
    assert.match(await loadToday(options),/Aceite a política de privacidade/);
    await db.user.update({where:{id:user.id},data:{mustChangePassword:false,privacyVersion,privacyAcceptedAt:new Date()}});
    for (const role of ["EMPLOYEE","SUPERVISOR","REVIEWER","CEO"] as const) {
      await db.user.update({where:{id:user.id},data:{role}});
      const session=await loginToToday();
      if (role === "SUPERVISOR" || role === "CEO") {
        const path = role === "SUPERVISOR" ? "/equipe" : "/ceo";
        const panel = await fetch(base + path, session);
        assert.equal(panel.status, 200);
        const section = (await panel.text()).match(/<section id="autorizacoes"[\s\S]*?<\/section>/)?.[0];
        assert.ok(section);
        assert.ok(section.includes("Autorizações de entrada"));
        assert.ok(section.includes(path + "#autorizacoes"));
      }
      assert.match(await loadToday(session),/Batidas do turno/);
      const account=await fetch(base+"/conta",session);
      assert.equal(account.status,200);
      assert.match(await account.text(),/<h1>Minha conta<\/h1>/);
      assert.match(await loadToday(session),/Batidas do turno/);
    }
    const exported=await fetch(base+"/conta/dados",options);
    const normal=await (await fetch(base+"/conta",options)).text();
    for (const title of ["Senha","Autenticação em dois fatores","Privacidade e dados"]) {
      assert.ok(normal.includes(title+"</h2>"),title);
    }
    assert.equal(exported.status,200);
    const data=await exported.json();
    assert.equal(data.email,email);
    assert.equal("passwordHash" in data,false);
    const forbidden=await fetch(base+"/anexos/00000000-0000-0000-0000-000000000000.pdf",options);
    assert.equal(forbidden.status,404);
    const manifest=await (await fetch(base+"/manifest.webmanifest")).json();
    for(const icon of manifest.icons)assert.equal((await fetch(base+icon.src)).status,200);
    assert.equal((await fetch(base+"/offline.html")).status,200);
    console.log("HTTP OK: saúde, CSP, login e Hoje nos quatro perfis, menus, pendências, conta, exportação pessoal, anexos e manifest.");
  } finally {
    server.kill();
    await db.user.deleteMany({where:{email}});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
