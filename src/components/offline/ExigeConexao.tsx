"use client";
import { useEffect } from "react";
import { iniciarConectividade, useEstadoConexao } from "@/lib/offline/conectividade";

export const MSG_EXIGE_CONEXAO = "Esta ação precisa de conexão.";

/**
 * Envolve telas que só funcionam com conexão: login, usuários, envio de proposta, financeiro e fornecedores (FR-012).
 * Sem conexão mostra o aviso e deixa o conteúdo montado, para não perder o que a pessoa já preencheu.
 */
export default function ExigeConexao({ children }: { children: React.ReactNode }) {
  const { navegadorOnline, semTrafego } = useEstadoConexao();
  useEffect(() => {
    iniciarConectividade();
  }, []);
  return (
    <>
      {(!navegadorOnline || semTrafego) && (
        <div className="aviso" role="status">
          {MSG_EXIGE_CONEXAO}
        </div>
      )}
      {children}
    </>
  );
}
