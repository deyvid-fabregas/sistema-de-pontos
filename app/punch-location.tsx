export function PunchLocation({ punch }: { punch: { latitude: number | null; longitude: number | null; accuracy: number | null } }) {
  if (punch.latitude === null || punch.longitude === null) return <span>Localização não registrada</span>;
  const coordinates = [punch.latitude, punch.longitude].join(",");
  return <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
    <span>{punch.latitude}, {punch.longitude}</span>
    <span>{punch.accuracy === null ? "Precisão desconhecida" : `Precisão estimada de ${punch.accuracy.toLocaleString("pt-BR")} m`}</span>
    <a className="underline" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(coordinates)} target="_blank" rel="noreferrer">Ver no mapa</a>
  </span>;
}
