import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import FormularioTipologia from "@/components/tipologias/FormularioTipologia";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import type { Tipologia } from "@/lib/tipologias/tipos";
import { linha } from "./apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

export const LINHAS: LinhaAluminio[] = [
  { ...linha(2, "Suprema 25"), trespasseCm: "3.0", descontoAlturaCm: "4.0" },
  { ...linha(1, "Gold 30"), trespasseCm: "2.5", descontoAlturaCm: "3.5" },
  linha(3, "Antiga 20", false),
];

export function abrirForm(linhas: LinhaAluminio[] = LINHAS) {
  const onSalvo = vi.fn<(t: Tipologia, m: string) => void>();
  const onCancelar = vi.fn();
  render(<FormularioTipologia linhas={linhas} onSalvo={onSalvo} onCancelar={onCancelar} />);
  return { onSalvo, onCancelar };
}

export const campo = (nome: string) => screen.getByLabelText(nome);

export function respostaCriada(extra: Partial<Tipologia> = {}) {
  const t = { id: 99, nome: "X", categoria: "ALUMINIO", folhas: 2, modelo: "JANELA", propria: true, ativo: true, ...extra };
  return new Response(JSON.stringify({ sucesso: true, mensagem: "Tipologia cadastrada.", dados: t, erros: [] }), {
    status: 201,
    headers: { "Content-Type": "application/json" },
  });
}
