import Documentos from "@/components/documentos/Documentos";

export default async function Page({ searchParams }: { searchParams: Promise<{ orcamento?: string }> }) {
  const { orcamento } = await searchParams;
  const id = orcamento && /^\d{1,9}$/.test(orcamento) ? Number(orcamento) : null;
  return <Documentos orcamentoInicial={id} />;
}
