import { useSyncExternalStore } from "react";
import { cifraDisponivel, cifrar, decifrar, descartarChave, ehEnvelope, reiniciarCifraParaTeste } from "./cifra";

/**
 * Base local do aparelho (HU-22, FR-003): banco IndexedDB `vidro-offline`, com um espelho em memória para que as
 * telas leiam de forma síncrona. Toda gravação entra no espelho na hora e segue para o IndexedDB em ordem.
 * Nunca guarda senha, hash, token de renovação, usuários nem financeiro (FR-017).
 */
export const NOME_BANCO = "vidro-offline";
export const VERSAO_BANCO = 1;

export const ARMAZENS = [
  "meta",
  "clientes",
  "materiais",
  "linhas",
  "tipologias",
  "cores",
  "orcamentos",
  "listaOrcamentos",
  "fila",
  "descartadas",
  "resumoInicio",
] as const;
export type NomeArmazem = (typeof ARMAZENS)[number];

/**
 * Armazéns com dado pessoal (HU-32, FR-016): cada registro é gravado cifrado (AES-GCM, chave não extraível). Os demais (preços,
 * linhas, tipologias, cores e `meta`) não identificam pessoa e ficam em claro.
 */
export const ARMAZENS_CIFRADOS: readonly NomeArmazem[] = ["clientes", "orcamentos", "listaOrcamentos", "fila", "descartadas", "resumoInicio"];
/** Na migração da base antiga (em claro), a fila é preservada e regravada cifrada; as cópias são descartadas e baixadas de novo (D10). */
const PRESERVAR_NA_MIGRACAO: readonly NomeArmazem[] = ["fila", "descartadas"];

export const MSG_SEM_ESPACO = "Sem espaço no aparelho. Libere espaço para continuar offline.";

/** Chaves do armazenamento provisório das HUs anteriores: lidas uma vez e passadas para o banco. */
const LEGADO: Record<string, [NomeArmazem, string]> = {
  "vidro-offline:clientes": ["clientes", "lista"],
  "vidro-offline:materiais": ["materiais", "lista"],
  "vidro-offline:linhas": ["linhas", "lista"],
  "vidro-offline:tipologias": ["tipologias", "lista"],
  "vidro-offline:cores": ["cores", "lista"],
  "vidro-offline:orcamentos": ["orcamentos", "lista"],
  "vidro-offline:lista-orcamentos": ["listaOrcamentos", "lista"],
};

const CHAVE_PENDENTES = "av_rascunhos_pendentes";

let espelho = new Map<NomeArmazem, Map<string, unknown>>();
let banco: IDBDatabase | null = null;
let preparacao: Promise<void> | null = null;
let escritas: Promise<void> = Promise.resolve();
let semEspaco = false;
let indisponivel = false;
let versao = 0;
const ouvintes = new Set<() => void>();
let canal: BroadcastChannel | null = null;

function armazem(nome: NomeArmazem): Map<string, unknown> {
  let m = espelho.get(nome);
  if (!m) {
    m = new Map();
    espelho.set(nome, m);
  }
  return m;
}

function notificar() {
  versao += 1;
  ouvintes.forEach((o) => o());
}

function assinar(o: () => void) {
  ouvintes.add(o);
  return () => {
    ouvintes.delete(o);
  };
}

/** Muda a cada alteração da base local: as telas leem de novo quando o valor muda. */
export function useVersaoLocal(): number {
  return useSyncExternalStore(assinar, () => versao, () => 0);
}

export function assinarBaseLocal(o: () => void): () => void {
  return assinar(o);
}

function legadoDe(nome: NomeArmazem, chave: string): string | null {
  for (const [k, [a, c]] of Object.entries(LEGADO)) if (a === nome && c === chave) return k;
  return null;
}

