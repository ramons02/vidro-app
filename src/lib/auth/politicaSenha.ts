export const MAX_SENHA = 128;
export const MIN_SENHA = 8;

export type Regra = { id: "tamanho" | "composicao" | "diferente" | "confirmacao"; texto: string; ok: boolean };

/**
 * Avalia as regras de senha em tempo real. Espaços nas pontas contam e são preservados.
 * `provisoria` ausente (null ou indefinida) omite a comparação: a API confere de novo.
 * Na recuperação de senha (HU-03) a regra de diferença não existe: use `incluirDiferente: false`.
 */
export function avaliarRegras(
  nova: string,
  confirmacao: string,
  provisoria?: string | null,
  incluirDiferente = true,
): Regra[] {
  const regras: Regra[] = [
    {
      id: "tamanho",
      texto: "Pelo menos 8 caracteres",
      ok: nova.length >= MIN_SENHA && nova.length <= MAX_SENHA,
    },
    {
      id: "composicao",
      texto: "Pelo menos 1 letra e 1 número",
      ok: /\p{L}/u.test(nova) && /\d/.test(nova),
    },
  ];
  if (incluirDiferente) {
    regras.push({
      id: "diferente",
      texto: "Diferente da senha provisória",
      ok: nova.length > 0 && (provisoria == null || nova !== provisoria),
    });
  }
  regras.push({
    id: "confirmacao",
    texto: "Confirmação igual à nova senha",
    ok: nova.length > 0 && nova === confirmacao,
  });
  return regras;
}

export function senhaValida(regras: Regra[]): boolean {
  return regras.every((r) => r.ok);
}
