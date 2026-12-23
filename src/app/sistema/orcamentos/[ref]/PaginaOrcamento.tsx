import EditorOrcamento from "@/components/orcamento/EditorOrcamento";

/** Lê o identificador da rota (local ou do servidor) e abre o orçamento. */
export default async function PaginaOrcamento({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <EditorOrcamento referencia={ref} />;
}