function localStorageSeguro(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function ehQuota(e: unknown): boolean {
  const n = (e as { name?: string } | null)?.name;
  return n === "QuotaExceededError" || n === "QUOTA_EXCEEDED_ERR";
}

function marcarEspaco(esgotado: boolean) {
  if (semEspaco === esgotado) return;
  semEspaco = esgotado;
  notificar();
}

/** Verdadeiro quando o aparelho recusou a última gravação por falta de espaço (FR, caso de borda). */
export function espacoEsgotado(): boolean {
  return semEspaco;
}

export function baseIndisponivel(): boolean {
  return indisponivel;
}

function aguardar<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((ok, erro) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

function concluida(tx: IDBTransaction): Promise<void> {
  return new Promise((ok, erro) => {
    tx.oncomplete = () => ok();
    tx.onerror = () => erro(tx.error);
    tx.onabort = () => erro(tx.error);
  });
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(NOME_BANCO, VERSAO_BANCO);
    req.onupgradeneeded = () => {
      const b = req.result;
      for (const a of ARMAZENS) if (!b.objectStoreNames.contains(a)) b.createObjectStore(a);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
    req.onblocked = () => erro(new Error("bloqueado"));
  });
}

async function lerArmazemDoBanco(b: IDBDatabase, nome: NomeArmazem): Promise<Map<string, unknown>> {
  const tx = b.transaction(nome, "readonly");
  const store = tx.objectStore(nome);
  const [chaves, valores] = await Promise.all([aguardar(store.getAllKeys()), aguardar(store.getAll())]);
  const m = new Map<string, unknown>();
  if (!ARMAZENS_CIFRADOS.includes(nome)) {
    chaves.forEach((c, i) => m.set(String(c), valores[i]));
    return m;
  }
  for (let i = 0; i < chaves.length; i++) {
    const k = String(chaves[i]);
    const bruto = valores[i];
    if (ehEnvelope(bruto)) {
      try {
        if (!cifraDisponivel()) throw new Error("sem cifra");
        m.set(k, await decifrar<unknown>(bruto));
      } catch {
        // Adulterado ou de outra chave: ilegível, então sai da base em vez de derrubar o app.
        removerDoBanco(nome, k);
      }
    } else if (PRESERVAR_NA_MIGRACAO.includes(nome) && cifraDisponivel()) {
      m.set(k, bruto);
      regravarCifrado(nome, k, bruto);
    } else {
      removerDoBanco(nome, k);
    }
  }
  return m;
}

function removerDoBanco(nome: NomeArmazem, chave: string) {
  gravarNoBanco(async (b) => {
    const tx = b.transaction(nome, "readwrite");
    tx.objectStore(nome).delete(chave);
    await concluida(tx);
  }, nome);
}

function regravarCifrado(nome: NomeArmazem, chave: string, valor: unknown) {
  gravarNoBanco((b) => colocar(b, nome, chave, valor), nome);
}

/** Grava um registro: cifrado nos armazéns com dado pessoal. Sem WebCrypto, esses armazéns ficam só em memória. */
async function colocar(b: IDBDatabase, nome: NomeArmazem, chave: string, valor: unknown) {
  let gravar: unknown = valor;
  if (ARMAZENS_CIFRADOS.includes(nome)) {
    if (!cifraDisponivel()) return;
    gravar = await cifrar(valor);
  }
  const tx = b.transaction(nome, "readwrite");
  tx.objectStore(nome).put(gravar, chave);
  await concluida(tx);
}

function escutarOutrasAbas() {
  if (canal || typeof BroadcastChannel === "undefined") return;
  canal = new BroadcastChannel(NOME_BANCO);
  canal.onmessage = (ev: MessageEvent<{ armazem: NomeArmazem }>) => {
    const nome = ev.data?.armazem;
    if (!banco || !nome || !ARMAZENS.includes(nome)) return;
    void lerArmazemDoBanco(banco, nome)
      .then((m) => {
        espelho.set(nome, m);
        notificar();
      })
      .catch(() => undefined);
  };
}

/**
 * Abre o banco e carrega tudo para o espelho. Chamar uma vez ao abrir o app, antes de ler a base local.
 * Sem IndexedDB (ou com erro), segue só em memória.
 */
export function prepararBaseLocal(): Promise<void> {
  if (preparacao) return preparacao;
  preparacao = (async () => {
    if (typeof indexedDB === "undefined") {
      indisponivel = true;
      return;
    }
    try {
      banco = await abrir();
      banco.onversionchange = () => {
        banco?.close();
        banco = null;
      };
      const novo = new Map<NomeArmazem, Map<string, unknown>>();
      for (const a of ARMAZENS) novo.set(a, await lerArmazemDoBanco(banco, a));
      // O que foi gravado em memória antes da carga (por exemplo, a identificação do aparelho) tem prioridade.
      const antes = espelho;
      espelho = novo;
      for (const a of ARMAZENS) {
        for (const [k, v] of antes.get(a) ?? []) {
          armazem(a).set(k, v);
          gravarNoBanco((b) => colocar(b, a, k, v), a);
        }
      }
      escutarOutrasAbas();
      void pedirPersistencia();
    } catch {
      indisponivel = true;
      banco = null;
    }
    notificar();
  })();
  return preparacao;
}

/** Pede ao navegador que não apague a base local por falta de espaço (FR-003). */
export async function pedirPersistencia(): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    // Sem suporte: segue sem a garantia.
  }
  return false;
}

function gravarNoBanco(op: (b: IDBDatabase) => Promise<void>, nome: NomeArmazem) {
  escritas = escritas.then(async () => {
    if (!banco) return;
    try {
      await op(banco);
      marcarEspaco(false);
      canal?.postMessage({ armazem: nome });
    } catch (e) {
      if (ehQuota(e)) marcarEspaco(true);
    }
  });
}

