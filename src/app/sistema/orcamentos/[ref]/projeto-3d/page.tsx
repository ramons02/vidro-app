import { Suspense } from "react";
import PosicionarAmbiente from "@/components/projeto3d/PosicionarAmbiente";

async function Corpo({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <PosicionarAmbiente referencia={ref} />;
}

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={null}>
      <Corpo params={params} />
    </Suspense>
  );
}
