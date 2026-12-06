import { connection } from "next/server";
import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
import "./styles.css";
import { RegisterWorker } from "./register-worker";

export const metadata: Metadata = {
  title: { default: "Gestão de Ponto & Escalas · Aécio Construtora", template: "%s · Aécio Construtora" },
  description: "Registro de jornada, escalas e ajustes de ponto.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  return <html lang="pt-BR"><body><RegisterWorker />{children}</body></html>;
}