/** Espera as gravações em andamento terminarem (uso em testes e antes de limpar). */
export function aguardarGravacoes(): Promise<void> {
  return escritas;
}

function adotarLegado(nome: NomeArmazem, chave: string): unknown {
  const k = legadoDe(nome, chave);
  const ls = k ? localStorageSeguro() : null;
  if (!k || !ls) return undefined;
  try {
    const bruto = ls.getItem(k);
    if (bruto === null) return undefined;
    const valor = JSON.parse(bruto) as unknown;
    ls.removeItem(k);
    armazem(nome).set(chave, valor);
    gravarNoBanco((b) => colocar(b, nome, chave, valor), nome);
    return valor;
  } catch {
    return undefined;
  }
}

/** Cópia do que está guardado: quem lê pode alterar o resultado sem mexer na base. */
export function lerItem<T>(nome: NomeArmazem, chave: string): T | null {
  const m = armazem(nome);
  if (m.has(chave)) return copiar((m.get(chave) as T) ?? null);
  const antigo = adotarLegado(nome, chave);
  return antigo === undefined ? null : copiar(antigo as T);
}

function copiar<T>(v: T): T {
  return v === null || typeof v !== "object" ? v : structuredClone(v);
}

export function gravarItem(nome: NomeArmazem, chave: string, valor: unknown) {
  valor = copiar(valor);
  armazem(nome).set(chave, valor);
  const k = legadoDe(nome, chave);
  if (k) localStorageSeguro()?.removeItem(k);
  gravarNoBanco((b) => colocar(b, nome, chave, valor), nome);
  notificar();
}

export function removerItem(nome: NomeArmazem, chave: string) {
  armazem(nome).delete(chave);
  gravarNoBanco(async (b) => {
    const tx = b.transaction(nome, "readwrite");
    tx.objectStore(nome).delete(chave);
    await concluida(tx);
  }, nome);
  notificar();
}

export function listarItens<T>(nome: NomeArmazem): T[] {
  return [...armazem(nome).values()].map(copiar) as T[];
}

/** Identificação estável deste aparelho, gerada no primeiro uso (data-model: armazém `meta`). */
export function dispositivoId(): string {
  const atual = lerItem<string>("meta", "dispositivoId");
  if (atual) return atual;
  const novo = novoUuid();
  gravarItem("meta", "dispositivoId", novo);
  return novo;
}

export function novoUuid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-4${hex(3)}-8${hex(3)}-${hex(12)}`;
}

/**
 * Esvazia a base local (ao sair, FR-017). Só a identificação do aparelho permanece, porque não é dado de usuário
 * nem de cliente e mantém os avisos de conflito coerentes por aparelho.
 */
export async function limparBaseLocal(): Promise<void> {
  // Se a limpeza vier antes de o banco abrir (por exemplo, ao abrir o app depois de 30 dias sem uso), espera a abertura:
  // sem isso nada seria apagado e a carga inicial traria os dados de volta.
  await prepararBaseLocal();
  const id = lerItem<string>("meta", "dispositivoId");
  espelho = new Map();
  if (id) armazem("meta").set("dispositivoId", id);
  const ls = localStorageSeguro();
  for (const k of Object.keys(LEGADO)) ls?.removeItem(k);
  ls?.removeItem(CHAVE_PENDENTES);
  escritas = escritas.then(async () => {
    if (!banco) return;
    try {
      const tx = banco.transaction([...ARMAZENS], "readwrite");
      for (const a of ARMAZENS) {
        const s = tx.objectStore(a);
        s.clear();
        if (a === "meta" && id) s.put(id, "dispositivoId");
      }
      await concluida(tx);
      for (const a of ARMAZENS) canal?.postMessage({ armazem: a });
    } catch {
      // Sem como limpar agora: o espelho já está vazio e a próxima abertura repete a limpeza pela sessão encerrada.
    }
    // Sem a chave, qualquer resto cifrado fica ilegível (HU-32, FR-017).
    await descartarChave();
  });
  await escritas;
  marcarEspaco(false);
  notificar();
}

/** Uso em testes: volta ao estado inicial, sem banco aberto. */
export async function reiniciarBaseLocalParaTeste(): Promise<void> {
  await escritas.catch(() => undefined);
  banco?.close();
  banco = null;
  canal?.close();
  canal = null;
  espelho = new Map();
  preparacao = null;
  escritas = Promise.resolve();
  semEspaco = false;
  indisponivel = false;
  versao = 0;
  ouvintes.clear();
  reiniciarCifraParaTeste();
}
