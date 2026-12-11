"use client";
import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { punch } from "./actions";

function PunchButton({ children, className }: { children: ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{children}</button>;
}

export function PunchForm({ day, slot, required, children, className }: {
  day: string; slot: string; required: boolean; children: ReactNode; className: string;
}) {
  const [message, setMessage] = useState("");
  async function submit(data: FormData) {
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage("Abra o sistema por HTTPS ou em localhost neste aparelho para usar a localização.");
      return;
    }
    setMessage("Obtendo sua localização para esta batida…");
    let position: GeolocationPosition;
    try {
      position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }));
    } catch {
      setMessage("Batida não registrada. Ative a localização do aparelho, permita o acesso no navegador e tente novamente.");
      return;
    }
    const { latitude, longitude, accuracy } = position.coords;
    data.set("latitude", String(latitude));
    data.set("longitude", String(longitude));
    data.set("accuracy", String(accuracy));
    setMessage("Registrando batida…");
    await punch(data);
  }
  return <form action={required ? submit : punch}>
    <input type="hidden" name="day" value={day}/><input type="hidden" name="slot" value={slot}/>
    {required ? <p className="text-sm">Ao registrar, permita o uso da localização. As coordenadas e a precisão serão salvas nesta batida.</p> : <LocationFields/>}
    <PunchButton className={className}>{children}</PunchButton>
    <p role="status">{message}</p>
  </form>;
}
export function LocationFields() {
  const [point,setPoint] = useState<GeolocationCoordinates | null>(null);
  const [message,setMessage] = useState("");
  function locate() {
    if (!navigator.geolocation) { setMessage("Localização indisponível."); return; }
    setMessage("Obtendo localização…");
    navigator.geolocation.getCurrentPosition(p => {setPoint(p.coords);setMessage("Localização disponível para esta batida.");},()=>{setPoint(null);setMessage("Localização indisponível ou permissão recusada.");},{enableHighAccuracy:true,maximumAge:0,timeout:10000});
  }
  return <div className="grid gap-2"><p className="text-sm">Ao compartilhar, suas coordenadas e precisão ficam vinculadas à batida para verificar o local de trabalho.</p>
    <button type="button" className="secondary" onClick={locate}>Compartilhar localização</button><span role="status">{message}</span>
    {point && <><input type="hidden" name="latitude" value={point.latitude}/><input type="hidden" name="longitude" value={point.longitude}/><input type="hidden" name="accuracy" value={point.accuracy}/></>}</div>;
}
