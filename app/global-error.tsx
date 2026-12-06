"use client";
export default function GlobalError({retry}:{retry:()=>void}) {
  return <html lang="pt-BR"><body><main><h1>O sistema está temporariamente indisponível</h1><button onClick={retry}>Tentar novamente</button></main></body></html>;
}
