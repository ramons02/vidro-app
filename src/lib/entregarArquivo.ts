/** Entrega o arquivo: compartilhamento nativo em aparelho de toque que aceita arquivos; do contrário, download. */
export async function entregarArquivo(blob: Blob, nome: string, compartilhar: boolean, tipo = "application/pdf"): Promise<"ok" | "cancelado"> {
  const arquivo = new File([blob], nome, { type: tipo });
  if (compartilhar && navigator.maxTouchPoints > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return "ok";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelado";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "ok";
}
