import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: { default: "Ponto e Escala", template: "%s · Ponto e Escala" },
  description: "Registro de jornada, escalas e ajustes de ponto.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
