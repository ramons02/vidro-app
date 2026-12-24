import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CamposOrcamento, { type DadosCampos } from "@/components/orcamento/CamposOrcamento";
import ResumoFiscal from "@/components/orcamento/ResumoFiscal";
import SolicitarNotaRemota from "@/components/orcamento/SolicitarNotaRemota";
import * as sessao from "@/lib/auth/sessao";
import * as entrega from "@/lib/entregarArquivo";
import type { ClienteLocal } from "@/lib/offline/clientes";
import * as api from "@/lib/orcamentos/api";
import { avisoDaNota, MSG_NF, notaTravada, solicitarAoEscolherCliente, solicitarEfetivo, tipoDocumentoDe } from "@/lib/orcamentos/notaFiscal";
import { novoRascunho } from "@/lib/orcamentos/local";
import { pedidoDe } from "@/lib/orcamentos/pedido";
import { doServidor } from "@/lib/orcamentos/servidor";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { dto } from "./orcamento/apoio";

const ITEM = { idLocal: "i1", tipo: "VIDRO" as const, materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" };

const CLIENTES: ClienteLocal[] = [
  { id: 1, nome: "Empresa PJ", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null, tipoDocumento: "CNPJ" },
  { id: 2, nome: "Maria PF", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null, tipoDocumento: "CPF" },
  { id: 3, nome: "Sem Documento", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null, tipoDocumento: null },
];

function rascunho(extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  return {
    idLocal: "00000000-0000-4000-8000-000000000001",
    status: "RASCUNHO",
    clienteId: 2,
    clienteNome: "Maria PF",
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

describe("regras da marcação de nota (HU-29)", () => {
  it("novo orçamento sem cliente nasce desmarcado; escolher cliente marca (CA-1, CA-3)", () => {
    expect(solicitarAoEscolherCliente(null)).toBe(false);
    expect(solicitarAoEscolherCliente(2)).toBe(true);
    expect(novoRascunho({ clienteId: null, clienteNome: "", descricao: "", percentualInstalacao: "15", validadeDias: "15", item: { materialId: null, larguraCm: "", alturaCm: "", quantidade: "1" } }).solicitarNf).toBeUndefined();
  });

  it("CNPJ fica marcado e travado, mesmo se o rascunho disser o contrário (CA-2)", () => {
    expect(tipoDocumentoDe(1, CLIENTES)).toBe("CNPJ");
    expect(notaTravada("CNPJ")).toBe(true);
    expect(solicitarEfetivo(false, "CNPJ")).toBe(true);
    expect(solicitarEfetivo(false, "CPF")).toBe(false);
    expect(tipoDocumentoDe(null, CLIENTES)).toBeNull();
  });

  it("avisos: alerta de PJ no CNPJ e da contadora ao desmarcar nos demais (CA-2, CA-4)", () => {
    expect(avisoDaNota(true, "CNPJ")).toBe(MSG_NF.alertaPj);
    expect(avisoDaNota(false, "CPF")).toBe(MSG_NF.avisoContadora);
    expect(avisoDaNota(false, null)).toBe("");
    expect(avisoDaNota(true, "CPF")).toBe("");
  });

  it("o pedido leva solicitarNf só quando o rascunho tem o valor", () => {
    expect(pedidoDe(rascunho())).not.toHaveProperty("solicitarNf");
    expect(pedidoDe(rascunho({ solicitarNf: false }))).toMatchObject({ solicitarNf: false });
    expect(pedidoDe(rascunho({ solicitarNf: true }))).toMatchObject({ solicitarNf: true });
  });

  it("orçamento aberto do servidor traz a marcação", () => {
    expect(doServidor(dto({ solicitarNf: true })).solicitarNf).toBe(true);
    expect(doServidor(dto()).solicitarNf).toBe(false);
  });
});

describe("campo no editor", () => {
  function Caso({ clienteId, solicitarNf, desabilitado = false, onAlterar }: { clienteId: number | null; solicitarNf: boolean; desabilitado?: boolean; onAlterar: (p: Partial<DadosCampos>) => void }) {
    const d: DadosCampos = { clienteId, descricao: "", percentualInstalacao: "15", validadeDias: "15", desconto: "", formaPagamento: null, solicitarNf };
    return <CamposOrcamento dados={d} erros={{}} clientes={CLIENTES} clienteNome="" clienteInativo={false} desabilitado={desabilitado} onAlterar={onAlterar} onSair={() => {}} />;
  }

  it("sem cliente: desmarcado; ao escolher o cliente, o rascunho recebe solicitarNf verdadeiro", async () => {
    const u = userEvent.setup();
    const alterar = vi.fn();
    render(<Caso clienteId={null} solicitarNf={false} onAlterar={alterar} />);
    expect(screen.getByLabelText(MSG_NF.rotulo)).not.toBeChecked();
    await u.selectOptions(screen.getByLabelText("Cliente"), "2");
    expect(alterar).toHaveBeenCalledWith(expect.objectContaining({ clienteId: 2, solicitarNf: true }));
  });

  it("cliente CNPJ: marcado, travado e com o alerta de PJ", () => {
    render(<Caso clienteId={1} solicitarNf={false} onAlterar={() => {}} />);
    const campo = screen.getByLabelText(MSG_NF.rotulo);
    expect(campo).toBeChecked();
    expect(campo).toBeDisabled();
    expect(screen.getByText(MSG_NF.alertaPj)).toBeInTheDocument();
  });

  it("cliente CPF: desmarcar mostra o aviso da contadora e aceita a escolha", async () => {
    const u = userEvent.setup();
    const alterar = vi.fn();
    const { rerender } = render(<Caso clienteId={2} solicitarNf onAlterar={alterar} />);
    expect(screen.queryByText(MSG_NF.avisoContadora)).not.toBeInTheDocument();
    await u.click(screen.getByLabelText(MSG_NF.rotulo));
    expect(alterar).toHaveBeenCalledWith({ solicitarNf: false });
    rerender(<Caso clienteId={2} solicitarNf={false} onAlterar={alterar} />);
    expect(screen.getByText(MSG_NF.avisoContadora)).toBeInTheDocument();
  });
});

describe("pedido de nota em orçamento já enviado ou aprovado", () => {
  it("grava pela API, mostra a mensagem e volta ao valor anterior se falhar", async () => {
    const u = userEvent.setup();
    const registrar = vi.spyOn(api, "registrarNota").mockResolvedValueOnce({ ok: true, dados: null, mensagem: "Solicitação de nota salva." });
    render(<SolicitarNotaRemota idServidor={9} inicial tipoDocumento="CPF" />);
    await u.click(screen.getByLabelText(MSG_NF.rotulo));
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(9, false));
    expect(await screen.findByText("Solicitação de nota salva.")).toBeInTheDocument();
    expect(screen.getByLabelText(MSG_NF.rotulo)).not.toBeChecked();
    registrar.mockResolvedValueOnce({ ok: false, tipo: "recusada", mensagem: MSG_NF.alertaPj, erros: [] });
    await u.click(screen.getByLabelText(MSG_NF.rotulo));
    expect(await screen.findByRole("alert")).toHaveTextContent(MSG_NF.alertaPj);
    expect(screen.getByLabelText(MSG_NF.rotulo)).not.toBeChecked();
  });

  it("sem conexão o campo fica desabilitado", () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<SolicitarNotaRemota idServidor={9} inicial tipoDocumento="CPF" />);
    expect(screen.getByLabelText(MSG_NF.rotulo)).toBeDisabled();
    expect(screen.getByText(MSG_NF.semConexao)).toBeInTheDocument();
  });
});

