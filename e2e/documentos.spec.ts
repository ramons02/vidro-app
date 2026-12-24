import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk, simularSessao } from "./apoio";

test.setTimeout(90_000);

const CAMPOS = ["contratada", "contratante", "objeto", "valor", "entrada", "restante", "entrada_percentual", "prazo_dias_uteis", "garantia_meses", "numero_orcamento", "data"];
const centavos = (n: number) => Math.round(n * 100);

type Recibo = { id: number; numero: number; valor: number; referencia: string; dataRecebimento: string; ativo: boolean };

/** API falsa de contratos e recibos: o estado vive aqui e as regras (soma limitada, contrato vigente) seguem as do servidor. */
async function simularDocumentos(page: Page, extra: { telefone?: string | null } = {}) {
  const telefone = extra.telefone === undefined ? "5531999990000" : extra.telefone;
  const estado = {
    modelo: { id: 1, versao: 1, titulo: "Contrato de prestação de serviços", texto: "1. Objeto: janela de 4 folhas.\n2. Valor: {{valor}}", entradaPercentual: 50, prazoDiasUteis: 15, garantiaMeses: 12, exemplo: true, camposPermitidos: CAMPOS },
    contrato: null as null | Record<string, unknown>,
    posts: [] as Record<string, unknown>[],
    puts: [] as Record<string, unknown>[],
    reciboPosts: [] as Record<string, unknown>[],
    pdfs: [] as string[],
    recibos: [] as Recibo[],
    proximo: 9,
  };
  const total = 4600;
  const soma = () => estado.recibos.filter((r) => r.ativo).reduce((s, r) => s + centavos(r.valor), 0) / 100;
  const reciboDto = (r: Recibo) => ({ ...r, orcamentoId: 144, numeroOrcamento: "0144", clienteNome: "Cliente Exemplo", whatsappCliente: telefone });

  await page.route("**/api/orcamentos?**", (rota) =>
    rota.fulfill(respostaOk("ok", { itens: [{ id: 144, numero: 144, numeroFormatado: "#0144", status: "APROVADO", clienteNome: "Cliente Exemplo" }], total: 1 })),
  );
  await page.route("**/api/contratos/**", async (rota) => {
    const req = rota.request();
    const p = new URL(req.url()).pathname;
    if (p.endsWith("/modelo") && req.method() === "GET") return rota.fulfill(respostaOk("ok", estado.modelo));
    if (p.endsWith("/modelo") && req.method() === "PUT") {
      const c = req.postDataJSON();
      estado.puts.push(c);
      estado.modelo = { ...estado.modelo, ...c, versao: estado.modelo.versao + 1, exemplo: false };
      return rota.fulfill(respostaOk("Modelo salvo. Os próximos contratos usarão o texto novo.", estado.modelo));
    }
    if (p.endsWith("/pdf")) {
      estado.pdfs.push(p);
      return rota.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4 contrato", headers: { "Content-Disposition": 'attachment; filename="contrato-orcamento-0144.pdf"' } });
    }
    if (p.endsWith("/orcamento/144")) {
      return estado.contrato ? rota.fulfill(respostaOk("ok", estado.contrato)) : rota.fulfill(respostaErro(404, "Ainda não há contrato para este orçamento."));
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  await page.route("**/api/contratos", async (rota) => {
    const c = rota.request().postDataJSON();
    estado.posts.push(c);
    const entrada = Math.round((total * c.entradaPercentual) / 100 * 100) / 100;
    estado.contrato = {
      id: 5, orcamentoId: 144, numeroOrcamento: "0144", contratada: "Arte Vidros", contratante: "Cliente Exemplo", contratanteComplemento: c.contratanteComplemento ?? null,
      titulo: estado.modelo.titulo, texto: estado.modelo.texto.replace("{{valor}}", "R$ 4.600,00"), valorTotal: total, entradaPercentual: c.entradaPercentual,
      valorEntrada: entrada, valorRestante: total - entrada, prazoDiasUteis: c.prazoDiasUteis, garantiaMeses: c.garantiaMeses, emitidoEm: "2026-12-23", whatsappCliente: telefone,
    };
    return rota.fulfill(respostaOk("Contrato gerado.", estado.contrato, 201));
  });
  await page.route("**/api/recibos/**", async (rota) => {
    const req = rota.request();
    const p = new URL(req.url()).pathname;
    if (p.endsWith("/orcamento/144")) {
      const ativos = estado.recibos.filter((r) => r.ativo);
      const sugerido = ativos.length === 0 ? (estado.contrato ? Number(estado.contrato.valorEntrada) : total / 2) : total - soma();
      return rota.fulfill(respostaOk("ok", { recibos: estado.recibos.map(reciboDto), valorTotal: total, somaRecibos: soma(), saldoSemRecibo: total - soma(), valorSugerido: sugerido }));
    }
    const t = /\/(\d+)\/toggle-status$/.exec(p);
    if (t) {
      const r = estado.recibos.find((x) => x.id === Number(t[1]))!;
      r.ativo = !r.ativo;
      return rota.fulfill(respostaOk("ok", null));
    }
    if (p.endsWith("/pdf")) {
      estado.pdfs.push(p);
      return rota.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4 recibo" });
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  await page.route("**/api/recibos", async (rota) => {
    const c = rota.request().postDataJSON();
    estado.reciboPosts.push(c);
    if (centavos(soma()) + centavos(Number(c.valor)) > centavos(total)) return rota.fulfill(respostaErro(422, "A soma dos recibos não pode passar do valor do orçamento."));
    const r: Recibo = { id: estado.proximo++, numero: estado.recibos.length + 1, valor: Number(c.valor), referencia: c.referencia, dataRecebimento: c.dataRecebimento, ativo: true };
    estado.recibos.push(r);
    return rota.fulfill(respostaOk("Recibo gerado.", reciboDto(r), 201));
  });
  await page.context().route("https://wa.me/**", (rota) => rota.fulfill({ status: 200, contentType: "text/html", body: "<p>WhatsApp</p>" }));
  return estado;
}

for (const largura of [320, 390, 820, 1280]) {
  test(`contratos e recibos em ${largura} px: gerar, PDF, envio e modelo sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularSessao(page);
    const api = await simularDocumentos(page);
    await entrarEAbrirModulo(page, /^Contratos e recibos/, "Contratos e recibos");

    // CA-1: escolher o orçamento aprovado e gerar o contrato com a entrada alterada
    await page.getByLabel("Orçamento aprovado").selectOption("144");
    await expect(page.getByLabel("Entrada (%)")).toHaveValue("50");
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Entrada (%)").fill("30");
    await page.getByLabel("Complemento da contratante (opcional)").fill("Rua das Flores, 100, Bairro Centro, documento 000.000.000-00 e um complemento bem longo para testar a quebra");
    await page.getByRole("button", { name: "Gerar contrato" }).click();
    await expect(page.getByText("Contrato gerado.")).toBeVisible();
    await expect(page.getByText(/1\. Objeto: janela de 4 folhas\./)).toBeVisible();
    expect(api.posts[0]).toMatchObject({ orcamentoId: 144, entradaPercentual: 30, prazoDiasUteis: 15, garantiaMeses: 12 });
    await expect(page.getByText("R$ 1.380,00").first()).toBeVisible();
    await conferirSemRolagemHorizontal(page);

    // CA-3: PDF baixado
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Gerar PDF" }).click();
    expect((await download).suggestedFilename()).toBe("contrato-orcamento-0144.pdf");

    // CA-4: sem compartilhamento de arquivo no desktop, baixa o PDF e abre a conversa pelo link
    const popup = page.waitForEvent("popup");
    const download2 = page.waitForEvent("download");
    await page.getByRole("button", { name: "Enviar por WhatsApp" }).click();
    await download2;
    const aba = await popup;
    await aba.waitForURL(/wa\.me\/5531999990000\?text=/);

    // CA-2: aba Recibo, valor sugerido com a entrada do contrato
    await page.getByRole("tab", { name: "Recibo" }).click();
    await expect(page.getByLabel("Valor (R$)")).toHaveValue("1380,00");
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Valor (R$)").fill("9000,00");
    await page.getByRole("button", { name: "Gerar recibo" }).click();
    await expect(page.getByText("A soma dos recibos não pode passar do valor do orçamento.")).toBeVisible();
    await page.getByLabel("Valor (R$)").fill("1380,00");
    await page.getByRole("button", { name: "Gerar recibo" }).click();
    await expect(page.getByText("Recibo gerado.")).toBeVisible();
    await expect(page.getByText(/Recibo nº 1/).first()).toBeVisible();
    expect(api.reciboPosts[1]).toMatchObject({ orcamentoId: 144, valor: "1380.00" });
    await conferirSemRolagemHorizontal(page);

    const dr = page.waitForEvent("download");
    await page.getByRole("button", { name: "Gerar PDF" }).first().click();
    await dr;

    // FR-007: cancelar e reativar
    await page.getByRole("button", { name: "Cancelar recibo" }).click();
    await expect(page.getByText("Cancelado", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Reativar recibo" }).click();
    await expect(page.getByRole("button", { name: "Cancelar recibo" })).toBeVisible();

    // CA-5: editar o modelo
    await page.getByRole("tab", { name: "Contrato" }).click();
    await page.getByRole("button", { name: "Editar modelo" }).click();
    await expect(page.getByText("Modelo de exemplo. Revise as cláusulas antes de usar.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Texto das cláusulas").fill("Objeto {{objeto}} e {{xyz}}");
    await page.getByRole("button", { name: "Salvar modelo" }).click();
    await expect(page.getByText("Campo desconhecido: {{xyz}}.")).toBeVisible();
    await page.getByLabel("Texto das cláusulas").fill("Cláusula nova: {{objeto}}");
    await page.getByRole("button", { name: "Salvar modelo" }).click();
    await expect(page.getByText("Modelo salvo. Os próximos contratos usarão o texto novo.")).toBeVisible();
    expect(api.puts[0]).toMatchObject({ texto: "Cláusula nova: {{objeto}}" });
    await expect(page.getByText(/1\. Objeto: janela de 4 folhas\./)).toBeVisible();
    await conferirSemRolagemHorizontal(page);
  });
}

test("cliente sem telefone: baixa o PDF e avisa; sem conexão desabilita as ações", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularSessao(page);
  await simularDocumentos(page, { telefone: null });
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await page.getByRole("link", { name: "Mais" }).click();
  await page.getByRole("link", { name: /^Contratos e recibos/ }).click();
  await page.getByLabel("Orçamento aprovado").selectOption("144");
  await page.getByRole("button", { name: "Gerar contrato" }).click();
  await expect(page.getByText("Contrato gerado.")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Enviar por WhatsApp" }).click();
  await download;
  await expect(page.getByText("Cliente sem telefone cadastrado. Anexe o PDF manualmente.")).toBeVisible();

  await context.setOffline(true);
  await expect(page.getByText("Sem conexão. Contratos e recibos exigem conexão.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gerar PDF" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Enviar por WhatsApp" })).toBeDisabled();
});
