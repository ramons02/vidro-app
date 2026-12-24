"use client";
import { ROTULO_CATEGORIA_FORNECEDOR, type Fornecedor } from "@/lib/fornecedores/api";

const prazo = (d: number) => `Prazo: ${d} ${d === 1 ? "dia" : "dias"}`;

/** Lista de fornecedores: nome, o que fornece, prazo, contato mascarado e Reativar nos inativos (HU-32, FR-007). */
export default function FornecedorLista({
  fornecedores,
  ocupado,
  onAbrir,
  onReativar,
}: {
  fornecedores: Fornecedor[];
  ocupado: boolean;
  onAbrir: (id: number) => void;
  onReativar: (f: Fornecedor) => void;
}) {
  return (
    <ul className="usuarios">
      {fornecedores.map((f) => {
        const contato = [f.telefoneMascarado, f.whatsappMascarado && f.whatsappMascarado !== f.telefoneMascarado ? `WhatsApp ${f.whatsappMascarado}` : ""].filter(Boolean).join(" · ");
        const itens = f.categorias.map((c) => ROTULO_CATEGORIA_FORNECEDOR[c]).join(", ");
        return (
          <li key={f.id} className={`row${f.ativo ? "" : " inativo"}`}>
            <button type="button" className="grow abrir" aria-label={`Abrir ${f.nome}`} onClick={() => onAbrir(f.id)}>
              <span className="t">{f.nome}</span>
              <span className="d">{[itens, f.descricao ?? ""].filter(Boolean).join(" · ")}</span>
              {contato && <span className="d">{contato}</span>}
              <span className="d">{prazo(f.prazoMedioDias)}</span>
              {!f.ativo && <span className="pill p-bad">Inativo</span>}
            </button>
            {!f.ativo && (
              <button type="button" className="btn ghost reativar" disabled={ocupado} onClick={() => onReativar(f)}>
                Reativar
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
