/*
 * Service worker do app (HU-22, FR-001, FR-017, FR-021).
 * - Guarda o essencial para abrir sem conexão: as telas do sistema e os arquivos estáticos do app.
 * - Nunca guarda respostas da API (/api), nem a página pública do 3D (/3d, HU-28), nem as telas de usuários, de financeiro, de estoque, de lista de compras, de contratos e recibos, de dados da vidraçaria e de privacidade (HU-32).
 * - Uma nova versão fica esperando e é ativada na próxima abertura do app; a base local (IndexedDB) não é tocada aqui.
 */
/* v2 (HU-32, D11): descarta o que a v1 guardou. */
const VERSAO = "v2";
const CACHE_TELAS = "vidro-telas-" + VERSAO;
const CACHE_ESTATICOS = "vidro-estaticos-" + VERSAO;

const TELAS = [
  "/sistema",
  "/sistema/mais",
  "/sistema/calculadora",
  "/sistema/clientes",
  "/sistema/orcamentos",
  "/sistema/orcamentos/novo",
  "/sistema/materiais",
  "/sistema/linhas-aluminio",
  "/sistema/tipologias",
  "/sistema/agenda",
];
const ESTATICOS = ["/manifest.webmanifest", "/logo.png", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png"];
/** Telas que nunca entram no cache (FR-017). */
const SEM_CACHE = [/^\/api(\/|$)/, /^\/3d(\/|$)/, /^\/sistema\/usuarios(\/|$)/, /^\/sistema\/financeiro(\/|$)/, /^\/sistema\/estoque(\/|$)/, /^\/sistema\/compras(\/|$)/, /^\/sistema\/documentos(\/|$)/, /^\/sistema\/vidracaria(\/|$)/, /^\/sistema\/privacidade(\/|$)/, /^\/sonda\.txt$/, /^\/sw\.js$/];

function semCache(caminho) {
  return SEM_CACHE.some((r) => r.test(caminho));
}

async function guardar(nome, requisicao, resposta) {
  if (!resposta || !resposta.ok || resposta.type === "opaque") return;
  const cache = await caches.open(nome);
  await cache.put(requisicao, resposta);
}

/** Arquivos do app citados no HTML de uma tela: guardados junto, para a tela abrir sem conexão. */
async function guardarEstaticosDe(html) {
  const achados = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || []);
  await Promise.all(
    [...achados].map(async (caminho) => {
      try {
        const r = await fetch(caminho);
        await guardar(CACHE_ESTATICOS, caminho, r);
      } catch {
        // Sem rede agora: o arquivo entra no cache na primeira vez que a tela o pedir.
      }
    }),
  );
}

async function preCache() {
  await Promise.all(
    TELAS.map(async (caminho) => {
      try {
        const r = await fetch(caminho, { credentials: "same-origin" });
        if (!r.ok) return;
        const copia = r.clone();
        await guardar(CACHE_TELAS, caminho, r);
        await guardarEstaticosDe(await copia.text());
      } catch {
        // A tela entra no cache na primeira visita.
      }
    }),
  );
  await Promise.all(
    ESTATICOS.map(async (caminho) => {
      try {
        await guardar(CACHE_ESTATICOS, caminho, await fetch(caminho));
      } catch {
        // Idem.
      }
    }),
  );
}

async function limparAntigos() {
  const nomes = await caches.keys();
  await Promise.all(nomes.filter((n) => n.startsWith("vidro-") && n !== CACHE_TELAS && n !== CACHE_ESTATICOS).map((n) => caches.delete(n)));
}

async function primeiroCache(requisicao) {
  const guardado = await caches.match(requisicao);
  if (guardado) return guardado;
  const resposta = await fetch(requisicao);
  await guardar(CACHE_ESTATICOS, requisicao, resposta.clone());
  return resposta;
}

/** Tela: rede primeiro (traz sempre a versão nova) e, sem conexão, a última que foi guardada. */
async function redeDepoisCache(requisicao) {
  try {
    const resposta = await fetch(requisicao);
    await guardar(CACHE_TELAS, requisicao, resposta.clone());
    return resposta;
  } catch (erro) {
    const guardado = await caches.match(requisicao, { ignoreSearch: false });
    if (guardado) return guardado;
    if (requisicao.mode === "navigate") {
      // Tela que ainda não foi visitada: abre o início do sistema, que carrega o app e a base local.
      const inicio = await caches.match("/sistema");
      if (inicio) return inicio;
    }
    throw erro;
  }
}

self.addEventListener("install", (evento) => {
  // Sem skipWaiting: a nova versão só passa a valer na próxima abertura, sem interromper o que está em uso (FR-021).
  evento.waitUntil(preCache());
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(limparAntigos().then(() => self.clients.claim()));
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (semCache(url.pathname)) return;
  if (url.pathname.startsWith("/_next/static/") || ESTATICOS.includes(url.pathname)) {
    evento.respondWith(primeiroCache(req));
    return;
  }
  if (url.pathname.startsWith("/sistema")) {
    evento.respondWith(redeDepoisCache(req));
  }
});
