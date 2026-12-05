export const zone = "America/Sao_Paulo";
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const dayKey = (value = new Date()) => dateFormat.format(value);
export const clock = (value: Date) => timeFormat.format(value);
export const shortDay = (day: string) => day.split("-").slice(1).reverse().join("/");
export const weekday = (day: string) => new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(day));
export const addDays = (day: string, count: number) =>
  new Date(Date.parse(day) + count * 86400000).toISOString().slice(0, 10);

export function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= "2000-01-01" && day <= "2099-12-31"
    && Number.isFinite(Date.parse(day)) && addDays(day, 0) === day;
}

export function weekOf(day: string) {
  const monday = addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export const validClock = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
export const duration = (min: number): string => min < 0 ? "−" + duration(-min) : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}min`;

export function localInstant(day: string, time: string) {
  const target = Date.parse(`${day}T${time}:00Z`);
  let result = new Date(target);
  for (let attempt = 0; attempt < 3; attempt++) {
    const represented = Date.parse(`${dayKey(result)}T${clock(result)}:00Z`);
    if (represented === target) return result;
    result = new Date(result.getTime() + target - represented);
  }
  return null;
}
