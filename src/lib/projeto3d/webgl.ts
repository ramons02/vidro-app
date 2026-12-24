/** Verdadeiro quando o navegador consegue criar um contexto WebGL. */
export function temWebgl(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}
