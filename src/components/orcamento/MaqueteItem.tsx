"use client";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ComponentType } from "react";
import { lerMedidaCalc } from "@/lib/calculadora/entrada";
import { descricaoProduto, ehModelo, MODELOS, PROPORCAO } from "@/lib/orcamentos/produtos";
import type { Parametros } from "@/lib/orcamentos/parametros";
import type { ItemLocal } from "@/lib/orcamentos/tipos";
import { rotuloDaFamilia } from "@/lib/projeto3d/maquete/familia";
import type { ItemProjeto3d } from "@/lib/projeto3d/tipos";
import { temWebgl } from "@/lib/projeto3d/webgl";
import "@/components/projeto3d/projeto3d.css";

type Cena = ComponentType<{ item: ItemProjeto3d; reinicio: number; onFalha: () => void }>;

/**
 * Carrega o 3D só quando há peça. Não usa `next/dynamic`: sem conexão e sem o arquivo guardado, a falha derrubaria a
 * tela; aqui o item fica com o texto e o desenho 2D (FR-010).
 */
function CenaSobDemanda({ item, onFalha }: { item: ItemProjeto3d; onFalha: () => void }) {
  const [cena, setCena] = useState<{ C: Cena } | null>(null);
  useEffect(() => {
    let vivo = true;
    import("@/components/projeto3d/Cena3d").then(
      (m) => vivo && setCena({ C: m.default }),
      () => vivo && onFalha(),
    );
    return () => {
      vivo = false;
    };
  }, [onFalha]);
  return cena ? <cena.C item={item} reinicio={0} onFalha={onFalha} /> : <div className="cena3d" aria-busy="true" />;
}

/** Baixa o 3D enquanto há conexão, para o service worker guardar e o passo a passo funcionar sem rede (FR-010). */
export function precarregar3d() {
  void Promise.all([import("@/components/projeto3d/Cena3d"), import("three"), import("three/examples/jsm/environments/RoomEnvironment.js")]).catch(() => {});
}

// Testa o WebGL uma só vez: cada teste abre um contexto, e o navegador limita quantos existem.
let suporte3d: boolean | undefined;
const comWebgl = () => (suporte3d ??= temWebgl());
const semInscricao = () => () => {};

function medida(texto: string, campo: "largura" | "altura"): number | null {
  const r = lerMedidaCalc(texto, campo);
  return r.ok ? Number(r.valor) : null;
}

/** Peça que o item em edição descreve, ou nulo enquanto as escolhas não bastam para desenhar. */
export function pecaDoItem(item: ItemLocal, vidro: string, parametros: Parametros | null): { peca: ItemProjeto3d; ilustrativa: boolean } | null {
  const tipologia = item.tipo === "ESQUADRIA" ? parametros?.tipologias.find((t) => t.id === item.esquadria?.tipologiaId) : undefined;
  const modelo = item.tipo === "VIDRO" && ehModelo(item.modeloPeca) ? item.modeloPeca : null;
  if (!modelo && !tipologia) return null;
  const l = medida(item.larguraCm, "largura");
  const a = medida(item.alturaCm, "altura");
  const produto = modelo ? MODELOS[modelo].produto : tipologia && tipologia.modelo !== "VIDRO_FIXO" ? tipologia.modelo : "VIDRO_AVULSO";
  const [larguraPadrao, alturaPadrao] = PROPORCAO[produto];
  return {
    ilustrativa: l === null || a === null,
    peca: {
      tipo: item.tipo,
      rotulo: tipologia ? tipologia.nome : rotuloDaFamilia(modelo!),
      folhas: tipologia ? tipologia.folhas : (item.folhas ?? null),
      corPerfil: parametros?.cores.find((c) => c.id === item.esquadria?.corId && item.tipo === "ESQUADRIA")?.nome ?? null,
      vidro,
      larguraCm: l ?? larguraPadrao,
      alturaCm: a ?? alturaPadrao,
      quantidade: 1,
      modelo: tipologia?.modelo ?? null,
      categoria: tipologia?.categoria ?? null,
      modeloPeca: modelo,
      corFerragem: modelo ? (item.corFerragem ?? null) : null,
    },
  };
}

/** Maquete do item em edição (HU-36, FR-006): acompanha cada escolha; só um 3D fica ativo na tela. */
export default function MaqueteItem({ item, vidro, parametros }: { item: ItemLocal; vidro: string; parametros: Parametros | null }) {
  const suportado = useSyncExternalStore(semInscricao, comWebgl, () => false);
  const [falhou, setFalhou] = useState(false);
  const webgl = suportado && !falhou;
  const falhar = useCallback(() => setFalhou(true), []);
  const dados = pecaDoItem(item, vidro, parametros);
  const chave = JSON.stringify(dados?.peca ?? null);
  // A cena só é refeita quando a peça muda, não a cada tecla em outro campo.
  const peca = useMemo(() => JSON.parse(chave) as ItemProjeto3d | null, [chave]);
  if (!dados || !peca) return null;
  return (
    <div className="maquete-item" data-maquete-item={peca.modeloPeca ?? peca.modelo ?? ""}>
      {webgl ? (
        <CenaSobDemanda item={peca} onFalha={falhar} />
      ) : (
        <p className="p3d-nota" data-sem-3d>
          {peca.modeloPeca ? descricaoProduto(peca.modeloPeca, peca.folhas ?? 1, peca.corFerragem) : peca.rotulo}
        </p>
      )}
      {dados.ilustrativa && <p className="p3d-nota">Medidas ilustrativas</p>}
    </div>
  );
}
