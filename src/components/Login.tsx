"use client";
import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { login, MSG } from "@/lib/auth/api";
import { emailValido, normalizarEmail } from "@/lib/auth/email";
import { iniciarSessao, useSessao } from "@/lib/auth/sessao";

function assinarRede(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function useOnline(): boolean {
  return useSyncExternalStore(
    assinarRede,
    () => navigator.onLine,
    () => true,
  );
}

export default function Login() {
  const id = useId();
  const online = useOnline();
  const { aviso } = useSessao();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [manter, setManter] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const emailNormalizado = normalizarEmail(email);
  const emailOk = emailValido(email);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro("");
    if (!emailOk) return setErro(MSG.email);
    if (!senha) return setErro("Informe a senha.");
    if (!navigator.onLine) return setErro(MSG.semConexao);
    setEnviando(true);
    const r = await login(emailNormalizado, senha, manter);
    if (r.ok) {
      setSenha("");
      iniciarSessao(r.dados, senha);
      return;
    }
    setErro(r.mensagem);
    setEnviando(false);
  }

  return (
    <div className="login">
      <div className="login-brand">
        <Link href="/" className="back">
          ← Voltar ao site
        </Link>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="full"
          src="/logo-completa-branca.png"
          alt="Arte Vidros, tudo em vidros em um só lugar"
        />
      </div>

      <div className="login-form">
        <form onSubmit={entrar} noValidate aria-label="Entrar">
          <h2>Entrar</h2>
          <p className="sub">Acesse o sistema da Arte Vidros</p>

          {(!online || erro === MSG.semConexao) && (
            <div className="aviso" role="status">
              {MSG.semConexao}
            </div>
          )}
          {aviso && (
            <div className="aviso" role="status">
              {aviso}
            </div>
          )}

          <label htmlFor={`${id}-email`}>E-mail</label>
          <input
            id={`${id}-email`}
            className="f"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="seu.nome@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label htmlFor={`${id}-senha`} style={{ marginTop: 12 }}>
            Senha
          </label>
          <div className="pw">
            <input
              id={`${id}-senha`}
              className="f"
              type={ver ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Sua senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setVer(!ver)}
              aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
            >
              {ver ? "Ocultar" : "Mostrar"}
            </button>
          </div>

          <div className="login-opts">
            <label className="chk">
              <input
                type="checkbox"
                checked={manter}
                onChange={() => setManter(!manter)}
              />
              Manter conectado
            </label>
            <Link href="/sistema/recuperar-senha" className="lnk" style={{ textDecoration: "none" }}>
              Esqueci minha senha
            </Link>
          </div>

          {erro && erro !== MSG.semConexao && (
            <div className="erro" role="alert">
              {erro}
            </div>
          )}

          <button className="btn block" type="submit" disabled={enviando}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
          <p className="login-foot">Acesso restrito à equipe da Arte Vidros.</p>
        </form>
      </div>
    </div>
  );
}
