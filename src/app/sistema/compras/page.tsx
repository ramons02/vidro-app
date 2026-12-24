import ListaCompras from "@/components/compras/ListaCompras";

export default async function Page({ searchParams }: { searchParams: Promise<{ orcamento?: string }> }) {
  const { orcamento } = await searchParams;
  const id = orcamento && /^\d{1,9}$/.test(orcamento) ? Number(orcamento) : null;
  return <ListaCompras orcamentoInicial={id} />;
}
