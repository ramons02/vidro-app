import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PropostaFolha from "@/components/proposta/PropostaFolha";
import { deApi } from "@/lib/propostas/tipos";
import { propostaApi } from "../orcamento/apoio";

describe("Folha da proposta (CA-1, FR-001)", () => {
  it("mostra logo, nome, número, validade, cliente, obra, itens, instalação, total e slogan", () => {
    render(<PropostaFolha proposta={deApi(propostaApi())} />);
    const folha = screen.getByLabelText("Proposta");
    expect(folha.querySelector("img")).toHaveAttribute("src", "/logo.png");
    expect(screen.getByText("Arte Vidros")).toBeInTheDocument();
    expect(screen.getByText("Proposta comercial #0148")).toBeInTheDocument();
    expect(folha).toHaveTextContent("válida por 15 dias a partir do envio");
    expect(folha).toHaveTextContent("Cliente: Maria Fernandes");
    expect(folha).toHaveTextContent("Obra: Box de banheiro");
    expect(screen.getByText("Vidro Temperado incolor 8mm")).toBeInTheDocument();
    expect(screen.getByText("120,0 x 190,0 cm, 1 un")).toBeInTheDocument();
    expect(screen.getByText("R$ 866,40")).toBeInTheDocument();
    expect(screen.getByText("Janela 4 folhas, Suprema 25, Branco")).toBeInTheDocument();
    expect(screen.getByText("Vão 200,0 x 120,0 cm, vidro Temperado incolor 8mm")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.668,96")).toBeInTheDocument();
    expect(folha).toHaveTextContent("Valor dos itensR$ 2.535,36");
    expect(folha).toHaveTextContent("Instalação (15%)R$ 380,30");
    expect(folha).toHaveTextContent("TotalR$ 2.915,66");
    expect(folha).toHaveTextContent("Tudo em vidros em um só lugar");
  });

  it("depois do envio a validade traz a data", () => {
    render(<PropostaFolha proposta={deApi(propostaApi({ status: "ENVIADO", validade: { dias: 15, validoAte: "2027-01-07", texto: "válida até 07/01/2027" } }))} />);
    expect(screen.getByLabelText("Proposta")).toHaveTextContent("válida até 07/01/2027");
  });

  it("em Rascunho avisa que os valores estão sujeitos a alteração; depois do envio, não", () => {
    const { unmount } = render(<PropostaFolha proposta={deApi(propostaApi())} />);
    expect(screen.getByText("Rascunho: valores sujeitos a alteração")).toBeInTheDocument();
    unmount();
    render(<PropostaFolha proposta={deApi(propostaApi({ status: "ENVIADO" }))} />);
    expect(screen.queryByText("Rascunho: valores sujeitos a alteração")).toBeNull();
  });

  it("não mostra telefone, e-mail nem endereço (LGPD)", () => {
    render(<PropostaFolha proposta={deApi(propostaApi())} />);
    expect(screen.getByLabelText("Proposta").textContent).not.toMatch(/\(\d{2}\)|@|Rua |Avenida /);
  });

  it("sem número mostra Sem número", () => {
    render(<PropostaFolha proposta={{ ...deApi(propostaApi()), numeroFormatado: null }} />);
    expect(screen.getByText("Proposta comercial Sem número")).toBeInTheDocument();
  });
});
