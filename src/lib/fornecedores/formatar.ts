import { formatarTelefone, linkWhatsapp, mascararTelefone, somenteDigitos } from "@/lib/clientes/telefone";

export { mascararTelefone, somenteDigitos };

/** Telefone ou WhatsApp guardado só com dígitos, exibido como (31) 90000-0000. Vazio vira texto vazio. */
export function formatarContato(digitos: string | null | undefined): string {
  return digitos ? formatarTelefone(digitos) : "";
}

/** Endereço `https://wa.me/55<dígitos>` do WhatsApp do fornecedor, ou null sem número válido. */
export function linkWhatsappFornecedor(whatsapp: string | null | undefined): string | null {
  return linkWhatsapp(whatsapp);
}
