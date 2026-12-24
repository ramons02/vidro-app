import type { Cliente, ClienteForm } from "@/lib/clientes/api";
import { documentoParaEnvio, tipoDoDocumento } from "@/lib/clientes/documento";
import { gravarItem, lerItem, novoUuid } from "./db";
import { enfileirar } from "./fila";
import { atualizarPendencias } from "./pendencias";

/**
 * Armazém `clientes` da base local (FR-003, FR-026): só nome, telefone, endereço e cidade (FR-018), mais o que a tela
 * precisa para listar. Documento, número, bairro, UF e CEP nunca entram aqui, só o tipo do documento (HU-30, FR-004). Cliente cadastrado sem conexão fica `pendente`, com `idLocal` e um id temporário negativo.
 */
export type ClienteLocal = Cliente & { pendente?: boolean };
export type CopiaClientes = { clientes: ClienteLocal[]; atualizadoEm: string };

const MINIMO = (c: ClienteLocal): ClienteLocal => {
  const { documento: _d, numero: _n, bairro: _b, uf: _u, cep: _c, ...resto } = c as ClienteLocal & Record<string, unknown>;
  void [_d, _n, _b, _u, _c];
  return { ...(resto as ClienteLocal), email: null };
};

export function lerCopiaClientes(): CopiaClientes | null {
  return lerItem<CopiaClientes>("clientes", "lista");
}

export function gravarCopiaClientes(clientes: ClienteLocal[], atualizadoEm = new Date().toISOString()) {
  gravarItem("clientes", "lista", { clientes: clientes.map(MINIMO), atualizadoEm } satisfies CopiaClientes);
  atualizarPendencias();
}

/** Lista do servidor mais os clientes novos que ainda não chegaram lá (o `idLocal` devolvido pelo servidor os substitui). */
export function mesclarComPendentes(doServidor: Cliente[]): ClienteLocal[] {
  const idsLocais = new Set(doServidor.map((c) => c.idLocal).filter((x): x is string => !!x));
  const pendentes = (lerCopiaClientes()?.clientes ?? []).filter((c) => c.pendente && !(c.idLocal && idsLocais.has(c.idLocal)));
  return [...doServidor, ...pendentes];
}

function idTemporario(): number {
  const n = (lerItem<number>("meta", "idTemporarioCliente") ?? 0) - 1;
  gravarItem("meta", "idTemporarioCliente", n);
  return n;
}

function vazioNulo(t: string): string | null {
  return t.trim() === "" ? null : t.trim();
}

/** Cadastro sem conexão (FR-026): aparece na lista local como pendente e entra na fila como `CRIAR_CLIENTE`. */
export function cadastrarClienteOffline(f: ClienteForm): ClienteLocal {
  const idLocal = novoUuid();
  const dados = {
    nome: f.nome.trim(),
    telefone: vazioNulo(f.telefone),
    email: vazioNulo(f.email),
    endereco: vazioNulo(f.endereco),
    cidade: vazioNulo(f.cidade),
    documento: documentoParaEnvio(f.documento),
    numero: vazioNulo(f.numero),
    bairro: vazioNulo(f.bairro),
    uf: vazioNulo(f.uf),
    cep: vazioNulo(f.cep.replace(/\D/g, "")),
    idLocal,
  };
  const cliente: ClienteLocal = {
    id: idTemporario(),
    nome: dados.nome,
    telefone: dados.telefone,
    email: null,
    endereco: dados.endereco,
    cidade: dados.cidade,
    tipoDocumento: tipoDoDocumento(f.documento),
    ativo: true,
    idLocal,
    pendente: true,
  };
  const atual = lerCopiaClientes();
  gravarCopiaClientes([cliente, ...(atual?.clientes ?? [])], atual?.atualizadoEm);
  enfileirar({ tipo: "CRIAR_CLIENTE", idLocal, dados, editadoEm: new Date().toISOString(), versaoBase: null });
  return cliente;
}

/** Cliente criado pelo servidor: troca o pendente pelo oficial e devolve o id temporário que ele tinha. */
export function confirmarClienteCriado(idLocal: string, idOficial: number): number | null {
  const atual = lerCopiaClientes();
  if (!atual) return null;
  const alvo = atual.clientes.find((c) => c.idLocal === idLocal && c.pendente);
  if (!alvo) return null;
  const { pendente: _p, ...resto } = alvo;
  void _p;
  gravarCopiaClientes(
    atual.clientes.map((c) => (c === alvo || (c.idLocal === idLocal && c.pendente) ? { ...resto, id: idOficial } : c)),
    atual.atualizadoEm,
  );
  return alvo.id;
}

/** Cliente novo que o servidor recusou ou que foi descartado: sai da lista local. */
export function removerClientePendente(idLocal: string) {
  const atual = lerCopiaClientes();
  if (!atual) return;
  gravarCopiaClientes(
    atual.clientes.filter((c) => !(c.pendente && c.idLocal === idLocal)),
    atual.atualizadoEm,
  );
}
