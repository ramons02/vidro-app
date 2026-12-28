"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { UFS } from "@/lib/clientes/api";
import { normalizarDocumento } from "@/lib/clientes/documento";
import { formatarTelefone, mascararTelefone } from "@/lib/clientes/telefone";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import {
  buscarVidracaria,
  MSG_VIDRACARIA,
  paraFormulario,
  salvarVidracaria,
  validarVidracaria,
  VAZIO,
  type CampoVidracaria,
  type DadosVidracaria as Dados,
} from "@/lib/vidracaria/api";

type Erros = Partial<Record<CampoVidracaria, string>>;

/**
 * Mais, Dados da vidraçaria (HU-30): cadastro único com nome, CNPJ, endereço, telefone, e-mail e contato de privacidade, que servem de
 * cabeçalho dos documentos. Exige conexão; nada é guardado no aparelho.
 */
export default function DadosVidracaria() {
  const id = useId();
  const online = useOnline();
  const [f, setF] = useState<Dados>({ ...VAZIO });
  const [carga, setCarga] = useState<"carregando" | "ok" | "erro">("carregando");
  const [erroCarga, setErroCarga] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  useEffect(() => {
    let vivo = true;
    if (!navigator.onLine) {
      void Promise.resolve().then(() => {
        if (!vivo) return;
        setCarga("erro");
        setErroCarga(MSG_VIDRACARIA.semConexao);
      });
      return () => {
        vivo = false;
      };
    }
    void buscarVidracaria().then((r) => {
      if (!vivo) return;
      if (r.ok) {
        const d = paraFormulario(r.dados);
        setF({ ...d, telefone: d.telefone ? formatarTelefone(d.telefone) : "" });
        setCarga("ok");
      } else if (r.tipo === "sessao") {
        expirarSessao(MSG.sessao);
      } else {
        setErroCarga(r.mensagem);
        setCarga("erro");
      }
    });
    return () => {
      vivo = false;
    };
  }, []);

  function mudar(campo: CampoVidracaria, valor: string) {
    setF((a) => ({ ...a, [campo]: valor }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    setAviso("");
    const invalidos = validarVidracaria(f);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    if (!navigator.onLine) return setGeral(MSG_VIDRACARIA.semConexao);
    emEnvio.current = true;
    setEnviando(true);
    const r = await salvarVidracaria(f);
    emEnvio.current = false;
    setEnviando(false);
    if (r.ok) {
      setAviso(r.mensagem || MSG_VIDRACARIA.salvos);
      return;
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: Erros = {};
    for (const x of r.erros) {
      if (x.campo in f && !porCampo[x.campo as CampoVidracaria]) porCampo[x.campo as CampoVidracaria] = x.mensagem;
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const campo = (nome: CampoVidracaria, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement>, max: number) => (
    <div className="campo">
      <label htmlFor={`${id}-${nome}`}>{rotulo}</label>
      <input
        id={`${id}-${nome}`}
        className="f"
        maxLength={max}
        autoComplete="off"
        value={f[nome]}
        aria-invalid={erros[nome] ? true : undefined}
        aria-describedby={
          [erros[nome] ? `${id}-${nome}-erro` : "", nome === "contatoPrivacidade" ? `${id}-contatoPrivacidade-dica` : ""]
            .filter(Boolean)
            .join(" ") || undefined
        }
        onChange={(ev) =>
          mudar(
            nome,
            nome === "telefone"
              ? mascararTelefone(ev.target.value)
              : nome === "cnpj"
                ? normalizarDocumento(ev.target.value)
                : nome === "cep"
                  ? ev.target.value.replace(/\D/g, "").slice(0, 8)
                  : ev.target.value,
          )
        }
        {...extra}
      />
      {erros[nome] && (
        <p className="campo-erro" id={`${id}-${nome}-erro`} role="alert">
          {erros[nome]}
        </p>
      )}
    </div>
  );

  return (
    <>
      <h2>Dados da vidraçaria</h2>
      <p className="sub">Aparecem no cabeçalho dos documentos</p>
      {!online && (
        <div className="aviso" role="status">
          {MSG_VIDRACARIA.semConexao}
        </div>
      )}
      {carga === "carregando" && <p className="vazio">Carregando…</p>}
      {carga === "erro" && (
        <div className="erro" role="alert">
          {erroCarga}
        </div>
      )}
      {carga === "ok" && (
        <form className="card" onSubmit={salvar} noValidate aria-label="Dados da vidraçaria">
          {campo("nome", "Nome", {}, 120)}
          {campo("cnpj", "CNPJ", { autoCapitalize: "characters" }, 18)}
          {campo("cep", "CEP", { inputMode: "numeric", placeholder: "00000000" }, 8)}
          {campo("logradouro", "Logradouro", {}, 200)}
          <div className="grid2">
            {campo("numero", "Número", {}, 10)}
            {campo("bairro", "Bairro", {}, 80)}
          </div>
          <div className="grid2">
            {campo("cidade", "Cidade", {}, 80)}
            <div className="campo">
              <label htmlFor={`${id}-uf`}>UF</label>
              <select
                id={`${id}-uf`}
                className="f"
                value={f.uf}
                aria-invalid={erros.uf ? true : undefined}
                aria-describedby={erros.uf ? `${id}-uf-erro` : undefined}
                onChange={(ev) => mudar("uf", ev.target.value)}
              >
                <option value="">Selecione</option>
                {UFS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              {erros.uf && (
                <p className="campo-erro" id={`${id}-uf-erro`} role="alert">
                  {erros.uf}
                </p>
              )}
            </div>
          </div>
          {campo("telefone", "Telefone", { inputMode: "tel", placeholder: "(31) 98822-1010" }, 15)}
          {campo("email", "E-mail (opcional)", { type: "email", inputMode: "email" }, 254)}
          {campo("contatoPrivacidade", "Contato de privacidade (opcional)", {}, 120)}
          <p className="sub" id={`${id}-contatoPrivacidade-dica`}>
            E-mail ou telefone para o cliente exercer os direitos da LGPD. Sai no aviso dos PDFs; se ficar vazio, usa o
            telefone e o e-mail acima.
          </p>
          {geral && (
            <div className="erro" role="alert">
              {geral}
            </div>
          )}
          {aviso && (
            <div className="aviso" role="status">
              {aviso}
            </div>
          )}
          <div className="form-acoes">
            <button type="submit" className="btn" disabled={enviando || !online}>
              {enviando ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
