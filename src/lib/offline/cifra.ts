/**
 * Cifra da base local do aparelho (HU-32, FR-016, D10): AES-GCM com WebCrypto e chave não extraível.
 * A chave nasce no aparelho, fica em um banco IndexedDB próprio (`vidro-chave`) e é apagada ao sair. Protege contra cópia do arquivo
 * do banco local e contra leitura fora do app; não protege contra código da própria origem (por isso a limpeza ao sair e por inatividade).
 */
export const NOME_BANCO_CHAVE = "vidro-chave";
const ARMAZEM_CHAVE = "chave";
const ID_CHAVE = "atual";

/** Registro cifrado: o `v` marca o formato e separa o que já está protegido do que veio da base antiga. */
export type Envelope = { v: 1; iv: Uint8Array<ArrayBuffer>; dados: ArrayBuffer };

let chave: Promise<CryptoKey> | null = null;

export function cifraDisponivel(): boolean {
  return typeof indexedDB !== "undefined" && typeof crypto !== "undefined" && !!crypto.subtle;
}

export function ehEnvelope(x: unknown): x is Envelope {
  const e = x as Partial<Envelope> | null;
  return (
    !!e &&
    typeof e === "object" &&
    e.v === 1 &&
    ArrayBuffer.isView(e.iv) &&
    Object.prototype.toString.call(e.dados) === "[object ArrayBuffer]"
  );
}

function abrirBancoChave(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(NOME_BANCO_CHAVE, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(ARMAZEM_CHAVE);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
    req.onblocked = () => erro(new Error("bloqueado"));
  });
}

async function carregarOuCriar(): Promise<CryptoKey> {
  const b = await abrirBancoChave();
  try {
    const existente = await new Promise<CryptoKey | undefined>((ok, erro) => {
      const q = b.transaction(ARMAZEM_CHAVE, "readonly").objectStore(ARMAZEM_CHAVE).get(ID_CHAVE);
      q.onsuccess = () => ok(q.result as CryptoKey | undefined);
      q.onerror = () => erro(q.error);
    });
    if (existente) return existente;
    const nova = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const tx = b.transaction(ARMAZEM_CHAVE, "readwrite");
    tx.objectStore(ARMAZEM_CHAVE).put(nova, ID_CHAVE);
    await new Promise<void>((ok, erro) => {
      tx.oncomplete = () => ok();
      tx.onerror = () => erro(tx.error);
      tx.onabort = () => erro(tx.error);
    });
    return nova;
  } finally {
    b.close();
  }
}

function obterChave(): Promise<CryptoKey> {
  if (!chave) {
    chave = carregarOuCriar().catch((e) => {
      chave = null;
      throw e;
    });
  }
  return chave;
}

export async function cifrar(valor: unknown): Promise<Envelope> {
  const k = await obterChave();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const claro = new TextEncoder().encode(JSON.stringify(valor ?? null));
  const dados = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, claro);
  return { v: 1, iv, dados };
}

/** Falha (rejeita) se o registro foi adulterado ou se a chave é outra. */
export async function decifrar<T>(e: Envelope): Promise<T> {
  const k = await obterChave();
  const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: e.iv }, k, e.dados);
  return JSON.parse(new TextDecoder().decode(claro)) as T;
}

/** Esquece a chave da memória e apaga o banco dela: o que sobrar cifrado fica ilegível. */
export async function descartarChave(): Promise<void> {
  chave = null;
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((ok) => {
    const req = indexedDB.deleteDatabase(NOME_BANCO_CHAVE);
    req.onsuccess = () => ok();
    req.onerror = () => ok();
    req.onblocked = () => ok();
  });
}

/** Uso em testes. */
export function reiniciarCifraParaTeste() {
  chave = null;
}
