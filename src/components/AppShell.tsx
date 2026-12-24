"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icone, { type NomeIcone } from "./Icone";
import AvisoConexao from "./offline/AvisoConexao";
import BotaoNovoOrcamento from "./inicio/BotaoNovoOrcamento";
import AvisoConflito from "./offline/AvisoConflito";
import { sincronizarAgora, totalPendente } from "@/lib/offline/sincronizacao";
import {
  AVISO_SAIDA_ADIADA,
  limparNotificacao,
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

const ABAS: { href: string; rotulo: string; icone: NomeIcone }[] = [
  { href: "/sistema", rotulo: "Início", icone: "home" },
  { href: "/sistema/calculadora", rotulo: "Calc.", icone: "calc" },
  { href: "/sistema/mais", rotulo: "Mais", icone: "grid" },
];

const TITULOS: Record<string, string> = {
  "/sistema": "Início",
  "/sistema/mais": "Mais",
  "/sistema/calculadora": "Calculadora",
  "/sistema/clientes": "Clientes",
  "/sistema/materiais": "Materiais",
  "/sistema/linhas-aluminio": "Linhas de alumínio",
  "/sistema/tipologias": "Tipologias",
  "/sistema/tipologias/nova": "Tipologias",
  "/sistema/usuarios": "Usuários",
  "/sistema/agenda": "Agenda",
  "/sistema/financeiro": "Financeiro",
  "/sistema/estoque": "Estoque",
  "/sistema/compras": "Lista de compras",
  "/sistema/documentos": "Contratos e recibos",
  "/sistema/vidracaria": "Dados da vidraçaria",
  "/sistema/privacidade": "Privacidade",
  "/sistema/orcamentos": "Orçamentos",
  "/sistema/orcamentos/novo": "Novo orçamento",
};

function tituloDa(caminho: string): string {
  if (TITULOS[caminho]) return TITULOS[caminho];
  if (caminho.endsWith("/proposta")) return "Proposta";
  if (caminho.endsWith("/relatorio")) return "Relatório";
  if (caminho.startsWith("/sistema/orcamentos/")) return "Orçamento";
  return "Início";
}

/** Aba ativa: as telas abertas pelo Mais mantêm o Mais marcado. */
function abaAtiva(caminho: string): string {
  if (caminho === "/sistema" || caminho === "/sistema/calculadora") return caminho;
  return "/sistema/mais";
}

function Navegacao({ id, caminho }: { id: string; caminho: string }) {
  const ativa = abaAtiva(caminho);
  return (
    <nav className={id} aria-label="Principal">
      {id === "side" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/logo.png" alt="" />
      )}
      {ABAS.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          className={ativa === a.href ? "on" : ""}
          aria-current={ativa === a.href ? "page" : undefined}
        >
          <Icone nome={a.icone} />
          <span>{a.rotulo}</span>
        </Link>
      ))}
    </nav>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  const titulo = tituloDa(caminho);
  const { perfil, semRede, notificacao } = useSessao();
  const [menu, setMenu] = useState(false);
  const [confirmando, setConfirmando] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const avaRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Menu da conta: fecha ao tocar/clicar fora ou com Escape. O toque fora não é
  // bloqueado (sem overlay): fecha o painel e o alvo age normalmente.
  useEffect(() => {
    if (!menu) return;
    function fora(e: PointerEvent) {
      const alvo = e.target as Node | null;
      if (alvo && (menuRef.current?.contains(alvo) || avaRef.current?.contains(alvo))) return;
      setMenu(false);
    }
    function tecla(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setMenu(false);
      avaRef.current?.focus();
    }
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [menu]);

  useEffect(() => {
    if (!notificacao) return;
    const t = setTimeout(limparNotificacao, 4000);
    return () => clearTimeout(t);
  }, [notificacao]);

  if (!perfil) return null;

  async function pedirSaida() {
    // Com conexão, tenta enviar o que está na fila antes de sair; com pendências que sobrarem, pede confirmação (HU-22).
    if (confirmando === 0) {
      if (navigator.onLine && totalPendente() > 0) {
        setSaindo(true);
        await sincronizarAgora();
        setSaindo(false);
      }
      const pendentes = totalPendente();
      if (pendentes > 0) {
        setConfirmando(pendentes);
        return;
      }
    }
    setSaindo(true);
    await sair();
  }

  return (
    <div className="shell">
      <Navegacao id="side" caminho={caminho} />
      <div className="main">
        <header className="top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" />
          <h1>
            <span>{titulo}</span>
            <small>Arte Vidros</small>
          </h1>
          <button
            ref={avaRef}
            className="ava"
            onClick={() => setMenu(!menu)}
            aria-label="Conta"
            aria-expanded={menu}
          >
            {iniciais(perfil.nome)}
          </button>
          {menu && (
            <div className="menu" role="menu" ref={menuRef}>
              <b>{perfil.nome}</b>
              {perfil.email && <span>{perfil.email}</span>}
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
        <AvisoConexao />
        <AvisoConflito />
        {semRede && (
          <div className="aviso aviso-topo" role="status">
            Sem conexão. Você segue com a sessão guardada neste aparelho.
          </div>
        )}
        <main className="content">{children}</main>
        <BotaoNovoOrcamento />
        {notificacao && (
          <div className="toast" role="status">
            {notificacao}
          </div>
        )}
        <Navegacao id="tabbar" caminho={caminho} />
      </div>
    </div>
  );
}
