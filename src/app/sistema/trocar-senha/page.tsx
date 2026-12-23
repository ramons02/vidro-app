"use client";
import { sair, useSessao } from "@/lib/auth/sessao";

/** Placeholder: a tela de troca de senha é entregue na HU-02. */
export default function TrocarSenha() {
  const { perfil } = useSessao();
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
        <h2>Crie sua nova senha</h2>
        <p className="sub">
          Este é o seu primeiro acesso{perfil ? `, ${perfil.nome.split(/\s+/)[0]}` : ""}. A troca da
          senha provisória estará disponível em breve.
        </p>
        <button type="button" className="lnk" onClick={() => void sair()}>
          ← Cancelar e sair
        </button>
      </div>
    </div>
  );
}
