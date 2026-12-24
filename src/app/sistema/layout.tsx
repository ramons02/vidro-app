import type { Metadata } from "next";
import { Suspense } from "react";
import RegistrarServiceWorker from "@/components/offline/RegistrarServiceWorker";
import SessaoGuarda from "@/components/SessaoGuarda";
import "./sistema.css";
import "./inicio.css";

export const metadata: Metadata = {
  title: "Sistema | Arte Vidros",
  robots: { index: false, follow: false },
};

export default function SistemaLayout({ children }: { children: React.ReactNode }) {
  // Rotas com parâmetro (por exemplo, /sistema/orcamentos/[ref]) leem o endereço só no aparelho: o Suspense deixa
  // o restante da página ser montado na hora, sem bloquear a geração estática das demais telas.
  return (
    <Suspense fallback={null}>
      <RegistrarServiceWorker />
      <SessaoGuarda>{children}</SessaoGuarda>
    </Suspense>
  );
}
