"use client";
import { useState } from "react";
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
