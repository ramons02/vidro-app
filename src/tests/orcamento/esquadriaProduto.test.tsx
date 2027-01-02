import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ItemEsquadria from "@/components/orcamento/ItemEsquadria";
import { MSG_PARAMETROS, type Parametros } from "@/lib/orcamentos/parametros";
import { filtrarPorProduto } from "@/lib/orcamentos/produtos";
import { CORES, LINHAS, tip } from "./apoio";

const parametros: Parametros = {
  tipologias: [tip(7, "Janela 4 folhas"), tip(8, "Janela 2 folhas", { folhas: 2 }), tip(10, "Porta 2 folhas", { modelo: "PORTA", folhas: 2 })],
  linhas: LINHAS,
  cores: CORES,
  semBiblioteca: false,
  semCores: false,
};

const ids = (produto: string | null, folhas: number | null) => filtrarPorProduto(parametros, produto, folhas).tipologias.map((t) => t.id);

function montar(produto: string | undefined) {
  render(
    <ItemEsquadria
      esquadria={{ tipologiaId: null, linhaId: null, corId: null }}
      parametros={parametros}
      avisos={{}}
      somenteLeitura={false}
      onAlterar={vi.fn()}
      onFolhas={vi.fn()}
      produto={produto}
      folhas={null}
    />,
  );
}

describe("esquadria filtrada pelo produto (HU-36, FR-004)", () => {
  it("filtra por produto e por folhas", () => {
    expect(ids("JANELA", null)).toEqual([7, 8]);
    expect(ids("JANELA", 2)).toEqual([8]);
    expect(ids("PORTA", null)).toEqual([10]);
    expect(ids(null, null)).toEqual([7, 8, 10]);
  });

  it("produto sem tipologia mostra a mensagem", () => {
    montar("BOX");
    expect(screen.getByText(MSG_PARAMETROS.semTipologiaDoProduto)).toBeInTheDocument();
  });

  it("esquadria sem produto mostra todas e não oferece folhas", () => {
    montar(undefined);
    expect(screen.getByRole("option", { name: "Porta 2 folhas" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Folhas")).toBeNull();
  });
});
