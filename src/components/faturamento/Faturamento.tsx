"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { escalar, formatarDecimal, formatarMoeda, lerDecimal, limitarEntradaDecimal, paraCampo } from "@/lib/decimal";
import { atualizarVenda, criarVenda, excluirVenda, listarVendas, obterConfiguracao, obterFaturamento, salvarConfiguracao, salvarLimite } from "@/lib/faturamento/api";
import { MSG_FAT, type Faturamento as Dados, type VendaExterna } from "@/lib/faturamento/tipos";
import { formatarData } from "@/lib/estoque/datas";
import { textoDaFalha, type Falha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import ResumoFaturamento from "./ResumoFaturamento";

const ANO_INICIAL = 2026;

/** Data de hoje no fuso da empresa, AAAA-MM-DD. */
function hojeSp(): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return p;
}

/** Lê o valor em reais digitado; devolve "1234.50" ou null se não for maior que zero, com até 2 casas. */
function lerValor(entrada: string): string | null {
  const r = lerDecimal(entrada, { casas: 2 });
  return r.ok && escalar(r.valor, 2) > BigInt(0) ? r.valor : null;
}

type ErrosVenda = Partial<Record<"data" | "valor" | "descricao", string>>;
type Modo = { tipo: "lista" } | { tipo: "editar"; v: VendaExterna } | { tipo: "excluir"; v: VendaExterna };

/**
 * Mais, Faturamento do MEI (HU-31): resumo do ano, limite editável por ano e vendas feitas fora do sistema.
 * Tudo exige conexão. A descrição das vendas fica só na tela e no banco, nunca em cópia local.
 */
