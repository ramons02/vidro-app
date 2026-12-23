import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FormularioLinha from "@/components/linhas/FormularioLinha";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/linhas/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";

const LINHA: LinhaAluminio = {
  id: 3,
  nome: "Suprema 25",
  precoMetro: "38.00",
  trespasseCm: "3.0",
  descontoAlturaCm: "4.0",
  ativo: true,
  dataHoraCriacao: "2026-12-23T10:00:00-03:00",
  dataHoraAtualizacao: "2026-12-23T10:00:00-03:00",
};

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

const campos = {
  nome: () => screen.getByLabelText("Nome da linha"),
  preco: () => screen.getByLabelText("Preço por metro (R$)"),
  tres: () => screen.getByLabelText("Trespasse entre folhas (cm)"),
  desc: () => screen.getByLabelText("Desconto na altura da folha (cm)"),
};
const salvar = (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole("button", { name: "Salvar" }));

function montar(extra: Partial<React.ComponentProps<typeof FormularioLinha>> = {}) {
  const props = { existentes: [], onSalvo: vi.fn(), onCancelar: vi.fn(), ...extra };
  render(<FormularioLinha {...props} />);
  return props;
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("FormularioLinha", () => {
  it("campos vazios mostram as mensagens e não chamam a API (CA-3)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarLinha");
    montar();
    await salvar(u);
    expect(screen.getByText("Informe o nome da linha.")).toBeInTheDocument();
    expect(screen.getByText("Informe um preço maior que zero.")).toBeInTheDocument();
    expect(screen.getByText("Informe o trespasse.")).toBeInTheDocument();
    expect(screen.getByText("Informe o desconto.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("recusa valor negativo em trespasse e desconto com as mensagens literais (CA-3, SC-002)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarLinha");
    montar();
    await u.type(campos.nome(), "Gold 30");
    await u.type(campos.preco(), "40");
    await u.type(campos.tres(), "-1");
    await u.type(campos.desc(), "-0,5");
    await salvar(u);
    expect(screen.getByText("O trespasse não pode ser negativo.")).toBeInTheDocument();
    expect(screen.getByText("O desconto não pode ser negativo.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("recusa preço zero e acima do limite; aceita trespasse e desconto zero", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarLinha").mockResolvedValue(ok(LINHA, "Linha cadastrada."));
    montar();
    await u.type(campos.nome(), "Gold 30");
    await u.type(campos.preco(), "0");
    await u.type(campos.tres(), "0");
    await u.type(campos.desc(), "0");
    await salvar(u);
    expect(screen.getByText("Informe um preço maior que zero.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
    await u.clear(campos.preco());
    await u.type(campos.preco(), "100000");
    await salvar(u);
    expect(screen.getByText("Valor fora do limite permitido.")).toBeInTheDocument();
    await u.clear(campos.preco());
    await u.type(campos.preco(), "99999,99");
    await salvar(u);
    await waitFor(() =>
      expect(criar).toHaveBeenCalledWith({ nome: "Gold 30", precoMetro: "99999.99", trespasseCm: "0.0", descontoAlturaCm: "0.0" }),
    );
  });

  it("não deixa digitar casas a mais e abre o teclado decimal", async () => {
    const u = userEvent.setup();
    montar();
    await u.type(campos.preco(), "38,123");
    expect(campos.preco()).toHaveValue("38,12");
    await u.type(campos.tres(), "3,55");
    expect(campos.tres()).toHaveValue("3,5");
    expect(campos.tres()).toHaveAttribute("inputmode", "decimal");
    expect(campos.preco()).toHaveAttribute("inputmode", "decimal");
  });

  it("aceita vírgula e ponto na digitação e envia texto decimal com ponto (CA-2)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarLinha").mockResolvedValue(ok(LINHA, "Linha cadastrada."));
    const props = montar();
    await u.type(campos.nome(), "Suprema 25");
    await u.type(campos.preco(), "38");
    await u.type(campos.tres(), "3.5");
    await u.type(campos.desc(), "4,5");
    await salvar(u);
    await waitFor(() =>
      expect(criar).toHaveBeenCalledWith({ nome: "Suprema 25", precoMetro: "38.00", trespasseCm: "3.5", descontoAlturaCm: "4.5" }),
    );
    expect(props.onSalvo).toHaveBeenCalledWith(LINHA, "Linha cadastrada.");
  });

  it("duplo toque em Salvar envia uma única vez e o botão fica desabilitado (FR-014)", async () => {
    const u = userEvent.setup();
    let liberar: (r: api.Resultado<LinhaAluminio>) => void = () => {};
    const criar = vi.spyOn(api, "criarLinha").mockReturnValue(new Promise((res) => (liberar = res)));
    montar();
    await u.type(campos.nome(), "Suprema 25");
    await u.type(campos.preco(), "38");
    await u.type(campos.tres(), "3");
    await u.type(campos.desc(), "4");
    await u.dblClick(screen.getByRole("button", { name: "Salvar" }));
    expect(criar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    liberar(ok(LINHA));
  });

  it("edição mostra os valores com vírgula e envia os novos (CA-4)", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarLinha").mockResolvedValue(ok({ ...LINHA, descontoAlturaCm: "4.5" }, "Linha atualizada."));
    montar({ linha: LINHA });
    expect(campos.preco()).toHaveValue("38,00");
    expect(campos.tres()).toHaveValue("3,0");
    await u.clear(campos.desc());
    await u.type(campos.desc(), "4,5");
    await salvar(u);
    await waitFor(() =>
      expect(editar).toHaveBeenCalledWith(3, { nome: "Suprema 25", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.5" }),
    );
  });

  it("nome repetido: mensagem da API e, se a linha está inativa, a sugestão de reativar", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "criarLinha").mockResolvedValue({
      ok: false,
      tipo: "recusada",
      mensagem: "Já existe uma linha com esse nome.",
      erros: [{ campo: "nome", mensagem: "Já existe uma linha com esse nome." }],
    });
    montar({ existentes: [{ ...LINHA, ativo: false }] });
    await u.type(campos.nome(), " SUPREMA 25 ");
    await u.type(campos.preco(), "38");
    await u.type(campos.tres(), "3");
    await u.type(campos.desc(), "4");
    await salvar(u);
    expect(await screen.findByText(/Já existe uma linha com esse nome\. Ela está inativa/)).toBeInTheDocument();
  });

  it("nome repetido de linha ativa usa só a mensagem literal", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "criarLinha").mockResolvedValue({
      ok: false,
      tipo: "recusada",
      mensagem: "Já existe uma linha com esse nome.",
      erros: [],
    });
    montar({ existentes: [LINHA] });
    await u.type(campos.nome(), "Suprema 25");
    await u.type(campos.preco(), "38");
    await u.type(campos.tres(), "3");
    await u.type(campos.desc(), "4");
    await salvar(u);
    expect(await screen.findByText("Já existe uma linha com esse nome.")).toBeInTheDocument();
  });

  it("sem conexão avisa e mantém o que foi digitado", async () => {
    const u = userEvent.setup();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const criar = vi.spyOn(api, "criarLinha");
    montar();
    await u.type(campos.nome(), "Suprema 25");
    await u.type(campos.preco(), "38");
    await u.type(campos.tres(), "3");
    await u.type(campos.desc(), "4");
    await salvar(u);
    expect(screen.getByText("Sem conexão. Conecte-se para alterar as linhas.")).toBeInTheDocument();
    expect(campos.nome()).toHaveValue("Suprema 25");
    expect(criar).not.toHaveBeenCalled();
  });
});
