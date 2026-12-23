import { Suspense } from "react";
import Proposta from "@/components/proposta/Proposta";

async function Corpo({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <Proposta referencia={ref} />;
}

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={null}>
      <Corpo params={params} />
    </Suspense>
  );
}
