"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import AppShell from "./AppShell";
import Login from "./Login";
import { iniciar, useSessao } from "@/lib/auth/sessao";

export const ROTA_INICIO = "/sistema";
export const ROTA_TROCA_SENHA = "/sistema/trocar-senha";

/** Guarda de rota de /sistema: sem sessão mostra o login; com senha provisória só deixa a troca de senha. */
export default function SessaoGuarda({ children }: { children: React.ReactNode }) {
  const { situacao, perfil } = useSessao();
  const caminho = usePathname();
  const router = useRouter();

  useEffect(() => {
    iniciar();
  }, []);

  const provisoria = situacao === "autenticado" && !!perfil?.senhaProvisoria;
  const naTroca = caminho === ROTA_TROCA_SENHA;

  useEffect(() => {
    if (situacao !== "autenticado") return;
    if (provisoria && !naTroca) router.replace(ROTA_TROCA_SENHA);
    if (!provisoria && naTroca) router.replace(ROTA_INICIO);
  }, [situacao, provisoria, naTroca, router]);

  if (situacao === "verificando") {
    return (
      <div className="app">
        <div className="splash" role="status">
          Carregando…
        </div>
      </div>
    );
  }
  if (situacao === "anonimo") {
    return (
      <div className="app">
        <Login />
      </div>
    );
  }
  if (provisoria) {
    return <div className="app">{naTroca ? children : null}</div>;
  }
  if (naTroca) return <div className="app" />;
  return (
    <div className="app">
      <AppShell titulo="Início">{children}</AppShell>
    </div>
  );
}
