import Link from "next/link";

/**
 * Depois de corrigir um cadastro (HU-32, FR-019): contratos, recibos e propostas assinadas já emitidos não mudam.
 * A tela avisa a quantidade e oferece emitir um novo documento.
 */
export default function AvisoCorrecao({ quantidade }: { quantidade: number }) {
  return (
    <div className="aviso" role="status" aria-label="Aviso de correção">
      {quantidade === 1
        ? "Há 1 documento já emitido com os dados anteriores. Ele não muda com esta correção."
        : `Há ${quantidade} documentos já emitidos com os dados anteriores. Eles não mudam com esta correção.`}{" "}
      <Link href="/sistema/documentos" className="lnk">
        Emitir novo documento
      </Link>
    </div>
  );
}