export default function Faturamento() {
  const id = useId();
  const online = useOnline();
  const anoCorrente = Number(hojeSp().slice(0, 4));
  const [ano, setAno] = useState(anoCorrente);
  const [dados, setDados] = useState<Dados | null>(null);
  const [vendas, setVendas] = useState<VendaExterna[]>([]);
  const [carga, setCarga] = useState<"carregando" | "ok" | "erro">("carregando");
  const [erroCarga, setErroCarga] = useState("");
  const [limite, setLimite] = useState("");
  const [vigencia, setVigencia] = useState("");
  const [erroLimite, setErroLimite] = useState("");
  const [abertura, setAbertura] = useState("");
  const [erroAbertura, setErroAbertura] = useState("");
  const [aviso, setAviso] = useState("");
  const [geral, setGeral] = useState("");
  const [modo, setModo] = useState<Modo>({ tipo: "lista" });
  const [data, setData] = useState("");
  const [valor, setValor] = useState("");
  const [descricao, setDescricao] = useState("");
  const [erros, setErros] = useState<ErrosVenda>({});
  const [ocupado, setOcupado] = useState(false);
  const emEnvio = useRef(false);
  const requisicao = useRef(0);

  const carregar = useCallback(
    async (a: number) => {
      const minha = ++requisicao.current;
      if (!navigator.onLine) {
        setErroCarga(MSG_FAT.semConexao);
        setCarga("erro");
        return;
      }
      const [f, v, c] = await Promise.all([obterFaturamento(a), listarVendas(a), obterConfiguracao()]);
      if (minha !== requisicao.current) return;
      for (const r of [f, v, c]) {
        if (!r.ok && r.tipo === "sessao") return expirarSessao(MSG.sessao);
      }
      if (f.ok && v.ok && c.ok) {
        setDados(f.dados);
        setVendas(v.dados);
        setLimite(formatarDecimal(f.dados.limiteAnual, 2));
        setVigencia(f.dados.limiteHerdadoDe === null ? (f.dados.vigenciaInicio ?? "") : "");
        setAbertura(c.dados.dataAbertura ?? "");
        setCarga("ok");
      } else {
        const falha = (f.ok ? (v.ok ? c : v) : f) as Falha;
        setDados(null);
        setVendas([]);
        setErroCarga(falha.tipo === "recusada" ? falha.mensagem : falha.tipo === "rede" ? MSG_FAT.semConexao : MSG_FAT.falha);
        setCarga("erro");
      }
    },
    [],
  );

  useEffect(() => {
    // Primeira carga e troca de ano.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar(ano);
  }, [ano, carregar, online]);

  function limparForm() {
    setModo({ tipo: "lista" });
    setData("");
    setValor("");
    setDescricao("");
    setErros({});
  }

  /** Executa uma chamada que muda dados: uma de cada vez, com aviso de sucesso e recarga. */
  async function agir<T>(chamada: () => Promise<{ ok: true; mensagem: string; dados: T } | Falha>, padrao: string, aoFalhar?: (f: Falha) => void) {
    if (emEnvio.current) return;
    setGeral("");
    setAviso("");
    if (!navigator.onLine) return setGeral(MSG_FAT.semConexao);
    emEnvio.current = true;
    setOcupado(true);
    const r = await chamada();
    emEnvio.current = false;
    setOcupado(false);
    if (r.ok) {
      limparForm();
      setAviso(r.mensagem || padrao);
      void carregar(ano);
      return;
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (aoFalhar) aoFalhar(r);
    else setGeral(textoDaFalha(r));
  }

  async function aoSalvarLimite(e: React.FormEvent) {
    e.preventDefault();
    setErroLimite("");
    const v = lerValor(limite);
    if (v === null) return setErroLimite(MSG_FAT.valor);
    if (vigencia !== "" && !vigencia.startsWith(`${ano}-`)) return setErroLimite(MSG_FAT.vigencia);
    await agir(() => salvarLimite(ano, v, vigencia === "" ? null : vigencia), "Limite salvo.", (f) => setErroLimite(textoDaFalha(f)));
  }

  async function aoSalvarAbertura(e: React.FormEvent) {
    e.preventDefault();
    setErroAbertura("");
    if (abertura !== "" && !(/^\d{4}-\d{2}-\d{2}$/.test(abertura) && Number(abertura.slice(0, 4)) >= 2000)) return setErroAbertura(MSG_FAT.abertura);
    await agir(() => salvarConfiguracao(abertura === "" ? null : abertura), "Configuração salva.", (f) => setErroAbertura(textoDaFalha(f)));
  }

  function validarVenda(): { data: string; valor: string; descricao: string } | null {
    const e: ErrosVenda = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) e.data = MSG_FAT.data;
    else if (data > hojeSp()) e.data = MSG_FAT.dataFutura;
    const v = lerValor(valor);
    if (v === null) e.valor = MSG_FAT.valor;
    const d = descricao.trim();
    if (d === "" || d.length > 120) e.descricao = MSG_FAT.descricao;
    setErros(e);
    return Object.keys(e).length > 0 || v === null ? null : { data, valor: v, descricao: d };
  }

  async function aoSalvarVenda(e: React.FormEvent) {
    e.preventDefault();
    const entrada = validarVenda();
    if (!entrada) return;
    const falha = (f: Falha) => {
      const porCampo: ErrosVenda = {};
      for (const x of f.erros) {
        const c = x.campo === "data" || x.campo === "valor" || x.campo === "descricao" ? x.campo : null;
        if (c && !porCampo[c]) porCampo[c] = x.mensagem;
      }
      if (Object.keys(porCampo).length > 0) setErros(porCampo);
      else setGeral(textoDaFalha(f));
    };
    if (modo.tipo === "editar") await agir(() => atualizarVenda(modo.v.id, entrada), "Venda salva.", falha);
    else await agir(() => criarVenda(entrada), "Venda registrada.", falha);
  }

  function editar(v: VendaExterna) {
    setGeral("");
    setAviso("");
    setErros({});
    setModo({ tipo: "editar", v });
    setData(v.data);
    setValor(paraCampo(v.valor));
    setDescricao(v.descricao);
  }

  const anos = Array.from({ length: Math.max(anoCorrente + 2, ANO_INICIAL + 2) - ANO_INICIAL + 1 }, (_, i) => ANO_INICIAL + i);
  const editando = modo.tipo === "editar";

  return (
    <div className="fat-pagina">
      <h2>Faturamento do MEI</h2>
      <p className="sub">Acompanhe o limite anual e lance vendas feitas fora do sistema</p>
      {!online && (
        <div className="aviso" role="status">
          {MSG_FAT.semConexao}
        </div>
      )}
      <div className="campo fat-ano">
        <label htmlFor={`${id}-ano`}>Ano</label>
        <select id={`${id}-ano`} className="f" value={ano} onChange={(ev) => setAno(Number(ev.target.value))}>
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>
      {carga === "carregando" && <p className="vazio">Carregando…</p>}
      {carga === "erro" && (
        <div className="erro" role="alert">
          {erroCarga}
        </div>
      )}
      {aviso && (
        <div className="aviso" role="status">
          {aviso}
        </div>
      )}
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      {carga === "ok" && dados && (
        <>
          <section className="card fat-cartao" aria-label={`Faturamento de ${dados.ano}`}>
            <h3>Faturamento de {dados.ano}</h3>
            <ResumoFaturamento f={dados} />
          </section>

          <form className="card" onSubmit={aoSalvarLimite} noValidate aria-label="Limite do ano">
            <h3>Limite do ano</h3>
            <div className="campo">
              <label htmlFor={`${id}-limite`}>Limite de {ano}</label>
              <input
                id={`${id}-limite`}
                className="f"
                inputMode="decimal"
                autoComplete="off"
                value={limite}
                aria-invalid={erroLimite ? true : undefined}
                aria-describedby={erroLimite ? `${id}-limite-erro` : undefined}
                onChange={(ev) => setLimite(limitarEntradaDecimal(ev.target.value, 2))}
              />
              {erroLimite && (
                <p className="campo-erro" id={`${id}-limite-erro`} role="alert">
                  {erroLimite}
                </p>
              )}
            </div>
            <div className="campo">
              <label htmlFor={`${id}-vigencia`}>Vigência a partir de (opcional)</label>
              <input id={`${id}-vigencia`} className="f" type="date" value={vigencia} onChange={(ev) => setVigencia(ev.target.value)} />
              <p className="fat-nota">Sem data, o limite vale desde 1 de janeiro. Antes da vigência vale o limite anterior.</p>
            </div>
            <div className="form-acoes">
              <button type="submit" className="btn" disabled={ocupado || !online}>
                Salvar limite
              </button>
            </div>
          </form>

          <form className="card" onSubmit={aoSalvarAbertura} noValidate aria-label="Abertura do MEI">
            <h3>Abertura do MEI</h3>
            <div className="campo">
              <label htmlFor={`${id}-abertura`}>Data de abertura do MEI (opcional)</label>
              <input
                id={`${id}-abertura`}
                className="f"
                type="date"
                value={abertura}
                aria-invalid={erroAbertura ? true : undefined}
                aria-describedby={erroAbertura ? `${id}-abertura-erro` : undefined}
                onChange={(ev) => setAbertura(ev.target.value)}
              />
              <p className="fat-nota">No ano da abertura o limite é proporcional aos meses até dezembro, contando o mês da abertura.</p>
              {erroAbertura && (
                <p className="campo-erro" id={`${id}-abertura-erro`} role="alert">
                  {erroAbertura}
                </p>
              )}
            </div>
            <div className="form-acoes">
              <button type="submit" className="btn" disabled={ocupado || !online}>
                Salvar abertura
              </button>
            </div>
          </form>

          <form className="card" onSubmit={aoSalvarVenda} noValidate aria-label="Venda feita fora do sistema">
            <h3>{editando ? "Editar venda" : "Venda feita fora do sistema"}</h3>
            <p className="fat-nota">{MSG_FAT.duplicidade}</p>
            <div className="grid2">
              <div className="campo">
                <label htmlFor={`${id}-data`}>Data da venda</label>
                <input
                  id={`${id}-data`}
                  className="f"
                  type="date"
                  max={hojeSp()}
                  value={data}
                  aria-invalid={erros.data ? true : undefined}
                  aria-describedby={erros.data ? `${id}-data-erro` : undefined}
                  onChange={(ev) => setData(ev.target.value)}
                />
                {erros.data && (
                  <p className="campo-erro" id={`${id}-data-erro`} role="alert">
                    {erros.data}
                  </p>
                )}
              </div>
              <div className="campo">
                <label htmlFor={`${id}-valor`}>Valor</label>
                <input
                  id={`${id}-valor`}
                  className="f"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0,00"
                  value={valor}
                  aria-invalid={erros.valor ? true : undefined}
                  aria-describedby={erros.valor ? `${id}-valor-erro` : undefined}
                  onChange={(ev) => setValor(limitarEntradaDecimal(ev.target.value, 2))}
                />
                {erros.valor && (
                  <p className="campo-erro" id={`${id}-valor-erro`} role="alert">
                    {erros.valor}
                  </p>
                )}
              </div>
            </div>
            <div className="campo">
              <label htmlFor={`${id}-descricao`}>Descrição</label>
              <input
                id={`${id}-descricao`}
                className="f"
                maxLength={120}
                autoComplete="off"
                value={descricao}
                aria-invalid={erros.descricao ? true : undefined}
                aria-describedby={erros.descricao ? `${id}-descricao-erro` : undefined}
                onChange={(ev) => setDescricao(ev.target.value)}
              />
              {erros.descricao && (
                <p className="campo-erro" id={`${id}-descricao-erro`} role="alert">
                  {erros.descricao}
                </p>
              )}
            </div>
            <div className="form-acoes">
              {editando && (
                <button type="button" className="btn ghost" onClick={limparForm}>
                  Cancelar edição
                </button>
              )}
              <button type="submit" className="btn" disabled={ocupado || !online}>
                {ocupado ? "Salvando…" : editando ? "Salvar venda" : "Registrar venda"}
              </button>
            </div>
          </form>

          <div className="card">
            <h3>Vendas por fora em {ano}</h3>
            {vendas.length === 0 && <p className="vazio">Nenhuma venda por fora neste ano.</p>}
            <ul className="usuarios">
              {vendas.map((v) => (
                <li key={v.id} className="row">
                  <div className="grow">
                    <div className="t">{v.descricao}</div>
                    <div className="d">
                      <span>{formatarData(v.data)}</span> · <span>{formatarMoeda(v.valor)}</span>
                    </div>
                    {modo.tipo === "excluir" && modo.v.id === v.id && (
                      <div className="confirma" role="alertdialog" aria-label="Confirmar exclusão">
                        <p>Excluir esta venda? O faturamento será recalculado.</p>
                        <div className="acoes-linha">
                          <button type="button" className="btn ghost" onClick={() => setModo({ tipo: "lista" })}>
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className="btn perigo"
                            disabled={ocupado || !online}
                            onClick={() => void agir(() => excluirVenda(v.id), "Venda excluída.")}
                          >
                            Confirmar exclusão
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {!(modo.tipo === "excluir" && modo.v.id === v.id) && (
                    <div className="acoes">
                      <button type="button" className="lnk fat-acao" disabled={!online} onClick={() => editar(v)}>
                        Editar<span className="sr-only"> venda de {formatarData(v.data)}</span>
                      </button>
                      <button
                        type="button"
                        className="lnk ruim fat-acao"
                        disabled={!online}
                        onClick={() => {
                          setGeral("");
                          setAviso("");
                          setModo({ tipo: "excluir", v });
                        }}
                      >
                        Excluir<span className="sr-only"> venda de {formatarData(v.data)}</span>
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
