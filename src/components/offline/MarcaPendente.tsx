import { MSG_ORC } from "@/lib/orcamentos/entrada";

/**
 * Marca "Aguardando sincronização" (FR-011): aparece na lista e na tela do orçamento enquanto houver alteração na fila
 * e some quando a operação é aplicada. Texto curto, que quebra linha sem estourar a largura.
 */
export default function MarcaPendente({ visivel, variante = "pill" }: { visivel: boolean; variante?: "pill" | "linha" }) {
  if (!visivel) return null;
  return variante === "linha" ? (
    <span className="d orc-aguardando">{MSG_ORC.aguardando}</span>
  ) : (
    <span className="pill p-warn marca-pendente">{MSG_ORC.aguardando}</span>
  );
}
