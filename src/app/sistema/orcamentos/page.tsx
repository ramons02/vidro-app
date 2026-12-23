import { Suspense } from "react";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ListaOrcamentos />
    </Suspense>
  );
}
