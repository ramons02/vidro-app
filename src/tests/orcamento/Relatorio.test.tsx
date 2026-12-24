import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Relatorio from "@/components/orcamento/Relatorio";
import * as sessao from "@/lib/auth/sessao";
import { abasRelatorio } from "@/lib/orcamentos/relatorio/abas";
import { servidorFalso } from "./apoio";
import { semearSincronizado } from "../proposta/apoio";
import { ROTA_PROPOSTA } from "../proposta/apoioAssinatura";
import { guia, rotaGuia } from "../guiaObra/apoio";
import { projeto } from "../projetoTempera/apoio";
import { plano as planoCorte } from "../planoCorte/apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Relatório do orçamento aprovado (FR-007, CA-6)", () => {
  it("o registro tem as quatro abas, a Proposta, o Projeto p/ têmpera, o Plano de corte e o Guia entregues", () => {
    expect(abasRelatorio.map((a) => a.rotulo)).toEqual(["Proposta", "Projeto p/ têmpera", "Plano de corte", "Guia instalador/cliente"]);
    expect(abasRelatorio.filter((a) => a.disponivel).map((a) => a.rotulo)).toEqual(["Proposta", "Projeto p/ têmpera", "Plano de corte", "Guia instalador/cliente"]);
  });

  it("tem o atalho para a lista de compras do orçamento (HU-26)", () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO")] });
    render(<Relatorio referencia={String(o.idServidor ?? 41)} />);
    expect(screen.getByRole("link", { name: "Lista de compras" })).toHaveAttribute("href", `/sistema/compras?orcamento=${o.idServidor ?? 41}`);
  });

  it("tem o atalho para contratos e recibos do orçamento (HU-27)", () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO")] });
    render(<Relatorio referencia={String(o.idServidor ?? 41)} />);
    expect(screen.getByRole("link", { name: "Contratos e recibos" })).toHaveAttribute("href", `/sistema/documentos?orcamento=${o.idServidor ?? 41}`);
  });

  it("mostra quatro abas e a Proposta com a folha na aba inicial", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO")] });
    render(<Relatorio referencia={o.idLocal} />);
    expect(await screen.findAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("tab", { name: "Proposta" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Box de banheiro")).toBeInTheDocument();
  });

  it("a aba Projeto p/ têmpera mostra a tela real da HU-16, não o aviso", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({
      rotas: [
        ROTA_PROPOSTA("APROVADO"),
        { metodo: "GET", caminho: /projeto-tempera\/41$/, responder: () => ({ status: 200, corpo: { dados: projeto() } }) },
      ],
    });
    render(<Relatorio referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Projeto p/ têmpera" }));
    expect(await screen.findByText("Projeto para têmpera #0148")).toBeInTheDocument();
    expect(screen.queryByText("Disponível em breve.")).not.toBeInTheDocument();
  });

  it("a aba Guia instalador/cliente mostra a tela real da HU-18, não o aviso", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO"), rotaGuia(() => guia())] });
    render(<Relatorio referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Guia instalador/cliente" }));
    expect(await screen.findByText("Guia da obra #0148")).toBeInTheDocument();
    expect(screen.queryByText("Disponível em breve.")).not.toBeInTheDocument();
  });
});

describe("Aba Plano de corte (HU-17)", () => {
  it("mostra a tela real, não o aviso", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({
      rotas: [ROTA_PROPOSTA("APROVADO"), { metodo: "GET", caminho: /plano-corte\/41$/, responder: () => ({ status: 200, corpo: { dados: planoCorte() } }) }],
    });
    render(<Relatorio referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Plano de corte" }));
    expect(await screen.findByText("Plano de corte #0144")).toBeInTheDocument();
    expect(screen.queryByText("Disponível em breve.")).not.toBeInTheDocument();
  });
});
