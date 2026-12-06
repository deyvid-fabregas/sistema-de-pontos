import Link from "next/link";
export default function NotFound() {
  return <main className="card mx-auto grid max-w-lg gap-3"><h1>Página indisponível</h1><Link className="secondary" href="/">Voltar para Hoje</Link></main>;
}
