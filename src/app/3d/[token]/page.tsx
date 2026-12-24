import type { Metadata } from "next";
import { Suspense } from "react";
import Projeto3dPublico from "@/components/projeto3d/Projeto3dPublico";

/** Página pública do cliente (HU-28): sem indexação, sem referenciador e sem o token no título. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Projeto em 3D | Arte Vidros",
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
  };
}

async function Corpo({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <Projeto3dPublico token={token} />;
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={null}>
      <Corpo params={params} />
    </Suspense>
  );
}
