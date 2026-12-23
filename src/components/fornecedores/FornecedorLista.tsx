"use client";
import { ROTULO_CATEGORIA_FORNECEDOR, type Fornecedor } from "@/lib/fornecedores/api";
import { linkWhatsappFornecedor } from "@/lib/fornecedores/formatar";
import Icone from "../Icone";

const prazo = (d: number) => `Prazo: ${d} ${d === 1 ? "dia" : "dias"}`;

/** Lista de fornecedores: nome, o que fornece, prazo, ícone de WhatsApp e Reativar nos inativos. */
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
        const wa = linkWhatsappFornecedor(f.whatsapp);
        const itens = f.categorias.map((c) => ROTULO_CATEGORIA_FORNECEDOR[c]).join(", ");
        return (
          <li key={f.id} className={`row${f.ativo ? "" : " inativo"}`}>
            <button type="button" className="grow abrir" aria-label={`Abrir ${f.nome}`} onClick={() => onAbrir(f.id)}>
              <span className="t">{f.nome}</span>
              <span className="d">{[itens, f.descricao ?? ""].filter(Boolean).join(" · ")}</span>
              <span className="d">{prazo(f.prazoMedioDias)}</span>
              {!f.ativo && <span className="pill p-bad">Inativo</span>}
            </button>
            {!f.ativo && (
              <button type="button" className="btn ghost reativar" disabled={ocupado} onClick={() => onReativar(f)}>
                Reativar
              </button>
            )}
            {wa ? (
              <a
                className="btn ghost wa"
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Chamar ${f.nome} no WhatsApp`}
              >
                <Icone nome="wa" />
              </a>
            ) : (
              <button
                type="button"
                className="btn ghost wa"
                disabled
                aria-label="Sem WhatsApp"
                title="Sem WhatsApp"
              >
                <Icone nome="wa" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
