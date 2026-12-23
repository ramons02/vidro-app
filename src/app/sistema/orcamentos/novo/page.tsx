import { Suspense } from "react";
import NovoOrcamento from "@/components/orcamento/NovoOrcamento";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <NovoOrcamento />
    </Suspense>
  );
}
