import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CamposOrcamento, { type DadosCampos } from "@/components/orcamento/CamposOrcamento";
import DataConclusao from "@/components/orcamento/DataConclusao";
import ResumoOrcamento from "@/components/orcamento/ResumoOrcamento";
import PropostaFolha from "@/components/proposta/PropostaFolha";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/orcamentos/api";
import { calcularOrcamento, MSG_DESCONTO } from "@/lib/orcamentos/calculo";
import { pedidoDe } from "@/lib/orcamentos/pedido";
import { montarResumo } from "@/lib/orcamentos/resumo";
import { doServidor } from "@/lib/orcamentos/servidor";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { deApi, type PropostaView } from "@/lib/propostas/tipos";
import { dto } from "./orcamento/apoio";

const ITEM = { idLocal: "i1", tipo: "VIDRO" as const, materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" };

function rascunho(extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  return {
    idLocal: "00000000-0000-4000-8000-000000000001",
    status: "RASCUNHO",
    clienteId: 12,
    clienteNome: "Maria",
    descricao: "Box",
    percentualInstalacao: "15",
    validadeDias: "15",
    itens: [ITEM],
    sincronizado: false,
    ultimaAlteracao: "2026-12-23T10:00:00-03:00",
    ...extra,
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("desconto e forma de pagamento no pedido (HU-30)", () => {
  it("manda desconto 0.00 e forma nula quando nada foi informado (campo ausente seria mantido pela API)", () => {
    expect(pedidoDe(rascunho())).toMatchObject({ desconto: "0.00", formaPagamento: null });
  });

  it("converte o desconto digitado em texto decimal com ponto", () => {
    expect(pedidoDe(rascunho({ desconto: "100,5", formaPagamento: "PIX" }))).toMatchObject({ desconto: "100.50", formaPagamento: "PIX" });
  });

  it("não envia desconto negativo nem com mais de 2 casas", () => {
    expect(pedidoDe(rascunho({ desconto: "-1" }))).toBeNull();
    expect(pedidoDe(rascunho({ desconto: "1,234" }))).toBeNull();
  });

  it("não carrega valor calculado no pedido", () => {
    const p = pedidoDe(rascunho({ desconto: "10" }));
    expect(JSON.stringify(p)).not.toContain("valorTotal");
  });
});

describe("resumo com desconto no aparelho (CA-6, CA-7)", () => {
  const precoDe = () => "380.00";
  it("recalcula o total com R$ 100,00 de desconto", () => {
    const r = montarResumo([ITEM], "15", precoDe, null, "100");
    expect(r.descontoErro).toBeNull();
    expect(r.totais.desconto).toBe("100.00");
    expect(r.totais.total).toBe("896.36");
    expect(r.completo).toBe(true);
  });

  it("recusa desconto maior que itens mais instalação e mantém o total sem desconto", () => {
    const r = montarResumo([ITEM], "15", precoDe, null, "996,37");
    expect(r.descontoErro).toBe(MSG_DESCONTO);
    expect(r.totais.total).toBe("996.36");
    expect(r.completo).toBe(false);
  });

  it("aceita desconto igual ao subtotal, com total zero", () => {
    const r = montarResumo([ITEM], "15", precoDe, null, "996,36");
    expect(r.descontoErro).toBeNull();
    expect(r.totais.total).toBe("0.00");
  });

  it("itens que reduzem o subtotal deixam o desconto antigo inválido", () => {
    const r = montarResumo([{ ...ITEM, larguraCm: "10,0" }], "15", precoDe, null, "500");
    expect(r.descontoErro).toBe(MSG_DESCONTO);
  });
});

describe("tela do orçamento", () => {
  it("o resumo mostra Desconto só quando maior que zero", () => {
    const com = calcularOrcamento([{ area: "2.2800", valor: "866.40" }], "15.00", "100.00");
    const { rerender } = render(<ResumoOrcamento totais={com} percentual="15.00" />);
    expect(screen.getByText("Desconto")).toBeInTheDocument();
    expect(screen.getByText("- R$ 100,00")).toBeInTheDocument();
    rerender(<ResumoOrcamento totais={calcularOrcamento([{ area: "2.2800", valor: "866.40" }], "15.00")} percentual="15.00" />);
    expect(screen.queryByText("Desconto")).not.toBeInTheDocument();
  });

  it("os campos de desconto e forma de pagamento alteram o rascunho e ficam desabilitados fora do Rascunho", async () => {
    const u = userEvent.setup();
    const alterar = vi.fn();
    function Caso({ desabilitado }: { desabilitado: boolean }) {
      const [d] = useState<DadosCampos>({ clienteId: null, descricao: "", percentualInstalacao: "15", validadeDias: "15", desconto: "", formaPagamento: null });
      return <CamposOrcamento dados={d} erros={{ desconto: "O desconto deve ficar entre R$ 0,00 e o valor do orçamento." }} clientes={[]} clienteNome="" clienteInativo={false} desabilitado={desabilitado} onAlterar={alterar} onSair={() => {}} />;
    }
    const { rerender } = render(<Caso desabilitado={false} />);
    await u.type(screen.getByLabelText("Desconto (R$)"), "5");
    expect(alterar).toHaveBeenCalledWith({ desconto: "5" });
    await u.selectOptions(screen.getByLabelText("Forma de pagamento"), "CARTAO_CREDITO");
    expect(alterar).toHaveBeenCalledWith({ formaPagamento: "CARTAO_CREDITO" });
    expect(screen.getByText("O desconto deve ficar entre R$ 0,00 e o valor do orçamento.")).toBeInTheDocument();
    rerender(<Caso desabilitado />);
    expect(screen.getByLabelText("Desconto (R$)")).toBeDisabled();
    expect(screen.getByLabelText("Forma de pagamento")).toBeDisabled();
  });

  it("orçamento aberto do servidor traz desconto e forma para o rascunho", () => {
    const o = doServidor(dto({ desconto: "100.00", formaPagamento: "BOLETO", valorTotal: "896.36" }));
    expect(o.desconto).toBe("100,00");
    expect(o.formaPagamento).toBe("BOLETO");
    expect(doServidor(dto()).desconto).toBe("");
  });
});

describe("proposta com desconto (CA-6, CA-8)", () => {
  const base: PropostaView = {
    numeroFormatado: "#0148",
    status: "ENVIADO",
    validadeTexto: "válida por 15 dias",
    clienteNome: "Maria",
    descricao: "Box",
    itens: [{ posicao: 1, descricao: "Vidro", detalhe: "120 x 190 cm", valor: "866.40" }],
    valorItens: "866.40",
    percentualInstalacao: "15.00",
    valorInstalacao: "129.96",
    desconto: "0.00",
    formaPagamento: null,
    valorTotal: "996.36",
  };

  it("mostra Desconto, total líquido e Forma de pagamento", () => {
    render(<PropostaFolha proposta={{ ...base, desconto: "100.00", formaPagamento: "PIX", valorTotal: "896.36" }} />);
    expect(screen.getByText("Desconto")).toBeInTheDocument();
    expect(screen.getByText("- R$ 100,00")).toBeInTheDocument();
    expect(screen.getByText("R$ 896,36")).toBeInTheDocument();
    expect(screen.getByText(/Forma de pagamento:/)).toBeInTheDocument();
    expect(screen.getByText("Pix", { exact: false })).toBeInTheDocument();
  });

  it("sem desconto nem forma, nenhuma das duas linhas aparece", () => {
    render(<PropostaFolha proposta={base} />);
    expect(screen.queryByText("Desconto")).not.toBeInTheDocument();
    expect(screen.queryByText(/Forma de pagamento/)).not.toBeInTheDocument();
  });

  it("proposta de API antiga, sem os campos, vira desconto zero e sem forma", () => {
    const v = deApi({
      numeroFormatado: "#0001",
      status: "ENVIADO",
      emitidaEm: "2026-12-23",
      validade: { dias: 15, validoAte: null, texto: "x" },
      cliente: { nome: "M" },
      descricao: "d",
      itens: [],
      valorItens: "1.00",
      instalacao: { percentual: "0.00", valor: "0.00" },
      valorTotal: "1.00",
    });
    expect(v.desconto).toBe("0.00");
    expect(v.formaPagamento).toBeNull();
  });
});

describe("data de conclusão (CA-9, CA-10)", () => {
  it("não aparece em orçamento que não está aprovado", async () => {
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "ENVIADO" }), mensagem: "" });
    render(<DataConclusao idServidor={41} />);
    await waitFor(() => expect(api.buscarOrcamento).toHaveBeenCalled());
    expect(screen.queryByLabelText("Data de conclusão da obra")).not.toBeInTheDocument();
  });

  it("grava a data de um aprovado e mostra a mensagem da API", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "APROVADO", dataConclusao: null }), mensagem: "" });
    const reg = vi.spyOn(api, "registrarConclusao").mockResolvedValue({ ok: true, dados: null, mensagem: "Data de conclusão salva." });
    render(<DataConclusao idServidor={41} />);
    const campo = await screen.findByLabelText("Data de conclusão da obra");
    await u.type(campo, "2020-01-15");
    await u.click(screen.getByRole("button", { name: "Salvar data" }));
    await waitFor(() => expect(reg).toHaveBeenCalledWith(41, "2020-01-15"));
    expect(await screen.findByText("Data de conclusão salva.")).toBeInTheDocument();
  });

  it("mostra a recusa da API para data fora da faixa", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "APROVADO", dataConclusao: "2026-12-01" }), mensagem: "" });
    vi.spyOn(api, "registrarConclusao").mockResolvedValue({ ok: false, tipo: "validacao", mensagem: "Informe uma data entre a aprovação e hoje.", erros: [] });
    render(<DataConclusao idServidor={41} />);
    expect(await screen.findByLabelText("Data de conclusão da obra")).toHaveValue("2026-12-01");
    await u.click(screen.getByRole("button", { name: "Salvar data" }));
    expect(await screen.findByText("Informe uma data entre a aprovação e hoje.")).toBeInTheDocument();
  });

  it("sem conexão avisa e não consulta", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const b = vi.spyOn(api, "buscarOrcamento");
    render(<DataConclusao idServidor={41} />);
    expect(b).not.toHaveBeenCalled();
  });
});
