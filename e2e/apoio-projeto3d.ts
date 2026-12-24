import type { Page } from "@playwright/test";

export const TOKEN = "Zk3Pq8r2LmN5vXy7Tb1CdEfGhJ4sUwA6oIQ9RaBcDeF".slice(0, 43);

/** PNG 8x6 válido (cinza), usado como foto e como QR Code falsos. */
export const PNG_8X6 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGOomLYKK2IYSAkAJB5SgeawJhQAAAAASUVORK5CYII=",
  "base64",
);

export const ITENS_PUBLICOS = [
  { tipo: "ESQUADRIA", rotulo: "Janela de correr 2 folhas", folhas: 2, corPerfil: "Branco", vidro: "Temperado incolor 8mm", larguraCm: 150, alturaCm: 100, quantidade: 1 },
  { tipo: "VIDRO", rotulo: "Vidro Espelho 4mm", folhas: null, corPerfil: null, vidro: "Espelho 4mm", larguraCm: 60.5, alturaCm: 120, quantidade: 2 },
];

export const AMBIENTE_PUBLICO = { indiceItem: 0, x: 0.4, y: 0.55, largura: 0.3, rotacao: 5, giro: -10, larguraPx: 8, alturaPx: 6 };

function envelope(mensagem: string, dados: unknown, status = 200) {
  return { status, json: { sucesso: status < 400, mensagem, dados, erros: [] } };
}

/** Rotas públicas falsas. Guarda os pedidos (caminho e cabeçalhos) para conferir que nada autenticado sai. */
export async function simularPublico(page: Page, opcoes: { ambiente?: boolean; invalido?: boolean; itens?: unknown[] } = {}) {
  const pedidos: { caminho: string; cabecalhos: Record<string, string> }[] = [];
  await page.route("**/api/publico/projeto-3d/**", (r) => {
    const req = r.request();
    const caminho = new URL(req.url()).pathname;
    pedidos.push({ caminho, cabecalhos: req.headers() });
    if (opcoes.invalido) return r.fulfill(envelope("Link inválido ou expirado.", null, 404));
    if (caminho.endsWith("/foto")) return r.fulfill({ status: 200, contentType: "image/png", body: PNG_8X6 });
    return r.fulfill(
      envelope("Projeto 3D.", {
        empresa: "Arte Vidros",
        itens: opcoes.itens ?? ITENS_PUBLICOS,
        ambiente: opcoes.ambiente ? AMBIENTE_PUBLICO : null,
      }),
    );
  });
  return pedidos;
}

/** Rotas administrativas falsas do projeto 3D de um orçamento (qualquer id). */
export async function simularProjeto3d(page: Page, inicial: "NAO_CRIADO" | "VIGENTE" | "DESATIVADO" = "VIGENTE") {
  const estado = {
    estado: inicial as string,
    foto: null as { larguraPx: number; alturaPx: number } | null,
    posicao: null as unknown,
    puts: [] as { caminho: string; corpo: string }[],
    links: 0,
    renovacoes: 0,
    desativacoes: 0,
  };
  const url = () => `https://app.exemplo.com.br/3d/${TOKEN}`;
  await page.route("**/api/orcamentos/*/projeto-3d**", (r) => {
    const req = r.request();
    const caminho = new URL(req.url()).pathname;
    const m = req.method();
    if (caminho.endsWith("/qrcode")) return r.fulfill({ status: 200, contentType: "image/png", body: PNG_8X6 });
    if (caminho.endsWith("/foto")) {
      if (m === "GET") return r.fulfill({ status: 200, contentType: "image/png", body: PNG_8X6 });
      if (m === "PUT") {
        estado.puts.push({ caminho, corpo: "multipart" });
        estado.foto = { larguraPx: 8, alturaPx: 6 };
        estado.posicao = null;
        return r.fulfill(envelope("Foto salva.", estado.foto));
      }
      estado.foto = null;
      estado.posicao = null;
      return r.fulfill(envelope("Foto excluída.", null));
    }
    if (caminho.endsWith("/posicao")) {
      estado.puts.push({ caminho, corpo: req.postData() ?? "" });
      estado.posicao = req.postDataJSON();
      return r.fulfill(envelope("Posição salva.", null));
    }
    if (caminho.endsWith("/link")) {
      estado.links++;
      estado.estado = "VIGENTE";
      return r.fulfill(envelope("Link 3D criado.", { orcamentoId: 41, url: url(), criadoEm: "2026-12-23T10:00:00-03:00", vigente: true }, 201));
    }
    if (caminho.endsWith("/desativar")) {
      estado.desativacoes++;
      estado.estado = "DESATIVADO";
      return r.fulfill(envelope("Link 3D desativado.", null));
    }
    if (caminho.endsWith("/renovar")) {
      estado.renovacoes++;
      estado.estado = "VIGENTE";
      return r.fulfill(envelope("Novo link 3D criado.", { orcamentoId: 41, url: url(), criadoEm: "2026-12-23T11:00:00-03:00", vigente: true }, 201));
    }
    return r.fulfill(envelope("Projeto 3D.", { estado: estado.estado, url: estado.estado === "VIGENTE" ? url() : null, foto: estado.foto, posicao: estado.posicao }));
  });
  return estado;
}
