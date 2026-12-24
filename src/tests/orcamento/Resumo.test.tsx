import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ResumoOrcamento from "@/components/orcamento/ResumoOrcamento";

const totais = { areaTotal: "5.2800", areaTotalExibicao: "5.28", valorItens: "2216.40", instalacao: "332.46", desconto: "0.00", total: "2548.86" };

describe("Resumo do orçamento (CA-4)", () => {
  it("mostra área total, valor dos itens, instalação com o percentual e o total (vetor O1)", () => {
    render(<ResumoOrcamento totais={totais} percentual="15.00" />);
    const r = screen.getByLabelText("Resumo do orçamento");
    expect(r).toHaveTextContent("Área total5,28 m²");
    expect(r).toHaveTextContent("Valor dos itensR$ 2.216,40");
    expect(r).toHaveTextContent("Instalação (15%)R$ 332,46");
    expect(r).toHaveTextContent("TotalR$ 2.548,86");
  });

  it("mostra o percentual com casas quando necessário", () => {
    render(<ResumoOrcamento totais={totais} percentual="12.50" />);
    expect(screen.getByText("Instalação (12,5%)")).toBeInTheDocument();
  });

  it("mostra o desconto quando há e esconde quando é zero (HU-30)", () => {
    const { rerender } = render(<ResumoOrcamento totais={totais} percentual="15.00" />);
    expect(screen.queryByText(/- R\$/)).not.toBeInTheDocument();
    rerender(<ResumoOrcamento totais={{ ...totais, desconto: "100.00", total: "2448.86" }} percentual="15.00" />);
    expect(screen.getByText(/- R\$\s*100,00/)).toBeInTheDocument();
  });
});