describe("botão do resumo fiscal", () => {
  it("só aparece no orçamento aprovado", async () => {
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "ENVIADO" }), mensagem: "" });
    render(<ResumoFiscal idServidor={5} />);
    await waitFor(() => expect(api.buscarOrcamento).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Gerar resumo para emissão fiscal" })).not.toBeInTheDocument();
  });

  it("lista o que falta e não entrega arquivo", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "APROVADO" }), mensagem: "" });
    vi.spyOn(api, "baixarResumoFiscal").mockResolvedValue({
      ok: false,
      tipo: "pendencias",
      mensagem: "Complete os dados antes de gerar o resumo.",
      pendencias: ["Informe o CPF ou CNPJ do cliente.", "Informe a data de conclusão da obra."],
    });
    const entregar = vi.spyOn(entrega, "entregarArquivo").mockResolvedValue("ok");
    render(<ResumoFiscal idServidor={5} />);
    await u.click(await screen.findByRole("button", { name: "Gerar resumo para emissão fiscal" }));
    expect(await screen.findByText("Informe o CPF ou CNPJ do cliente.")).toBeInTheDocument();
    expect(screen.getByText("Informe a data de conclusão da obra.")).toBeInTheDocument();
    expect(entregar).not.toHaveBeenCalled();
  });

  it("entrega o PDF para compartilhar ou baixar quando está completo", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "APROVADO" }), mensagem: "" });
    const blob = new Blob(["%PDF-"], { type: "application/pdf" });
    vi.spyOn(api, "baixarResumoFiscal").mockResolvedValue({ ok: true, blob, nome: "resumo-fiscal-0001.pdf" });
    const entregar = vi.spyOn(entrega, "entregarArquivo").mockResolvedValue("ok");
    render(<ResumoFiscal idServidor={5} />);
    await u.click(await screen.findByRole("button", { name: "Gerar resumo para emissão fiscal" }));
    await waitFor(() => expect(entregar).toHaveBeenCalledWith(blob, "resumo-fiscal-0001.pdf", true));
    expect(await screen.findByText("Resumo gerado.")).toBeInTheDocument();
  });

  it("sem conexão o botão fica desabilitado", async () => {
    vi.spyOn(api, "buscarOrcamento").mockResolvedValue({ ok: true, dados: dto({ status: "APROVADO" }), mensagem: "" });
    const { rerender } = render(<ResumoFiscal idServidor={5} />);
    await screen.findByRole("button", { name: "Gerar resumo para emissão fiscal" });
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    window.dispatchEvent(new Event("offline"));
    rerender(<ResumoFiscal idServidor={5} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Gerar resumo para emissão fiscal" })).toBeDisabled());
  });
});
