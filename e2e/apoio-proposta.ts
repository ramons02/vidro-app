import type { Page } from "@playwright/test";
import { simularProjeto3d } from "./apoio-projeto3d";
import { abrirNovoOrcamento, criarOrcamento, entrar, simularOrcamentos } from "./apoio-orcamento";

export const URL_WHATSAPP = "https://wa.me/5531988221010?text=Ol%C3%A1%2C%20Maria";

function ok(mensagem: string, dados: unknown) {
  return { status: 200, json: { sucesso: true, mensagem, dados, erros: [] } };
}

const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
export const ASSINATURA_RESUMO = { assinadoEmTexto: "23/12/2026 10:20", assinadoPor: "Maria Fernandes", codigoVerificacao: "3F9A-12BC-77D0-A1E4" };
export const ASSINATURA_FALSA = { ...ASSINATURA_RESUMO, assinadoEm: "2026-12-23T10:20:00-03:00", imagemPng: PNG_1X1 };

/** Proposta do orçamento de um item de vidro (120 x 190 cm a R$ 380,00 o m2) com instalação de 15%. */
export function propostaFalsa(status: string, validoAte: string | null = null) {
  return {
    numeroFormatado: "#0001",
    status,
    emitidaEm: "2026-12-23",
    validade: { dias: 15, validoAte, texto: validoAte ? "válida até 07/01/2027" : "válida por 15 dias a partir do envio" },
    cliente: { nome: "Maria Fernandes" },
    descricao: "Box de banheiro",
    itens: [{ posicao: 1, descricao: "Vidro Temperado incolor 8mm", detalhe: "120,0 x 190,0 cm, 1 un", valor: "866.40" }],
    valorItens: "866.40",
    instalacao: { percentual: "15.00", valor: "129.96" },
    valorTotal: "996.36",
    assinatura: null,
  };
}

/** Acrescenta à API falsa de orçamentos as rotas da proposta; devolve o que o app pediu. */
export async function simularProposta(page: Page) {
  const estado = { envios: 0, pdfs: 0, assinaturas: 0, status: "RASCUNHO", assinada: false };
  await page.route("**/api/orcamentos/*/proposta", (r) => {
    const p = propostaFalsa(estado.status, estado.status === "RASCUNHO" ? null : "2027-01-07");
    if (estado.assinada) p.assinatura = ASSINATURA_RESUMO as never;
    return r.fulfill(ok("Proposta encontrada.", p));
  });
  await page.route("**/api/orcamentos/*/assinatura", (r) => {
    if (r.request().method() === "POST") {
      estado.assinaturas++;
      estado.assinada = true;
      return r.fulfill({ status: 201, json: { sucesso: true, mensagem: "Proposta assinada.", dados: ASSINATURA_FALSA, erros: [] } });
    }
    return estado.assinada
      ? r.fulfill(ok("Assinatura encontrada.", ASSINATURA_FALSA))
      : r.fulfill({ status: 404, json: { sucesso: false, mensagem: "Proposta ainda não assinada.", dados: null, erros: [] } });
  });
  await page.route("**/api/orcamentos/*/aprovar", (r) => {
    estado.status = "APROVADO";
    return r.fulfill(ok("Orçamento aprovado.", { status: "APROVADO" }));
  });
  await page.route("**/api/orcamentos/*/proposta.pdf", (r) => {
    estado.pdfs++;
    return r.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4\n%%EOF" });
  });
  await page.route("**/api/orcamentos/*/enviar", (r) => {
    estado.envios++;
    estado.status = "ENVIADO";
    return r.fulfill(
      ok("Proposta pronta para envio.", {
        status: "ENVIADO",
        enviadoEm: "2026-12-23T10:15:00-03:00",
        validoAte: "2027-01-07",
        linkPublico: "https://app.exemplo.com.br/api/publico/propostas/TOKEN",
        mensagem: "Olá, Maria!",
        urlWhatsapp: URL_WHATSAPP,
      }),
    );
  });
  await simularProjeto3d(page);
  await page.context().route("https://wa.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>WhatsApp</p>" }));
  return estado;
}

/** Orçamento com um item de vidro, já gravado no servidor falso, aberto na tela da proposta. */
export async function abrirProposta(page: Page) {
  const api = await simularOrcamentos(page);
  const proposta = await simularProposta(page);
  await entrar(page);
  await abrirNovoOrcamento(page);
  await criarOrcamento(page);
  await page.getByLabel("Largura (cm)").fill("120");
  await page.getByLabel("Altura (cm)").fill("190");
  await page.getByLabel("Vidro", { exact: true }).selectOption({ label: "Temperado incolor 8mm" });
  await page.getByText("#0001").waitFor();
  await page.getByRole("link", { name: "Ver proposta" }).click();
  await page.getByText("Proposta comercial #0001").waitFor();
  return { api, proposta };
}
