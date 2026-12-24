import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Projeto3dProposta from "@/components/proposta/Projeto3dProposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "../orcamento/apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

const URL_3D = `https://app.exemplo.com.br/3d/${"A".repeat(43)}`;
const PNG = "PNG";

type Estado = "NAO_CRIADO" | "VIGENTE" | "DESATIVADO";
function rotas(inicial: Estado) {
  const s = { estado: inicial };
  return [
    { metodo: "GET", caminho: /orcamentos\/41\/projeto-3d$/, responder: () => ({ status: 200, corpo: { dados: { estado: s.estado, url: s.estado === "VIGENTE" ? URL_3D : null, foto: null, posicao: null } } }) },
    { metodo: "POST", caminho: /projeto-3d\/link$/, responder: () => { s.estado = "VIGENTE"; return { status: 201, corpo: { mensagem: "Link 3D criado.", dados: { orcamentoId: 41, url: URL_3D, criadoEm: "2026-12-23T10:00:00-03:00", vigente: true } } }; } },
    { metodo: "GET", caminho: /projeto-3d\/qrcode$/, responder: () => ({ status: 200, corpo: {}, bruto: PNG, tipo: "image/png" }) },
    { metodo: "POST", caminho: /projeto-3d\/desativar$/, responder: () => { s.estado = "DESATIVADO"; return { status: 200, corpo: { mensagem: "Link 3D desativado." } }; } },
    { metodo: "POST", caminho: /projeto-3d\/renovar$/, responder: () => { s.estado = "VIGENTE"; return { status: 201, corpo: { mensagem: "Novo link 3D criado.", dados: { orcamentoId: 41, url: URL_3D, criadoEm: "2026-12-23T11:00:00-03:00", vigente: true } } }; } },
  ];
}

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:http://localhost/qr-1"), revokeObjectURL: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

describe("QR Code na proposta (CA-1, FR-002)", () => {
  it("link vigente: mostra o QR Code com 'Veja em 3D', autenticado e sem token na URL", async () => {
    const { pedidos } = servidorFalso({ rotas: rotas("VIGENTE") });
    render(<Projeto3dProposta orcamentoId={41} online referencia="41" />);
    const img = await screen.findByRole("img", { name: "QR Code: Veja em 3D" });
    expect(img).toHaveAttribute("src", "blob:http://localhost/qr-1");
    expect(screen.getByText("Veja em 3D")).toBeInTheDocument();
    expect(pedidos.some((p) => p.metodo === "POST")).toBe(false);
    const qr = pedidos.find((p) => p.caminho.endsWith("/qrcode"))!;
    expect(JSON.stringify(qr.cabecalhos)).toContain("Bearer jwt");
    expect(qr.caminho).not.toMatch(/jwt/);
  });

  it("link ainda não criado: cria na primeira vez em que a tela precisa e mostra o QR Code", async () => {
    const { pedidos } = servidorFalso({ rotas: rotas("NAO_CRIADO") });
    render(<Projeto3dProposta orcamentoId={41} online referencia="41" />);
    await screen.findByRole("img", { name: "QR Code: Veja em 3D" });
    expect(pedidos.filter((p) => p.metodo === "POST" && p.caminho.endsWith("/link"))).toHaveLength(1);
  });

  it("link desativado: não recria sozinho; avisa e oferece 'Gerar novo link'", async () => {
    const { pedidos } = servidorFalso({ rotas: rotas("DESATIVADO") });
    render(<Projeto3dProposta orcamentoId={41} online referencia="41" />);
    expect(await screen.findByText("O link 3D está desativado.")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "QR Code: Veja em 3D" })).not.toBeInTheDocument();
    expect(pedidos.some((p) => p.metodo === "POST")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Gerar novo link" }));
    expect(await screen.findByText("Novo link 3D criado.")).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "QR Code: Veja em 3D" })).toBeInTheDocument();
    expect(screen.getByText(/QR Code dos PDFs já enviados/)).toBeInTheDocument();
  });

  it("desativar pede confirmação, mostra a mensagem do servidor e o aviso sobre PDF guardado (FR-012)", async () => {
    const { pedidos } = servidorFalso({ rotas: rotas("VIGENTE") });
    render(<Projeto3dProposta orcamentoId={41} online referencia="41" />);
    await screen.findByRole("img", { name: "QR Code: Veja em 3D" });
    await userEvent.click(screen.getByRole("button", { name: "Desativar link 3D" }));
    expect(pedidos.some((p) => p.caminho.endsWith("/desativar"))).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(pedidos.some((p) => p.caminho.endsWith("/desativar"))).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Desativar link 3D" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar desativação" }));
    expect(await screen.findByText("Link 3D desativado.")).toBeInTheDocument();
    expect(screen.getByText("O link 3D está desativado.")).toBeInTheDocument();
    expect(screen.getByText(/QR Code dos PDFs já enviados/)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "QR Code: Veja em 3D" })).not.toBeInTheDocument();
  });

  it("aponta para a tela da foto do local", async () => {
    servidorFalso({ rotas: rotas("VIGENTE") });
    render(<Projeto3dProposta orcamentoId={41} online referencia="abc" />);
    expect(await screen.findByRole("link", { name: "Foto do local e posição da peça" })).toHaveAttribute("href", "/sistema/orcamentos/abc/projeto-3d");
  });

  it("sem conexão ou sem orçamento gravado, avisa e não chama a API", async () => {
    const { spy } = servidorFalso({ rotas: rotas("VIGENTE") });
    const a = render(<Projeto3dProposta orcamentoId={41} online={false} referencia="41" />);
    expect(screen.getByText("O QR Code 3D exige conexão.")).toBeInTheDocument();
    a.unmount();
    render(<Projeto3dProposta orcamentoId={null} online referencia="x" />);
    expect(screen.getByText("Sincronize o orçamento para gerar o QR Code 3D.")).toBeInTheDocument();
    await waitFor(() => expect(spy).not.toHaveBeenCalled());
  });

  it("falha do servidor mostra a mensagem geral", async () => {
    servidorFalso({ rotas: [{ metodo: "GET", caminho: /projeto-3d$/, responder: () => ({ status: 500, corpo: {} }) }] });
    render(<Projeto3dProposta orcamentoId={41} online referencia="41" />);
    expect(await screen.findByText("Não foi possível carregar o link 3D. Tente novamente.")).toBeInTheDocument();
  });
});
