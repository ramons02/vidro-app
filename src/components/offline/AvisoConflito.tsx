"use client";
import { useState } from "react";
import { dispensarAviso, listarAvisos, type AvisoLocal } from "@/lib/offline/conflitos";
import { useVersaoLocal } from "@/lib/offline/db";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";

function MinhaVersao({ copia, onFechar }: { copia: OrcamentoLocal; onFechar: () => void }) {
  return (
    <div className="conflito-versao" role="dialog" aria-label="Minha versão" aria-modal="false">
      <dl className="dados">
        <dt>Cliente</dt>
        <dd>{copia.clienteNome || "Não informado"}</dd>
        <dt>Descrição</dt>
        <dd>{copia.descricao}</dd>
        <dt>Instalação</dt>
        <dd>{copia.percentualInstalacao}%</dd>
        <dt>Validade</dt>
        <dd>{copia.validadeDias} dias</dd>
      </dl>
      <ul className="historico">
        {copia.itens.map((i) => (
          <li key={i.idLocal}>
            {i.tipo === "ESQUADRIA" ? "Esquadria" : "Vidro"}: {i.larguraCm} x {i.alturaCm} cm, {i.quantidade} un
          </li>
        ))}
      </ul>
      <button type="button" className="btn ghost" onClick={onFechar}>
        Fechar
      </button>
    </div>
  );
}

/**
 * Avisos de conflito e de recálculo (FR-013 a FR-015, FR-019): ficam em todas as telas até a pessoa dispensar. Quando
 * há versão descartada, "Ver minha versão" mostra o que estava no aparelho; nada é apagado em silêncio.
 */
export default function AvisoConflito() {
  useVersaoLocal();
  const [vendo, setVendo] = useState<string | null>(null);
  const avisos = listarAvisos();
  if (avisos.length === 0) return null;
  return (
    <div className="avisos-conflito">
      {avisos.map((a: AvisoLocal) => (
        <div key={a.chave} className="aviso aviso-conflito" role="status">
          <p>{a.motivo}</p>
          {vendo === a.chave && a.copia && <MinhaVersao copia={a.copia} onFechar={() => setVendo(null)} />}
          <div className="acoes-linha">
            {a.copia && vendo !== a.chave && (
              <button type="button" className="btn ghost" onClick={() => setVendo(a.chave)}>
                Ver minha versão
              </button>
            )}
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                dispensarAviso(a.chave);
                if (vendo === a.chave) setVendo(null);
              }}
            >
              Dispensar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
