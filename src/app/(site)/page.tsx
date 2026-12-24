import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import AreaEquipe from "@/components/site/AreaEquipe";
import Banner from "@/components/site/Banner";
import Cabecalho from "@/components/site/Cabecalho";
import ComoAtendemos from "@/components/site/ComoAtendemos";
import Contato from "@/components/site/Contato";
import Esquadrias from "@/components/site/Esquadrias";
import Rodape from "@/components/site/Rodape";
import Servicos from "@/components/site/Servicos";
import { conteudo } from "@/config/conteudo";
import PedirOrcamento from "@/components/site/PedirOrcamento";
import { lerContatos, type ContatosSite } from "@/config/contatos";

const TITULO = `Arte Vidros | ${conteudo.slogan}`;
const DESCRICAO =
  "Vidraçaria e esquadrias de alumínio: box, portas, janelas, sacadas, guarda-corpos e espelhos, da medição à instalação.";

/** SITE_URL (opcional, só no servidor) dá o endereço público para os links de compartilhamento. */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const base = process.env.SITE_URL?.trim();
  let metadataBase: URL | undefined;
  try {
    metadataBase = base ? new URL(base) : undefined;
  } catch {
    console.warn("Variável SITE_URL ignorada: formato inválido.");
  }
  return {
    metadataBase,
    title: { absolute: TITULO },
    description: DESCRICAO,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Arte Vidros",
      title: TITULO,
      description: DESCRICAO,
      images: [{ url: "/logo-completa-branca.png", width: 786, height: 346, alt: "Arte Vidros" }],
    },
  };
}

/**
 * Só as partes que dependem dos contatos são dinâmicas: o ambiente é lido a cada pedido (FR-011),
 * e o restante da página sai pronto no HTML, inclusive sem JavaScript.
 */
function ComContatos({ render }: { render: (contatos: ContatosSite) => ReactNode }) {
  return (
    <Suspense fallback={null}>
      <LeituraDoAmbiente render={render} />
    </Suspense>
  );
}

async function LeituraDoAmbiente({ render }: { render: (contatos: ContatosSite) => ReactNode }) {
  await connection();
  return render(lerContatos());
}

export default function Home() {
  return (
    <>
      <Cabecalho />
      <main id="conteudo">
        <Banner orcamento={<ComContatos render={(c) => <PedirOrcamento contatos={c} className="s-btn s-btn-ghost" />} />} />
        <Servicos />
        <ComoAtendemos />
        <Esquadrias />
        <ComContatos render={(c) => <Contato contatos={c} />} />
        <AreaEquipe />
      </main>
      <ComContatos render={(c) => <Rodape contatos={c} />} />
    </>
  );
}
