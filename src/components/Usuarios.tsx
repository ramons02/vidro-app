"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { emailValido, normalizarEmail } from "@/lib/auth/email";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import {
  criarUsuario,
  desativarUsuario,
  listarUsuarios,
  MSG_USUARIOS,
  reativarUsuario,
  redefinirSenhaUsuario,
  type Resultado,
  type UsuarioLista,
} from "@/lib/usuarios/api";
import { gerarSenhaProvisoria } from "@/lib/usuarios/geradorSenha";
import { useOnline } from "@/lib/useOnline";

type AvisoSenha = { texto: string; senha: string };

const FORM_VAZIO = { nome: "", email: "", senha: "" };

function Etiquetas({ u }: { u: UsuarioLista }) {
  return (
    <div className="pills">
      <span className="pill p-blue">Administrador</span>
      {u.situacao === "ATIVO" && <span className="pill p-ok">Ativo</span>}
      {u.situacao === "DESATIVADO" && <span className="pill p-bad">Desativado</span>}
      {u.situacao === "AGUARDANDO_PRIMEIRO_ACESSO" &&
        (u.provisoriaVencida ? (
          <span className="pill p-bad">Provisória vencida</span>
        ) : (
          <span className="pill p-warn">Aguardando 1º acesso</span>
        ))}
    </div>
  );
}

