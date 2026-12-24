"use client";
import { useId, useState } from "react";
import CampoSenha from "./CampoSenha";
import RegrasSenha from "./RegrasSenha";
import { MSG, trocarSenha } from "@/lib/auth/api";
import { avaliarRegras, MAX_SENHA, senhaValida } from "@/lib/auth/politicaSenha";
import {
  concluirTrocaSenha,
  expirarSessao,
  obterProvisoria,
  obterToken,
  sair,
  useSessao,
} from "@/lib/auth/sessao";

/** Tela "Crie sua nova senha": primeiro acesso com senha provisória (sessão restrita). */
export default function TrocarSenha() {
  const id = useId();
  const { perfil } = useSessao();
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [saindo, setSaindo] = useState(false);

  const regras = avaliarRegras(nova, conf, obterProvisoria());
  const ok = senhaValida(regras);
  const primeiroNome = perfil?.nome.split(/\s+/)[0] ?? "";

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!ok || enviando) return;
    setErro("");
    if (!navigator.onLine) return setErro(MSG.semConexaoTroca);
    const token = obterToken();
    if (!token) return expirarSessao(MSG.sessao);
    setEnviando(true);
    const r = await trocarSenha(token, nova, conf);
    if (r.ok) {
      concluirTrocaSenha(r.dados);
      return;
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setErro(
      r.tipo === "validacao" && r.erros.length > 0
        ? r.erros.map((x) => x.mensagem).join(" ")
        : r.mensagem,
    );
    setEnviando(false);
  }

  async function cancelar() {
    setSaindo(true);
    await sair();
  }

  return (
    <div className="login">
      <div className="login-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="full"
          src="/logo-completa-branca.png"
          alt="Arte Vidros, tudo em vidros em um só lugar"
        />
      </div>
      <div className="login-form">
        <form onSubmit={salvar} noValidate aria-label="Crie sua nova senha">
          <h2>Crie sua nova senha</h2>
          <p className="sub">
            Olá{primeiroNome ? `, ${primeiroNome}` : ""}! Este é o seu primeiro acesso. A senha
            provisória deixa de valer depois desta etapa.
          </p>

          <CampoSenha
            id={`${id}-nova`}
            rotulo="Nova senha"
            valor={nova}
            aoMudar={setNova}
            visivel={ver}
            aoAlternar={() => setVer(!ver)}
            maxLength={MAX_SENHA}
          />
          <CampoSenha
            id={`${id}-conf`}
            rotulo="Confirmar nova senha"
            valor={conf}
            aoMudar={setConf}
            visivel={ver}
            comControle={false}
            maxLength={MAX_SENHA}
            margemTopo={12}
          />

          <RegrasSenha regras={regras} />

          {erro && (
            <div className="erro" role="alert">
              {erro}
            </div>
          )}

          <button className="btn block" type="submit" disabled={!ok || enviando}>
            {enviando ? "Salvando…" : "Salvar e entrar"}
          </button>
          <button
            type="button"
            className="lnk"
            style={{ marginTop: 14 }}
            onClick={() => void cancelar()}
            disabled={saindo}
          >
            ← Cancelar e sair{perfil?.email ? ` (${perfil.email})` : ""}
          </button>
        </form>
      </div>
    </div>
  );
}
