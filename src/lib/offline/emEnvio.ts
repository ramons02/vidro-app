/**
 * Rascunhos que o salvamento online está enviando agora (PUT ou POST direto). A fila de sincronização espera esses
 * terminarem para o mesmo rascunho não ser enviado por dois caminhos ao mesmo tempo.
 */
const emEnvio = new Set<string>();

export function iniciarEnvioDireto(idLocal: string) {
  emEnvio.add(idLocal);
}

export function encerrarEnvioDireto(idLocal: string) {
  emEnvio.delete(idLocal);
}

export function emEnvioDireto(idLocal: string): boolean {
  return emEnvio.has(idLocal);
}
