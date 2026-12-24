/** Leitura crua do IndexedDB, como quem copia o arquivo do banco: devolve tudo em texto para procurar sentinelas. */
export async function despejarBanco(nome: string): Promise<string> {
  const banco = await new Promise<IDBDatabase | null>((ok) => {
    const r = indexedDB.open(nome);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
  });
  if (!banco) return "";
  const partes: string[] = [];
  for (const armazem of [...banco.objectStoreNames]) {
    const store = banco.transaction(armazem, "readonly").objectStore(armazem);
    const [chaves, valores] = await Promise.all([
      new Promise<IDBValidKey[]>((ok) => {
        const q = store.getAllKeys();
        q.onsuccess = () => ok(q.result);
      }),
      new Promise<unknown[]>((ok) => {
        const q = store.getAll();
        q.onsuccess = () => ok(q.result);
      }),
    ]);
    partes.push(armazem, JSON.stringify(chaves), texto(valores));
  }
  banco.close();
  return partes.join("\n");
}

function texto(v: unknown): string {
  if (v instanceof ArrayBuffer) return new TextDecoder("latin1").decode(v);
  if (ArrayBuffer.isView(v)) return new TextDecoder("latin1").decode(v as Uint8Array);
  if (Array.isArray(v)) return v.map(texto).join("|");
  if (v && typeof v === "object" && !("algorithm" in (v as object))) {
    return Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => `${k}=${texto(x)}`)
      .join("|");
  }
  return String(v);
}

export async function bancosExistentes(): Promise<string[]> {
  return ((await indexedDB.databases?.()) ?? []).map((b) => b.name ?? "");
}
