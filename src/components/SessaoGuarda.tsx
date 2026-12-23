"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "./AppShell";
import Login from "./Login";
import { iniciar, useSessao } from "@/lib/auth/sessao";
import { prepararBaseLocal } from "@/lib/offline/db";
import { iniciarSincronizacaoAutomatica } from "@/lib/offline/sincronizacao";
import { useOnline } from "@/lib/useOnline";

export const MSG_PRIMEIRA_VEZ = "Conecte-se para entrar pela primeira vez.";

export const ROTA_INICIO = "/sistema";
export const ROTA_TROCA_SENHA = "/sistema/trocar-senha";
/** Telas públicas da recuperação de senha: abrem sem sessão e sem a casca do sistema. */
export const ROTAS_PUBLICAS = ["/sistema/recuperar-senha", "/sistema/redefinir-senha"];

/** Guarda de rota de /sistema: sem sessão mostra o login; com senha provisória só deixa a troca de senha. */
export default function SessaoGuarda({ children }: { children: React.ReactNode }) {
  const { situacao, perfil, aviso } = useSessao();
  const online = useOnline();
  const [baseOk, setBaseOk] = useState(() => typeof indexedDB === "undefined");
  const caminho = usePathname();
  const router = useRouter();

  useEffect(() => {
    iniciar();
    // A base local (IndexedDB) é carregada antes de qualquer tela ler dela (HU-22).
    void prepararBaseLocal().then(() => setBaseOk(true));
  }, []);

  // Com a sessão aberta e a base local pronta, a sincronização passa a rodar sozinha (HU-22, FR-009).
  const autenticada = situacao === "autenticado" && !perfil?.senhaProvisoria;
  useEffect(() => {
    if (!autenticada || !baseOk) return;
    return iniciarSincronizacaoAutomatica();
  }, [autenticada, baseOk]);

  const provisoria = situacao === "autenticado" && !!perfil?.senhaProvisoria;
  const naTroca = caminho === ROTA_TROCA_SENHA;
  const publica = ROTAS_PUBLICAS.includes(caminho);

  useEffect(() => {
    if (situacao !== "autenticado" || publica) return;
    if (provisoria && !naTroca) router.replace(ROTA_TROCA_SENHA);
    if (!provisoria && naTroca) router.replace(ROTA_INICIO);
  }, [situacao, provisoria, naTroca, publica, router]);

  if (publica) return <div className="app">{children}</div>;

  if (situacao === "verificando" || !baseOk) {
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
        {!online && !aviso && (
          <div className="aviso aviso-topo" role="status">
            {MSG_PRIMEIRA_VEZ}
          </div>
        )}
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
      <AppShell>{children}</AppShell>
    </div>
  );
}
