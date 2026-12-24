import { Suspense } from "react";
import Relatorio from "@/components/orcamento/Relatorio";

async function Corpo({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <Relatorio referencia={ref} />;
}

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={null}>
      <Corpo params={params} />
    </Suspense>
  );
}
