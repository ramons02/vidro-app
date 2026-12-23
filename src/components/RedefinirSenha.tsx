"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import CampoSenha from "./CampoSenha";
import MolduraAcesso from "./MolduraAcesso";
import RegrasSenha from "./RegrasSenha";
import { MSG, redefinirSenha, validarLink } from "@/lib/auth/api";
import { avaliarRegras, MAX_SENHA, senhaValida } from "@/lib/auth/politicaSenha";
import { expirarSessao } from "@/lib/auth/sessao";

type Fase = "lendo" | "validando" | "valido" | "invalido" | "falha";

/** Lê o token da barra de endereço e o remove dela, para não ficar no histórico nem em referências. */
function extrairToken(): string {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  window.history.replaceState(null, "", window.location.pathname);
  return token;
}

/** Tela de nova senha aberta pelo link recebido por e-mail. Pública: não depende de sessão. */
export default function RedefinirSenha() {
  const id = useId();
  const router = useRouter();
  const token = useRef<string | null>(null);
  const [fase, setFase] = useState<Fase>("lendo");
  const [mensagemFalha, setMensagemFalha] = useState("");
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function conferir() {
    if (!token.current) return setFase("invalido");
    setFase("validando");
    const r = await validarLink(token.current);
    if (r.ok) return setFase("valido");
    if (r.tipo === "invalido") return setFase("invalido");
    setMensagemFalha(r.mensagem);
    setFase("falha");
  }

  useEffect(() => {
    const doLink = extrairToken();
    if (doLink) token.current = doLink;
    void conferir();
  }, []);

  // Ao sair da tela (o Next a mantém oculta), as senhas digitadas não podem sobrar.
  useEffect(
    () => () => {
      setNova("");
      setConf("");
    },
    [],
  );

  const regras = avaliarRegras(nova, conf, null, false);
  const ok = senhaValida(regras);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!ok || enviando || !token.current) return;
    setErro("");
    if (!navigator.onLine) return setErro(MSG.semConexaoRecuperar);
    setEnviando(true);
    const r = await redefinirSenha(token.current, nova, conf);
    if (r.ok) {
      expirarSessao(r.mensagem);
      router.replace("/sistema");
      return;
    }
    setEnviando(false);
    if (r.tipo === "invalido") return setFase("invalido");
    setErro(
      r.tipo === "validacao" && r.erros.length > 0
        ? r.erros.map((x) => x.mensagem).join(" ")
        : r.mensagem,
    );
  }

  if (fase === "lendo" || fase === "validando") {
    return (
      <MolduraAcesso>
        <p className="sub" role="status">
          Verificando o link…
        </p>
      </MolduraAcesso>
    );
  }

  if (fase === "invalido") {
    return (
      <MolduraAcesso>
        <h2>Link inválido</h2>
        <div className="erro" role="alert">
          {MSG.linkInvalido}
        </div>
        <Link href="/sistema/recuperar-senha" className="btn block">
          Pedir novo link
        </Link>
        <Link href="/sistema" className="lnk lnk-bloco">
          ← Voltar para o login
        </Link>
      </MolduraAcesso>
    );
  }

  if (fase === "falha") {
    return (
      <MolduraAcesso>
        <h2>Definir nova senha</h2>
        <div className="erro" role="alert">
          {mensagemFalha}
        </div>
        <button type="button" className="btn block" onClick={() => void conferir()}>
          Tentar novamente
        </button>
        <Link href="/sistema" className="lnk lnk-bloco">
          ← Voltar para o login
        </Link>
      </MolduraAcesso>
    );
  }

  return (
    <MolduraAcesso>
      <form onSubmit={salvar} noValidate aria-label="Definir nova senha">
        <h2>Definir nova senha</h2>
        <p className="sub">Escolha a nova senha de acesso ao sistema.</p>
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
          {enviando ? "Salvando…" : "Salvar nova senha"}
        </button>
        <Link href="/sistema" className="lnk lnk-bloco">
          ← Voltar para o login
        </Link>
      </form>
    </MolduraAcesso>
  );
}
