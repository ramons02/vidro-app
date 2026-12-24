"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const ROTA_NOVO_ORCAMENTO = "/sistema/orcamentos/novo";

/** Botão "+" flutuante (FR-009): em todas as telas do sistema, menos na própria tela de novo orçamento. */
export default function BotaoNovoOrcamento() {
  const caminho = (usePathname() ?? "").replace(/\/+$/, "");
  if (caminho === ROTA_NOVO_ORCAMENTO) return null;
  return (
    <Link href={ROTA_NOVO_ORCAMENTO} className="fab-orcamento" aria-label="Novo orçamento">
      <span aria-hidden="true">+</span>
    </Link>
  );
}
