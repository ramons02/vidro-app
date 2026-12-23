/** Mesmo alfabeto da API: sem caracteres ambíguos (I, O, l, 0, 1). */
export const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const NUMEROS = "23456789";
export const ALFABETO = LETRAS + NUMEROS;
export const TAMANHO_PROVISORIA = 10;

function indiceSeguro(limite: number): number {
  // Rejeita os bytes que causariam viés de módulo.
  const teto = 256 - (256 % limite);
  const byte = new Uint8Array(1);
  do {
    globalThis.crypto.getRandomValues(byte);
  } while (byte[0] >= teto);
  return byte[0] % limite;
}

/** Senha provisória de 10 caracteres, com ao menos 1 letra e 1 número, de fonte criptograficamente segura. */
export function gerarSenhaProvisoria(): string {
  for (;;) {
    let senha = "";
    for (let i = 0; i < TAMANHO_PROVISORIA; i++) senha += ALFABETO[indiceSeguro(ALFABETO.length)];
    if (/[A-Za-z]/.test(senha) && /\d/.test(senha)) return senha;
  }
}
