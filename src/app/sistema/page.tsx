"use client";
import { useSessao } from "@/lib/auth/sessao";

export default function Inicio() {
  const { perfil } = useSessao();
  const primeiroNome = perfil?.nome.split(/\s+/)[0] ?? "";
  return (
    <>
      <h2>Olá, {primeiroNome}</h2>
      <p className="sub">Bem-vindo ao sistema da Arte Vidros.</p>
      <div className="card">
        <h3>Início</h3>
        <p className="vazio">Os atalhos e indicadores chegam nas próximas entregas.</p>
      </div>
    </>
  );
}
