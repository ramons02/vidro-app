import type { Metadata } from "next";
import RedefinirSenha from "@/components/RedefinirSenha";

// O token do link nunca deve sair em cabeçalhos de referência.
export const metadata: Metadata = { referrer: "no-referrer" };

export default function Page() {
  return <RedefinirSenha />;
}
