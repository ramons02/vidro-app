import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PosicionarAmbiente from "@/components/projeto3d/PosicionarAmbiente";
import * as sessao from "@/lib/auth/sessao";
import * as foto from "@/lib/projeto3d/foto";
import * as webgl from "@/lib/projeto3d/webgl";
import { dto } from "../orcamento/apoio";
import { redeFalsa } from "./apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/projeto3d/Cena3d", () => ({
  default: (p: { item: { rotulo: string }; ambiente?: { posicao: { x: number; y: number }; onMover?: (x: number, y: number) => void } }) => (
    // Só a cena sobre a foto é a "cena"; a maquete do sistema (HU-33) tem o seu próprio teste.
    <div data-testid={p.ambiente ? "cena" : "cena-peca"} data-item={p.item.rotulo}>
      {p.ambiente && (
        <button type="button" onClick={() => p.ambiente?.onMover?.(0.25, 0.75)}>
          mover peça
        </button>
      )}
    </div>
  ),
}));

type Estado = { estado: string; url: string | null; foto: { larguraPx: number; alturaPx: number } | null; posicao: unknown };
const SEM_FOTO: Estado = { estado: "VIGENTE", url: "https://x/3d/A", foto: null, posicao: null };
const COM_FOTO: Estado = { ...SEM_FOTO, foto: { larguraPx: 1200, alturaPx: 900 } };

function rotas(estado: Estado, extra: Parameters<typeof redeFalsa>[0] = []) {
  const orc = dto({ idLocal: "x", status: "ENVIADO" });
  return redeFalsa([
    ...extra,
    { caminho: /orcamentos\/41$/, responder: () => ({ status: 200, corpo: { dados: orc } }) },
    { caminho: /orcamentos\/41\/projeto-3d$/, responder: () => ({ status: 200, corpo: { dados: estado } }) },
    { caminho: /projeto-3d\/foto$/, responder: () => ({ status: 200, corpo: {}, bruto: "JPG", tipo: "image/jpeg" }) },
  ]);
}

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(webgl, "temWebgl").mockReturnValue(true);
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:http://localhost/foto-1"), revokeObjectURL: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

const arquivo = (nome: string, tipo: string) => new File(["x"], nome, { type: tipo });

