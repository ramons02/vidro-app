"use client";
import { useEffect, useState } from "react";
import {
  AVISO_SAIDA_ADIADA,
  limparNotificacao,
  rascunhosPendentes,
  sair,
  useSessao,
} from "@/lib/auth/sessao";

function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function AppShell({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  const { perfil, semRede, notificacao } = useSessao();
  const [menu, setMenu] = useState(false);
  const [confirmando, setConfirmando] = useState(0);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    if (!notificacao) return;
    const t = setTimeout(limparNotificacao, 4000);
    return () => clearTimeout(t);
  }, [notificacao]);

  if (!perfil) return null;

  async function pedirSaida() {
    const pendentes = rascunhosPendentes();
    if (pendentes > 0 && confirmando === 0) {
      setConfirmando(pendentes);
      return;
    }
    setSaindo(true);
    await sair();
  }

  return (
    <div className="shell">
      <header className="top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" />
        <h1>
          <span>{titulo}</span>
          <small>Arte Vidros</small>
        </h1>
        <button
          className="ava"
          onClick={() => setMenu(!menu)}
          aria-label="Conta"
          aria-expanded={menu}
        >
          {iniciais(perfil.nome)}
        </button>
        {menu && (
          <div className="menu" role="menu">
            <b>{perfil.nome}</b>
            <span>{perfil.email}</span>
            <span className="pill">Administrador</span>
            {!navigator.onLine && (
              <span className="menu-aviso">
                Sem conexão. {AVISO_SAIDA_ADIADA}
              </span>
            )}
            {confirmando > 0 && (
              <span className="menu-aviso">
                {confirmando === 1
                  ? "Há 1 rascunho ainda não sincronizado."
                  : `Há ${confirmando} rascunhos ainda não sincronizados.`}{" "}
                Se sair agora, eles podem se perder.
              </span>
            )}
            <button onClick={pedirSaida} disabled={saindo}>
              {confirmando > 0 ? "Sair mesmo assim" : "Sair"}
            </button>
          </div>
        )}
      </header>
      {semRede && (
        <div className="aviso aviso-topo" role="status">
          Sem conexão. Você segue com a sessão guardada neste aparelho.
        </div>
      )}
      <main className="content">{children}</main>
      {notificacao && (
        <div className="toast" role="status">
          {notificacao}
        </div>
      )}
    </div>
  );
}
