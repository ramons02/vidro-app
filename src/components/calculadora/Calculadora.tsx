"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { arredondarCampoMedida, lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";
import { enderecoUsarCalculo } from "@/lib/calculadora/usar";
import { carregarVidros, formatarDataLocal, MSG_VIDROS, type CargaVidros } from "@/lib/calculadora/vidros";
import { calcularVidro } from "@/lib/orcamentos/calculo";
import { useOnline } from "@/lib/useOnline";
import FormularioCalculadora, { type CamposCalc, type ErrosCalc } from "./FormularioCalculadora";
import ResultadoCalculadora from "./ResultadoCalculadora";

/** Calculadora de vidro da visita técnica. Nada do que é digitado é gravado nem enviado ao servidor. */
export default function Calculadora() {
  const online = useOnline();
  const roteador = useRouter();
  const [carga, setCarga] = useState<CargaVidros | null>(null);
  const [campos, setCampos] = useState<CamposCalc>({ largura: "", altura: "", quantidade: "1" });
  const [tocados, setTocados] = useState<Partial<Record<keyof CamposCalc, boolean>>>({});
  const [vidroEscolhido, setVidroEscolhido] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    const r = await carregarVidros();
    if (r.estado === "sessao") return expirarSessao(MSG.sessao);
    setCarga(r);
  }, []);

  useEffect(() => {
    // Primeira abertura e retorno da conexão: atualiza a lista de vidros e os preços.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [online, carregar]);

  const vidros = useMemo(() => (carga?.estado === "ok" ? carga.vidros : []), [carga]);
  const vidro = vidros.find((v) => v.id === vidroEscolhido) ?? vidros[0] ?? null;

  const largura = lerMedidaCalc(campos.largura, "largura");
  const altura = lerMedidaCalc(campos.altura, "altura");
  const quantidade = lerQuantidadeCalc(campos.quantidade);
  const validos = largura.ok && altura.ok && quantidade.ok && vidro !== null;
  const resultado =
    largura.ok && altura.ok && quantidade.ok && vidro
      ? calcularVidro({ larguraCm: largura.valor, alturaCm: altura.valor, quantidade: quantidade.valor, precoM2: vidro.preco })
      : null;

  const erros: ErrosCalc = {};
  if (tocados.largura && !largura.ok) erros.largura = largura.mensagem;
  if (tocados.altura && !altura.ok) erros.altura = altura.mensagem;
  if (tocados.quantidade && !quantidade.ok) erros.quantidade = quantidade.mensagem;

  function usar() {
    if (!largura.ok || !altura.ok || !quantidade.ok || !vidro) return;
    roteador.push(
      enderecoUsarCalculo({ larguraCm: largura.valor, alturaCm: altura.valor, quantidade: quantidade.valor, materialId: vidro.id }),
    );
  }

  const semLista = carga?.estado === "semLista";
  const falha = carga?.estado === "falha";
  const semVidros = carga?.estado === "ok" && vidros.length === 0;

  return (
    <>
      <h2>Calculadora</h2>
      <p className="sub">Medidas e área em segundos</p>

      {carga?.estado === "ok" && carga.local && !online && (
        <div className="aviso" role="status">
          Sem conexão. Usando os preços de {formatarDataLocal(carga.atualizadoEm)}.
        </div>
      )}
      {semLista && (
        <div className="aviso" role="status">
          {MSG_VIDROS.semLista}
        </div>
      )}
      {falha && (
        <div className="erro" role="alert">
          {MSG_VIDROS.falha}{" "}
          <button type="button" className="lnk" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}

      <FormularioCalculadora
        campos={campos}
        erros={erros}
        vidros={vidros}
        vidroId={vidro?.id ?? null}
        semVidros={semVidros}
        onCampo={(c, v) => {
          setCampos((x) => ({ ...x, [c]: v }));
          setTocados((x) => ({ ...x, [c]: true }));
        }}
        onSair={(c) => {
          setTocados((x) => ({ ...x, [c]: true }));
          if (c !== "quantidade") setCampos((x) => ({ ...x, [c]: arredondarCampoMedida(x[c]) }));
        }}
        onVidro={setVidroEscolhido}
      />
      <ResultadoCalculadora resultado={resultado} precoM2={vidro?.preco ?? null} />
      <button type="button" className="btn block" disabled={!validos} onClick={usar}>
        Usar no orçamento
      </button>
    </>
  );
}