describe("foto do local (FR-008, FR-015)", () => {
  it("avisa que a foto aparece para quem tiver o link", async () => {
    rotas(SEM_FOTO);
    render(<PosicionarAmbiente referencia="41" />);
    expect(await screen.findByText("A foto aparece para quem tiver o link. Evite pessoas e documentos.")).toBeInTheDocument();
    expect(screen.getByLabelText("Foto do local")).toBeInTheDocument();
  });

  it("recusa tipo inválido no aparelho, sem chamar a API", async () => {
    const { pedidos } = rotas(SEM_FOTO);
    render(<PosicionarAmbiente referencia="41" />);
    const campo = await screen.findByLabelText("Foto do local");
    await userEvent.upload(campo, arquivo("a.gif", "image/gif"), { applyAccept: false });
    expect(await screen.findByText("Envie uma foto JPG ou PNG de até 2 MB.")).toBeInTheDocument();
    expect(pedidos.some((p) => p.metodo === "PUT")).toBe(false);
  });

  it("recusa foto que continua acima de 2 MB depois de reduzida", async () => {
    vi.spyOn(foto, "reduzirFoto").mockResolvedValue(new Blob([new Uint8Array(foto.LIMITE_BYTES + 1)], { type: "image/jpeg" }));
    const { pedidos } = rotas(SEM_FOTO);
    render(<PosicionarAmbiente referencia="41" />);
    await userEvent.upload(await screen.findByLabelText("Foto do local"), arquivo("a.jpg", "image/jpeg"));
    expect(await screen.findByText("Envie uma foto JPG ou PNG de até 2 MB.")).toBeInTheDocument();
    expect(pedidos.some((p) => p.metodo === "PUT")).toBe(false);
  });

  it("envia a foto reduzida em multipart e mostra a mensagem do servidor", async () => {
    vi.spyOn(foto, "reduzirFoto").mockResolvedValue(new Blob(["pequena"], { type: "image/jpeg" }));
    const { pedidos } = rotas(SEM_FOTO, [{ metodo: "PUT", caminho: /projeto-3d\/foto$/, responder: () => ({ status: 200, corpo: { mensagem: "Foto salva.", dados: { larguraPx: 1200, alturaPx: 900 } } }) }]);
    render(<PosicionarAmbiente referencia="41" />);
    await userEvent.upload(await screen.findByLabelText("Foto do local"), arquivo("a.jpg", "image/jpeg"));
    expect(await screen.findByText("Foto salva.")).toBeInTheDocument();
    const put = pedidos.find((p) => p.metodo === "PUT")!;
    expect(put.corpo).toBeInstanceOf(FormData);
    expect((put.corpo as FormData).get("arquivo")).toBeInstanceOf(File);
    expect(JSON.stringify(put.init?.headers)).not.toMatch(/content-type/i);
    expect(JSON.stringify(put.init?.headers)).toContain("Bearer jwt");
    expect(await screen.findByTestId("cena")).toBeInTheDocument();
  });

  it("mostra a mensagem do servidor quando recusa a foto (400)", async () => {
    vi.spyOn(foto, "reduzirFoto").mockResolvedValue(new Blob(["x"], { type: "image/jpeg" }));
    rotas(SEM_FOTO, [{ metodo: "PUT", caminho: /projeto-3d\/foto$/, responder: () => ({ status: 400, corpo: { mensagem: "Envie uma foto JPG ou PNG de até 2 MB." } }) }]);
    render(<PosicionarAmbiente referencia="41" />);
    await userEvent.upload(await screen.findByLabelText("Foto do local"), arquivo("a.jpg", "image/jpeg"));
    expect(await screen.findByText("Envie uma foto JPG ou PNG de até 2 MB.")).toBeInTheDocument();
  });

  it("excluir a foto pede confirmação e usa DELETE", async () => {
    const { pedidos } = rotas(COM_FOTO, [{ metodo: "DELETE", caminho: /projeto-3d\/foto$/, responder: () => ({ status: 200, corpo: { mensagem: "Foto excluída." } }) }]);
    render(<PosicionarAmbiente referencia="41" />);
    await userEvent.click(await screen.findByRole("button", { name: "Excluir foto" }));
    expect(pedidos.some((p) => p.metodo === "DELETE")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    expect(await screen.findByText("Foto excluída.")).toBeInTheDocument();
    expect(screen.getByLabelText("Foto do local")).toBeInTheDocument();
  });
});

describe("posição da peça (FR-010)", () => {
  it("escolhe o item, ajusta e salva com o identificador do item no servidor", async () => {
    const { pedidos } = rotas(COM_FOTO, [{ metodo: "PUT", caminho: /projeto-3d\/posicao$/, responder: () => ({ status: 200, corpo: { mensagem: "Posição salva." } }) }]);
    render(<PosicionarAmbiente referencia="41" />);
    const cena = await screen.findByTestId("cena");
    expect(screen.getByRole("combobox", { name: "Item" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "mover peça" }));
    const rotacao = screen.getByLabelText("Rotação") as HTMLInputElement;
    rotacao.focus();
    await userEvent.type(rotacao, "{arrowright}{arrowright}");
    await userEvent.click(screen.getByRole("button", { name: "Salvar posição" }));
    expect(await screen.findByText("Posição salva.")).toBeInTheDocument();
    const put = pedidos.find((p) => p.caminho.endsWith("/posicao"))!;
    expect(put.corpo).toMatchObject({ itemId: expect.any(Number), x: 0.25, y: 0.75 });
    expect(cena).toBeInTheDocument();
    const c = put.corpo as Record<string, number>;
    expect(c.largura).toBeGreaterThan(0);
    expect(c.rotacao).toBeGreaterThanOrEqual(-45);
    expect(c.giro).toBe(0);
  });

  it("mostra a mensagem do servidor quando recusa a posição (orçamento recusado)", async () => {
    rotas(COM_FOTO, [{ metodo: "PUT", caminho: /projeto-3d\/posicao$/, responder: () => ({ status: 409, corpo: { mensagem: "Orçamento recusado não pode ser alterado." } }) }]);
    render(<PosicionarAmbiente referencia="41" />);
    await userEvent.click(await screen.findByRole("button", { name: "Salvar posição" }));
    expect(await screen.findByText("Orçamento recusado não pode ser alterado.")).toBeInTheDocument();
  });

  it("restaura a posição já salva, com o item certo", async () => {
    const orc = dto({ idLocal: "x", status: "ENVIADO" });
    const id = orc.itens[0].id;
    rotas({ ...COM_FOTO, posicao: { itemId: id, x: 0.3, y: 0.4, largura: 0.5, rotacao: 10, giro: -20 } });
    render(<PosicionarAmbiente referencia="41" />);
    await waitFor(() => expect(screen.getByLabelText("Rotação")).toHaveValue("10"));
    expect(screen.getByLabelText("Giro lateral")).toHaveValue("-20");
  });
});

describe("conexão", () => {
  it("sem conexão avisa e não chama a API", async () => {
    const { spy } = rotas(SEM_FOTO);
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    try {
      render(<PosicionarAmbiente referencia="41" />);
      expect(await screen.findByText("A foto e a posição da peça exigem conexão.")).toBeInTheDocument();
      expect(spy).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
    }
  });
});
