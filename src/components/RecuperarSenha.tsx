"use client";
import Link from "next/link";
import { useId, useState } from "react";
import MolduraAcesso from "./MolduraAcesso";
import { MSG, recuperarSenha } from "@/lib/auth/api";
import { emailValido, normalizarEmail } from "@/lib/auth/email";

/** Tela "Recuperar senha": pede o link por e-mail. A resposta de sucesso é sempre a mesma. */
export default function RecuperarSenha() {
  const id = useId();
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro("");
    if (!emailValido(email)) return setErro(MSG.email);
    if (!navigator.onLine) return setErro(MSG.semConexaoRecuperar);
    setEnviando(true);
    const r = await recuperarSenha(normalizarEmail(email));
    setEnviando(false);
    if (r.ok) return setEnviado(r.mensagem);
    setErro(r.mensagem);
  }

  return (
    <MolduraAcesso>
      <form onSubmit={enviar} noValidate aria-label="Recuperar senha">
        <h2>Recuperar senha</h2>
        <p className="sub">Enviaremos um link para redefinir sua senha</p>
        {enviado ? (
          <div className="ok-msg" role="status">
            {enviado}
          </div>
        ) : (
          <>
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
            {erro && (
              <div className="erro" role="alert" style={{ marginTop: 12 }}>
                {erro}
              </div>
            )}
            <button className="btn block" type="submit" style={{ marginTop: 14 }} disabled={enviando}>
              {enviando ? "Enviando…" : "Enviar link"}
            </button>
          </>
        )}
        <Link href="/sistema" className="lnk lnk-bloco">
          ← Voltar para o login
        </Link>
      </form>
    </MolduraAcesso>
  );
}