/** Tela Usuários: lista, novo administrador, redefinir senha, desativar e reativar. Exige conexão. */
export default function Usuarios() {
  const id = useId();
  const online = useOnline();
  const [lista, setLista] = useState<UsuarioLista[] | null>(null);
  const [falha, setFalha] = useState<{ rede: boolean; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroAcao, setErroAcao] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);
  const [aviso, setAviso] = useState<AvisoSenha | null>(null);
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState(FORM_VAZIO);
  const [erroForm, setErroForm] = useState("");

  const aplicar = useCallback((r: Resultado<UsuarioLista[]>) => {
    if (r.ok) {
      setLista(r.dados);
      setFalha(null);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
      return;
    } else {
      setLista(null);
      setFalha({ rede: r.tipo === "rede", texto: r.mensagem });
    }
    setCarregando(false);
  }, []);

  const carregar = useCallback(async () => aplicar(await listarUsuarios()), [aplicar]);

  useEffect(() => {
    if (!online) return;
    let vivo = true;
    void listarUsuarios().then((r) => {
      if (vivo) aplicar(r);
    });
    return () => {
      vivo = false;
    };
  }, [online, aplicar]);

  // O Next mantém a tela anterior oculta ao navegar: a senha mostrada e o formulário não podem sobrar nela.
  useEffect(
    () => () => {
      setAviso(null);
      setAberto(false);
      setF(FORM_VAZIO);
      setErroForm("");
    },
    [],
  );

  /** Roda uma ação de escrita: um pedido por vez, com tratamento comum de erro e de sessão. */
  async function agir<T>(
    pedido: () => Promise<Resultado<T>>,
    aoSucesso: (r: Extract<Resultado<T>, { ok: true }>) => void,
    aoFalhar?: (mensagem: string) => void,
  ) {
    if (emAcao.current) return;
    const falhar = aoFalhar ?? setErroAcao;
    if (!navigator.onLine) return falhar(MSG_USUARIOS.semConexao);
    emAcao.current = true;
    setOcupado(true);
    setErroAcao("");
    const r = await pedido();
    if (r.ok) {
      aoSucesso(r);
      await carregar();
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      falhar(
        r.tipo === "validacao" && r.erros.length > 0
          ? r.erros.map((x) => x.mensagem).join(" ")
          : r.mensagem,
      );
    }
    emAcao.current = false;
    setOcupado(false);
  }

  function abrirFormulario() {
    setAviso(null);
    setErroAcao("");
    setAberto(true);
  }

  function fecharFormulario() {
    setAberto(false);
    setErroForm("");
    setF(FORM_VAZIO);
  }

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    if (emAcao.current) return;
    setErroForm("");
    const nome = f.nome.trim();
    const email = normalizarEmail(f.email);
    if (!nome) return setErroForm("Informe o nome.");
    if (!emailValido(f.email)) return setErroForm("Informe um e-mail válido.");
    if (f.senha.length < 8) return setErroForm("A senha provisória deve ter pelo menos 8 caracteres.");
    const senha = f.senha;
    await agir(
      () => criarUsuario({ nome, email, senhaProvisoria: senha }),
      (r) => {
        setAviso({ texto: r.mensagem || `Administrador ${nome} criado.`, senha });
        fecharFormulario();
      },
      setErroForm,
    );
  }

  function redefinir(u: UsuarioLista) {
    setAviso(null);
    return agir(
      () => redefinirSenhaUsuario(u.id),
      (r) =>
        setAviso({
          texto: r.mensagem || `Nova senha provisória gerada para ${u.nome}.`,
          senha: r.dados.senhaProvisoria,
        }),
    );
  }

  function alternar(u: UsuarioLista) {
    const desativando = u.situacao !== "DESATIVADO";
    return agir(
      () => (desativando ? desativarUsuario(u.id) : reativarUsuario(u.id)),
      () => notificar(desativando ? "Usuário desativado" : "Usuário reativado"),
    );
  }

  const visivel = online && !falha;

  return (
    <>
      <h2>Usuários</h2>
      <p className="sub">Todos têm o perfil Administrador (acesso total)</p>

      {!online && (
        <div className="aviso" role="status">
          {MSG_USUARIOS.semConexao}
        </div>
      )}
      {online && falha && (
        <div className={falha.rede ? "aviso" : "erro"} role={falha.rede ? "status" : "alert"}>
          {falha.texto}
          {!falha.rede && (
            <>
              {" "}
              <button type="button" className="lnk" onClick={() => void carregar()}>
                Tentar de novo
              </button>
            </>
          )}
        </div>
      )}
      {online && !falha && carregando && (
        <p className="sub" role="status">
          Carregando usuários…
        </p>
      )}

      {visivel && aviso && (
        <div className="ok-msg" data-testid="aviso-senha" style={{ marginBottom: 12 }}>
          {aviso.texto} Senha provisória: <b className="senha-provisoria">{aviso.senha}</b>
          <br />
          Será pedida a troca da senha no primeiro acesso. Anote agora: a senha não será mostrada de
          novo.
          <div>
            <button type="button" className="lnk" onClick={() => setAviso(null)}>
              Entendi
            </button>
          </div>
        </div>
      )}

      {visivel && lista && (
        <div className="two">
          <div className="col1">
            {erroAcao && (
              <div className="erro" role="alert">
                {erroAcao}
              </div>
            )}
            <div className="card">
              <ul className="usuarios">
                {lista.map((u) => (
                  <li key={u.id} className={`row${u.situacao === "DESATIVADO" ? " inativo" : ""}`}>
                    <div className="grow">
                      <div className="t">
                        {u.nome}
                        {u.voce && <span className="voce"> (você)</span>}
                      </div>
                      <div className="d">{u.email}</div>
                      <Etiquetas u={u} />
                    </div>
                    {!u.voce && (
                      <div className="acoes">
                        <button
                          type="button"
                          className={`lnk${u.provisoriaVencida ? " destaque" : ""}`}
                          disabled={ocupado}
                          onClick={() => void redefinir(u)}
                        >
                          Redefinir senha
                        </button>
                        <button
                          type="button"
                          className={`lnk ${u.situacao === "DESATIVADO" ? "bom" : "ruim"}`}
                          disabled={ocupado}
                          onClick={() => void alternar(u)}
                        >
                          {u.situacao === "DESATIVADO" ? "Reativar" : "Desativar"}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <p className="sub">
              Você não pode desativar a si mesmo. Usuários desativados não conseguem entrar.
            </p>
          </div>

          <div className="col2">
            {aberto ? (
              <form className="card" onSubmit={criar} noValidate aria-label="Novo administrador">
                <h3>Novo administrador</h3>
                <label htmlFor={`${id}-nome`}>Nome</label>
                <input
                  id={`${id}-nome`}
                  className="f"
                  maxLength={120}
                  autoComplete="off"
                  value={f.nome}
                  onChange={(e) => setF({ ...f, nome: e.target.value })}
                />
                <label htmlFor={`${id}-email`} style={{ marginTop: 10 }}>
                  E-mail
                </label>
                <input
                  id={`${id}-email`}
                  className="f"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={f.email}
                  onChange={(e) => setF({ ...f, email: e.target.value })}
                />
                <label htmlFor={`${id}-perfil`} style={{ marginTop: 10 }}>
                  Perfil
                </label>
                <select id={`${id}-perfil`} className="f" disabled value="Administrador">
                  <option>Administrador</option>
                </select>
                <label htmlFor={`${id}-senha`} style={{ marginTop: 10 }}>
                  Senha provisória
                </label>
                <div className="pw">
                  <input
                    id={`${id}-senha`}
                    className="f"
                    maxLength={128}
                    autoComplete="off"
                    spellCheck={false}
                    value={f.senha}
                    onChange={(e) => setF({ ...f, senha: e.target.value })}
                  />
                  <button type="button" onClick={() => setF({ ...f, senha: gerarSenhaProvisoria() })}>
                    Gerar
                  </button>
                </div>
                {erroForm && (
                  <div className="erro" role="alert" style={{ marginTop: 12 }}>
                    {erroForm}
                  </div>
                )}
                <div className="form-acoes">
                  <button type="button" className="btn ghost" onClick={fecharFormulario}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn" disabled={ocupado}>
                    {ocupado ? "Criando…" : "Criar"}
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" className="btn block" onClick={abrirFormulario}>
                + Novo administrador
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
