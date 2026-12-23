"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { notificar } from "@/lib/auth/sessao";
import { listarLinhas } from "@/lib/linhas/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import { gravarLinhasLocais, incluirTipologiaLocal, lerLinhasLocais } from "@/lib/tipologias/cache";
import { definirFiltroInicial } from "@/lib/tipologias/retorno";
import { MSG_TIPOLOGIAS } from "@/lib/tipologias/tipos";
import FormularioTipologia from "./FormularioTipologia";

/** Página de cadastro: usa as linhas guardadas no aparelho e as atualiza quando há conexão. */
export default function NovaTipologia() {
  const roteador = useRouter();
  const [linhas, setLinhas] = useState<LinhaAluminio[]>(() => lerLinhasLocais() ?? []);

  useEffect(() => {
    if (!navigator.onLine) return;
    let ativo = true;
    void listarLinhas().then((r) => {
      if (!ativo || !r.ok) return;
      gravarLinhasLocais(r.dados ?? []);
      setLinhas(r.dados ?? []);
    });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <>
      <h2>Nova tipologia</h2>
      <p className="sub">Cadastre um projeto seu para reaproveitar nos orçamentos</p>
      <FormularioTipologia
        linhas={linhas}
        onCancelar={() => roteador.push("/sistema/tipologias")}
        onSalvo={(t, mensagem) => {
          incluirTipologiaLocal(t);
          definirFiltroInicial("MINHAS");
          notificar(mensagem || MSG_TIPOLOGIAS.cadastrada);
          roteador.push("/sistema/tipologias");
        }}
      />
    </>
  );
}
