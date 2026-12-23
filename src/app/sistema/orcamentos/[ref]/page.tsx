import { Suspense } from "react";
import PaginaOrcamento from "./PaginaOrcamento";

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={null}>
      <PaginaOrcamento params={params} />
    </Suspense>
  );
}
