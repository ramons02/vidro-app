"use client";
import { useEffect } from "react";
import { MSG_SEM_ESPACO, espacoEsgotado, useVersaoLocal } from "@/lib/offline/db";
import { iniciarConectividade, useEstadoConexao } from "@/lib/offline/conectividade";

export const MSG_SEM_CONEXAO = "Sem conexão";
export const MSG_SINCRONIZANDO = "Sincronizando...";
export const MSG_PREPARANDO = "Preparando dados offline";
export const MSG_TUDO_SINCRONIZADO = "Tudo sincronizado.";

/**
 * Faixa de estado da conexão, em todas as telas (FR-007, FR-009): "Sem conexão" sem rede, "Sincronizando..." durante o
 * envio e "Tudo sincronizado." ao terminar. Também avisa quando o aparelho está sem espaço para a base local.
 */
export default function AvisoConexao() {
  const { navegadorOnline, semTrafego, andamento } = useEstadoConexao();
  useVersaoLocal();
  useEffect(() => {
    iniciarConectividade();
  }, []);
  const semConexao = !navegadorOnline || semTrafego;
  return (
    <>
      {semConexao && (
        <div className="aviso aviso-conexao" role="status" data-estado="sem-conexao">
          {MSG_SEM_CONEXAO}
        </div>
      )}
      {!semConexao && andamento === "preparando" && (
        <div className="aviso aviso-conexao aviso-sync" role="status" data-estado="preparando">
          {MSG_PREPARANDO}
        </div>
      )}
      {!semConexao && andamento === "sincronizando" && (
        <div className="aviso aviso-conexao aviso-sync" role="status" data-estado="sincronizando">
          {MSG_SINCRONIZANDO}
        </div>
      )}
      {!semConexao && andamento === "concluido" && (
        <div className="aviso aviso-conexao aviso-ok" role="status" data-estado="sincronizado">
          {MSG_TUDO_SINCRONIZADO}
        </div>
      )}
      {espacoEsgotado() && (
        <div className="erro aviso-conexao" role="alert">
          {MSG_SEM_ESPACO}
        </div>
      )}
    </>
  );
}
