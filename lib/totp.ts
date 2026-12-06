import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { withLockedUser } from "./db";
import { matchesPassword } from "./password";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(bytes: Buffer) {
  let bits=0, value=0, result="";
  for(const byte of bytes) {
    value=(value<<8)|byte; bits+=8;
    while(bits>=5) {bits-=5;result+=alphabet[(value>>>bits)&31];}
  }
  if(bits) result+=alphabet[(value<<(5-bits))&31];
  return result;
}

export function totpAt(secret: Buffer, step: number, digits=6) {
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac=createHmac("sha1",secret).update(counter).digest();
  const value=mac.readUInt32BE(mac[mac.length-1]&15)&0x7fffffff;
  return String(value%10**digits).padStart(digits,"0");
}

export function matchingStep(secret: Buffer, code:string, last:number|null, now=Date.now()) {
  if(!/^\d{6}$/.test(code)) return null;
  const current=Math.floor(now/30000);
  for(const step of [current,current-1,current+1]) {
    if(step>=0 && step>(last??-1) && timingSafeEqual(Buffer.from(code),Buffer.from(totpAt(secret,step)))) return step;
  }
  return null;
}
function encryptionKey() {
  const key=Buffer.from(process.env.TOTP_ENCRYPTION_KEY??"","base64");
  if(key.length!==32)throw new Error("Configure a chave de criptografia 2FA.");
  return key;
}
export function protectedSecret(secret: Buffer, userId:number) {
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",encryptionKey(),iv);
  cipher.setAAD(Buffer.from(String(userId)));
  const data=Buffer.concat([cipher.update(secret),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),data]).toString("base64");
}
export function openSecret(value:string,userId:number) {
  const bytes=Buffer.from(value,"base64");
  const decipher=createDecipheriv("aes-256-gcm",encryptionKey(),bytes.subarray(0,12));
  decipher.setAAD(Buffer.from(String(userId)));
  decipher.setAuthTag(bytes.subarray(12,28));
  return Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]);
}
export const recoveryDigest=(code:string)=>createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
export const requiresTotp=(role:string)=>(process.env.REQUIRE_2FA_ROLES??"").split(",").some(r=>r.trim()===role);

export function beginEnrollment(userId:number,tokenHash:string,password:string) {
  return withLockedUser(userId,async tx=>{
    const session=await tx.session.findFirst({where:{tokenHash,userId,expiresAt:{gt:new Date()},user:{active:true,mustChangePassword:false,totpEnabled:false}},include:{user:true}});
    if(!session || password.length>128 || !await matchesPassword(password,session.user.passwordHash))return null;
    const secret=randomBytes(20);
    await tx.session.update({where:{tokenHash},data:{pendingSecret:protectedSecret(secret,userId),pendingUntil:new Date(Date.now()+600000)}});
    return base32(secret);
  });
}

export function finishEnrollment(userId:number,tokenHash:string,code:string) {
  return withLockedUser(userId,async tx=>{
    const now=new Date();
    const session=await tx.session.findFirst({where:{tokenHash,userId,expiresAt:{gt:now},pendingUntil:{gt:now},user:{active:true,totpEnabled:false,mustChangePassword:false}}});
    if(!session?.pendingSecret)return null;
    const step=matchingStep(openSecret(session.pendingSecret,userId),code,null);
    await tx.session.update({where:{tokenHash},data:{pendingUntil:null,pendingSecret:null}});
    if(step===null)return null;
    const codes=Array.from({length:8},()=>randomBytes(12).toString("hex").toUpperCase());
    await tx.user.update({where:{id:userId},data:{totpSecret:session.pendingSecret,totpEnabled:true,lastTotpStep:step}});
    await tx.recoveryCode.createMany({data:codes.map(c=>({userId,digest:recoveryDigest(c)}))});
    await tx.session.deleteMany({where:{userId,tokenHash:{not:tokenHash}}});
    return codes;
  });
}
