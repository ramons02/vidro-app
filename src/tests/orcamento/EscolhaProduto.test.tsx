import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { EscolhaModelo, EscolhaProduto } from "@/components/orcamento/EscolhaProduto";
import { itemVazio } from "@/lib/orcamentos/local";
import type { ItemLocal } from "@/lib/orcamentos/tipos";
import { propostaDoRascunho } from "@/lib/propostas/local";
import { MATERIAIS } from "./apoio";

function Passos({ inicial }: { inicial: ItemLocal }) {
  const [item, setItem] = useState(inicial);
  const alterar = (p: Partial<ItemLocal>) => setItem((x) => ({ ...x, ...p }));
  return (
    <>
      <EscolhaProduto item={item} produto={item.produto} podeLimpar somenteLeitura={false} onAlterar={alterar} />
      <EscolhaModelo item={item} somenteLeitura={false} onAlterar={alterar} />
    </>
  );
}

const escolher = (rotulo: string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const opcoes = (rotulo: string) => [...(screen.getByLabelText(rotulo) as HTMLSelectElement).options].map((o) => o.textContent);

describe("passo a passo do item (HU-36, FR-001 e FR-002)", () => {
  it("produto, depois modelo, depois folhas e cor, com os padrões", () => {
    render(<Passos inicial={itemVazio(2)} />);
    expect(screen.queryByLabelText("Modelo")).toBeNull();
    escolher("Produto", "JANELA");
    expect(opcoes("Modelo")).toHaveLength(7);
    expect(screen.queryByLabelText("Folhas")).toBeNull();
    escolher("Modelo", "janela-correr");
    expect(opcoes("Folhas")).toEqual(["2", "3", "4", "6"]);
    expect(screen.getByLabelText("Folhas")).toHaveValue("2");
    expect(screen.getByLabelText("Cor das ferragens")).toHaveValue("CROMADO");
  });

  it("trocar de produto limpa modelo e folhas", () => {
    render(<Passos inicial={itemVazio(2, { produto: "JANELA", modeloPeca: "janela-correr", folhas: 4 })} />);
    escolher("Produto", "PORTA");
    expect(screen.getByLabelText("Modelo")).toHaveValue("");
    expect(screen.queryByLabelText("Folhas")).toBeNull();
  });

  it("item antigo: o produto é opcional e pode ser desfeito", () => {
    render(<Passos inicial={itemVazio(2, { produto: undefined })} />);
    expect(screen.getByLabelText("Produto (opcional)")).toHaveValue("");
    escolher("Produto (opcional)", "ESPELHO");
    expect(screen.getByLabelText("Modelo")).toHaveValue("espelho");
    escolher("Produto (opcional)", "");
    expect(screen.queryByLabelText("Modelo")).toBeNull();
  });
});

describe("proposta montada no aparelho (HU-36, FR-008)", () => {
  it("descreve o item com produto e mantém o item sem produto como antes", () => {
    const medidas = { larguraCm: "240,0", alturaCm: "110,0" };
    const view = propostaDoRascunho(
      {
        idLocal: "a",
        status: "RASCUNHO",
        clienteId: 12,
        clienteNome: "Maria",
        descricao: "Obra",
        percentualInstalacao: "15",
        validadeDias: "15",
        itens: [
          itemVazio(2, { ...medidas, produto: "JANELA", modeloPeca: "janela-correr", folhas: 4 }),
          itemVazio(2, { ...medidas, produto: undefined }),
        ],
        sincronizado: false,
        ultimaAlteracao: "2027-01-02T10:00:00Z",
      },
      MATERIAIS,
      null,
    );
    expect(view.itens[0]).toMatchObject({ descricao: "Janela de correr, 4 folhas, ferragens cromadas", detalhe: "vidro Temperado incolor 8mm, 240,0 x 110,0 cm, 1 un" });
    expect(view.itens[1].descricao).toBe("Vidro Temperado incolor 8mm");
    expect(view.itens[0].valor).toBe(view.itens[1].valor);
  });
});
