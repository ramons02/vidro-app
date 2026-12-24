import { linkWhatsapp, type ContatosSite } from "@/config/contatos";

/** Botão que abre o WhatsApp com a mensagem pronta; só existe com WhatsApp válido (FR-012). */
export default function PedirOrcamento({ contatos, className }: { contatos: ContatosSite; className: string }) {
  const link = linkWhatsapp(contatos);
  if (!link) return null;
  return (
    <a href={link} className={className} target="_blank" rel="noopener noreferrer">
      Pedir orçamento
    </a>
  );
}
