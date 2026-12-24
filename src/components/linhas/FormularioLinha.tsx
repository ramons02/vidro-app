"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { paraCampo } from "@/lib/decimal";
import { criarLinha, editarLinha } from "@/lib/linhas/api";
import { MSG_LINHAS, type LinhaAluminio } from "@/lib/linhas/tipos";
import { normalizarBusca } from "@/lib/clientes/normalizarBusca";
import { textoDaFalha } from "@/lib/recurso";
import {
  CASAS,
  limitarEntradaDecimal,
  validarLinha,
  type CampoLinha,
  type EntradaLinha,
  type ErrosLinha,
} from "./validarLinha";

function iniciais(l?: LinhaAluminio): EntradaLinha {
  return {
    nome: l?.nome ?? "",
    precoMetro: l ? paraCampo(l.precoMetro) : "",
    trespasseCm: l ? paraCampo(l.trespasseCm) : "",
    descontoAlturaCm: l ? paraCampo(l.descontoAlturaCm) : "",
    descontoVidroLarguraCm: l?.descontoVidroLarguraCm ? paraCampo(l.descontoVidroLarguraCm) : "",
    descontoVidroAlturaCm: l?.descontoVidroAlturaCm ? paraCampo(l.descontoVidroAlturaCm) : "",
  };
}

const CAMPOS: { campo: Exclude<CampoLinha, "nome">; rotulo: string }[] = [
  { campo: "precoMetro", rotulo: "Preço por metro (R$)" },
  { campo: "trespasseCm", rotulo: "Trespasse entre folhas (cm)" },
  { campo: "descontoAlturaCm", rotulo: "Desconto na altura da folha (cm)" },
  { campo: "descontoVidroLarguraCm", rotulo: "Desconto do vidro na largura da folha (cm)" },
  { campo: "descontoVidroAlturaCm", rotulo: "Desconto do vidro na altura da folha (cm)" },
];

/** Formulário de linha: cadastro (sem `linha`) ou edição. `existentes` serve só para explicar nome repetido de linha inativa. */
export default function FormularioLinha({
  linha,
  existentes,
  onSalvo,
  onCancelar,
}: {
  linha?: LinhaAluminio;
  existentes: LinhaAluminio[];
  onSalvo: (l: LinhaAluminio, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<EntradaLinha>(() => iniciais(linha));
  const [erros, setErros] = useState<ErrosLinha>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    const v = validarLinha(f);
    setErros(v.erros);
    if (!v.dados) return;
    if (!navigator.onLine) {
      setGeral(MSG_LINHAS.semConexao);
      return;
    }
    emEnvio.current = true;
    setEnviando(true);
    // Campo de folga esvaziado numa edição apaga o valor guardado (nulo); em linha nova o campo simplesmente não vai.
    const dados = { ...v.dados };
    if (linha?.descontoVidroLarguraCm && dados.descontoVidroLarguraCm === undefined) dados.descontoVidroLarguraCm = null;
    if (linha?.descontoVidroAlturaCm && dados.descontoVidroAlturaCm === undefined) dados.descontoVidroAlturaCm = null;
    const r = linha ? await editarLinha(linha.id, dados) : await criarLinha(dados);
    if (r.ok) {
      onSalvo(r.dados, r.mensagem);
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: ErrosLinha = {};
    for (const x of r.erros) {
      const c = x.campo as CampoLinha;
      if (c in f && !porCampo[c]) porCampo[c] = x.mensagem;
    }
    // Nome repetido: se a linha que já usa o nome está inativa, a mensagem sugere reativá-la.
    const repetida = r.mensagem === MSG_LINHAS.nomeRepetido || porCampo.nome === MSG_LINHAS.nomeRepetido;
    if (repetida) {
      const alvo = normalizarBusca(f.nome);
      const inativa = existentes.some((x) => !x.ativo && x.id !== linha?.id && normalizarBusca(x.nome) === alvo);
      porCampo.nome = inativa ? MSG_LINHAS.nomeRepetidoInativa : MSG_LINHAS.nomeRepetido;
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const erro = (c: CampoLinha) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const liga = (c: CampoLinha) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label={linha ? "Editar linha" : "Nova linha"}>
      <h3>{linha ? "Editar linha" : "Nova linha"}</h3>
      <div className="campo">
        <label htmlFor={`${id}-nome`}>Nome da linha</label>
        <input
          id={`${id}-nome`}
          className="f"
          maxLength={80}
          autoComplete="off"
          value={f.nome}
          onChange={(e) => setF({ ...f, nome: e.target.value })}
          {...liga("nome")}
        />
        {erro("nome")}
      </div>
      {CAMPOS.map(({ campo, rotulo }) => (
        <div className="campo" key={campo}>
          <label htmlFor={`${id}-${campo}`}>{rotulo}</label>
          <input
            id={`${id}-${campo}`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            value={f[campo]}
            onChange={(e) => setF({ ...f, [campo]: limitarEntradaDecimal(e.target.value, CASAS[campo]) })}
            {...liga(campo)}
          />
          {erro(campo)}
        </div>
      ))}
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
