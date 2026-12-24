import { limparBaseLocal } from "@/lib/offline/db";

/**
 * Dados no aparelho (HU-32, FR-016 e FR-017): o que é apagado ao sair, ao trocar de usuário e depois de 30 dias sem uso.
 * Nada aqui guarda dado pessoal: só a data do último uso e o id do usuário dono da base.
 */
export const DIAS_SEM_USO = 30;
const CHAVE_ULTIMO_USO = "av_ultimo_uso";
const CHAVE_DONO_DA_BASE = "av_base_usuario";
/** Chaves do `localStorage` com dado do usuário ou da base local. A saída pendente (`av_saida_pendente`) fica: não é dado pessoal. */
const CHAVES_DE_DADOS = ["av_perfil", "av_rascunhos_pendentes", CHAVE_ULTIMO_USO, CHAVE_DONO_DA_BASE];

function armazenamento(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function registrarUso(agora = Date.now()) {
  armazenamento()?.setItem(CHAVE_ULTIMO_USO, new Date(agora).toISOString());
}

/** Verdadeiro quando o último uso foi há mais de 30 dias. Sem registro, não expira (primeira abertura). */
export function usoExpirado(agora = Date.now()): boolean {
  const bruto = armazenamento()?.getItem(CHAVE_ULTIMO_USO);
  if (!bruto) return false;
  const t = Date.parse(bruto);
  return Number.isFinite(t) && agora - t > DIAS_SEM_USO * 86_400_000;
}

async function apagarCaches() {
  if (typeof caches === "undefined") return;
  try {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.startsWith("vidro-")).map((n) => caches.delete(n)));
  } catch {
    // Sem acesso aos caches agora: a próxima versão do service worker os descarta.
  }
}

/** Apaga IndexedDB (e a chave), caches do app e o `localStorage` de dados. */
export async function limparTudoDoAparelho(): Promise<void> {
  const ls = armazenamento();
  CHAVES_DE_DADOS.forEach((k) => ls?.removeItem(k));
  await Promise.all([limparBaseLocal(), apagarCaches()]);
}

/**
 * Registra de quem é a base local. Se mudou o usuário, a base do anterior é apagada na hora (FR-017).
 * Devolve uma promessa que termina quando a limpeza acaba.
 */
export function assumirBaseDoUsuario(id: number): Promise<void> {
  const ls = armazenamento();
  const dono = ls?.getItem(CHAVE_DONO_DA_BASE);
  ls?.setItem(CHAVE_DONO_DA_BASE, String(id));
  if (dono && dono !== String(id)) {
    return Promise.all([limparBaseLocal(), apagarCaches()]).then(() => undefined);
  }
  return Promise.resolve();
}
