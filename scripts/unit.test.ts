import { locationCheck } from "../lib/location";
import test from "node:test";
import assert from "node:assert/strict";
import { dayKey, localInstant, validDay, weekOf } from "../lib/time";
import { parsePlan, plannedTimes, workedMinutes } from "../lib/work";
import { canReview } from "../lib/service";
import { attendanceTiming, dailyBalance, delayMinutes } from "../lib/payroll";
import { isClosed } from "../lib/periods";
import { base32, matchingStep, totpAt } from "../lib/totp";
import { detectAttachmentFormat } from "../lib/attachments";

test("datas civis em São Paulo e virada de semana",()=>{
  assert.equal(dayKey(new Date("2026-01-01T02:59:00Z")),"2025-12-31");
  assert.equal(validDay("2026-02-29"),false);
  assert.equal(weekOf("2026-01-01")[0],"2025-12-29");
});
test("jornada noturna desconta a pausa e jornada aberta não tem duração final",()=>{
  const plan=parsePlan("22:00","06:00","23:45-00:15");
  assert.equal(plannedTimes("2026-12-04",plan)?.worked,450);
  assert.equal(workedMinutes(new Map([["IN",new Date()]])),null);
});
test("CEO decide pedido alheio sem equipe e não decide o próprio",()=>{
  const ceo={id:1,role:"CEO" as const};
  assert.equal(canReview(ceo,{id:2,role:"REVIEWER"},null),true);
  assert.equal(canReview(ceo,ceo,null),false);
  assert.equal(canReview({id:3,role:"SUPERVISOR"},{id:2,role:"EMPLOYEE"},{supervisorId:4,reviewerId:5}),false);
});
test("tolerância de atraso, ausência e jornada incompleta",()=>{
  const start=localInstant("2026-12-04","08:00")!;
  assert.equal(delayMinutes(new Date(+start+300000),start,5),0);
  assert.equal(delayMinutes(new Date(+start+360000),start,5),6);
  assert.equal(dailyBalance(null,480,false,true),-480);
  assert.equal(dailyBalance(null,480,true,true),0);
  assert.equal(dailyBalance(500,480,true,true),20);
});
test("entrada fora do turno não é contabilizada como atraso e CEO não depende da escala",()=>{
  const day="2026-12-04";
  const plan=parsePlan("08:00","17:00","12:00-13:00")!;
  const schedule=plannedTimes(day,plan)!;
  const lateEntry=localInstant(day,"08:15")!;
  const afterShift=localInstant(day,"23:46")!;
  assert.deepEqual(attendanceTiming("EMPLOYEE",lateEntry,schedule.start,schedule.end,0),{late:15,outsideShift:false});
  assert.deepEqual(attendanceTiming("EMPLOYEE",afterShift,schedule.start,schedule.end,0),{late:0,outsideShift:true});
  assert.deepEqual(attendanceTiming("CEO",afterShift,schedule.start,schedule.end,0),{late:0,outsideShift:false});
});
test("estado do fechamento",()=>{
  const at=new Date();
  assert.equal(isClosed(null),false);
  assert.equal(isClosed({closedAt:at,reopenedAt:null}),true);
  assert.equal(isClosed({closedAt:at,reopenedAt:at}),false);
});
test("vetor RFC 6238 SHA-1 e bloqueio de reuso da janela",()=>{
  const secret=Buffer.from("12345678901234567890");
  assert.equal(base32(Buffer.from("foo")),"MZXW6");
  assert.equal(totpAt(secret,1,8),"94287082");
  assert.equal(matchingStep(secret,"287082",null,59000),1);
  assert.equal(matchingStep(secret,"287082",1,59000),null);
});

test("anexos são reconhecidos pela assinatura do conteúdo", () => {
  const webp = Buffer.alloc(12);
  webp.write("RIFF", 0);
  webp.write("WEBP", 8);
  assert.equal(detectAttachmentFormat(Buffer.from("%PDF-1.7")), "pdf");
  assert.equal(detectAttachmentFormat(Buffer.from([0xff, 0xd8, 0xff, 0xd9])), "jpg");
  assert.equal(detectAttachmentFormat(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "png");
  assert.equal(detectAttachmentFormat(webp), "webp");
  assert.equal(detectAttachmentFormat(Buffer.from("texto com extensão .jpg")), null);
  assert.equal(detectAttachmentFormat(Buffer.from("texto com extensão .png")), null);
  assert.equal(detectAttachmentFormat(Buffer.from("RIFFxxxxWAVE")), null);
  assert.equal(detectAttachmentFormat(Buffer.from("GIF89a")), null);
  assert.equal(detectAttachmentFormat(Buffer.from("arquivo DOCX")), null);
});

test("precisão e distância têm avaliações independentes nos dois modos", () => {
  for (const locationMode of ["REGISTRAR", "BLOQUEAR"]) {
    const team = { latitude: 0, longitude: 0, radius: 100, allowedIps: null, locationMode };
    for (const [longitude, accuracy, status] of [
      [0, 150, "Regular"], [0, 151, "Precisão baixa"], [1, 10, "Fora da geocerca"],
      [1, 3000, "Precisão baixa · Fora da geocerca"],
    ] as const) {
      assert.deepEqual(locationCheck(team, { latitude: 0, longitude, accuracy }, undefined, 150), {
        status, blocked: status !== "Regular" && locationMode === "BLOQUEAR",
      });
    }
  }
});
