"use client";
export function PrintButton() {
  return <button className="secondary print:hidden" onClick={() => window.print()}>Imprimir ou salvar PDF</button>;
}
