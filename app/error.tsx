"use client";
export default function ErrorPage({retry}:{retry:()=>void}) {
  return <main className="card mx-auto grid max-w-lg gap-4"><h1>Falha ao carregar esta página</h1><p>Se você enviou uma batida, confira o histórico antes de tentar novamente.</p><button className="button" onClick={retry}>Tentar novamente</button></main>;
}
