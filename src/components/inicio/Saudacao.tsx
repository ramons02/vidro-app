import { primeiroNome } from "@/lib/inicio/formatar";

/** Saudação do Início (FR-001): só o primeiro nome; nome vazio mostra "Olá". */
export default function Saudacao({ nome }: { nome: string }) {
  const p = primeiroNome(nome);
  return (
    <>
      <h2>{p ? `Olá, ${p}` : "Olá"}</h2>
      <p className="sub">Resumo da Arte Vidros hoje</p>
    </>
  );
}
