import { isIP } from "node:net";
import { db, lockTeam } from "./db";
import { audit } from "./audit";
import type { Actor } from "./service";

export type Coordinates = { latitude: number; longitude: number; accuracy: number };
export function coordinates(latitude: unknown, longitude: unknown, accuracy: unknown): Coordinates | null {
  const values = [latitude,longitude,accuracy];
  if (values.some(v => typeof v !== "string" && typeof v !== "number" || String(v).trim() === "" || !Number.isFinite(Number(v)))) return null;
  const [lat,lon,precision] = values.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && precision >= 0 ? {latitude:lat, longitude:lon, accuracy:precision} : null;
}

function accuracyLimit() {
  const meters = Number(process.env.LOCATION_MAX_ACCURACY_METERS);
  return Number.isFinite(meters) && meters > 0 ? meters : 150;
}

export function locationCheck(team: { latitude:number|null; longitude:number|null; radius:number|null; allowedIps:string|null; locationMode:string } | null, point: Coordinates|null, ip?:string, maxAccuracy = accuracyLimit()) {
  const issues:string[] = [];
  if (team?.allowedIps && !team.allowedIps.split(",").includes(ip ?? "")) issues.push(ip ? "IP fora da lista" : "IP indisponível");
  if (team?.latitude != null && team.longitude != null && team.radius !== null) {
    if (!point) issues.push("Localização indisponível");
    else {
      if (point.accuracy > maxAccuracy) issues.push("Precisão baixa");
      const rad = (n:number) => n*Math.PI/180;
      const hav = Math.sin(rad(point.latitude-team.latitude)/2)**2 + Math.cos(rad(team.latitude))*Math.cos(rad(point.latitude))*Math.sin(rad(point.longitude-team.longitude)/2)**2;
      const distance = 12742000*Math.asin(Math.sqrt(Math.min(1,hav)));
      if (distance > team.radius) issues.push("Fora da geocerca");
    }
  }
  return {blocked:team?.locationMode === "BLOQUEAR" && issues.length>0,status:issues.join(" · ") || "Regular"};
}

export function saveLocation(actor:Actor,id:number,lat:string,lon:string,radius:string,mode:string,ips:string) {
  if (actor.role !== "CEO") return Promise.resolve("denied");
  const center = coordinates(lat,lon,0);
  const list = ips.split(/[\s,;]+/).filter(Boolean);
  if (list.length && process.env.TRUST_PROXY_IP !== "true") return Promise.resolve("trusted-ip-required");
  if ((lat || lon || radius) && (!center || !Number.isSafeInteger(Number(radius)) || Number(radius)<=0 || Number(radius)>20040000) || list.some(ip=>!isIP(ip)) || !["REGISTRAR","BLOQUEAR"].includes(mode)) return Promise.resolve("invalid");
  return db.$transaction(async tx=>{
    if (!await lockTeam(tx,id)) return "invalid";
    const before = await tx.team.findUniqueOrThrow({where:{id},select:{latitude:true,longitude:true,radius:true,locationMode:true,allowedIps:true}});
    const data = {latitude:center?.latitude ?? null,longitude:center?.longitude ?? null,radius:center ? Number(radius) : null,locationMode:mode as "REGISTRAR"|"BLOQUEAR",allowedIps:list.join(",") || null};
    await tx.team.update({where:{id},data});
    await audit(tx,actor,"Política de localização","Equipe",id,before,data);
    return data.radius !== null && data.radius < accuracyLimit() ? "radius-advisory" : "team-updated";
  });
}
