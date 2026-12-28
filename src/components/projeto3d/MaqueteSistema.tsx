"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { ESTILOS, estiloDoItem, FAMILIAS, resolverFamilia, rotuloDaFamilia, type EstiloMaquete, type FamiliaMaquete } from "@/lib/projeto3d/maquete";
import { MSG_3D, type ItemProjeto3d } from "@/lib/projeto3d/tipos";
import { listarMateriais } from "@/lib/materiais/api";
import ListaFerragens from "./ListaFerragens";

const Cena3d = dynamic(() => import("./Cena3d"), { ssr: false, loading: () => <div className="cena3d" aria-busy="true" /> });

export type ItemDaMaquete = {
  id: number;
  item: ItemProjeto3d;
  cortes: { peca: string; perfil: string; quantidade: number; medidaCm: string }[] | null;
};

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/**
 * Maquete 3D pronta da peça no sistema (HU-33): escolhe o item, ver como outro modelo (só na tela), afastar as peças e a
 * lista de ferragens com o material cadastrado. Sem WebGL, mostra as medidas e a lista em texto.
 */
export default function MaqueteSistema({ itens, webgl, onFalha }: { itens: ItemDaMaquete[]; webgl: boolean; onFalha: () => void }) {
  const [indice, setIndice] = useState(0);
  const [como, setComo] = useState<FamiliaMaquete | "">("");
  const [estilo, setEstilo] = useState<EstiloMaquete | "">("");
  const [explodir, setExplodir] = useState(false);
  const [reinicio, setReinicio] = useState(0);
  const [materiais, setMateriais] = useState<{ nome: string; categoria: string }[] | null>(null);

  useEffect(() => {
    let vivo = true;
    void listarMateriais().then((r) => {
      if (vivo && r.ok && r.dados) setMateriais(r.dados.filter((m) => m.ativo).map((m) => ({ nome: m.nome, categoria: m.categoria })));
    });
    return () => {
      vivo = false;
    };
  }, []);

  const atual = itens[Math.min(indice, itens.length - 1)];
  const familiaDoItem = useMemo(() => (atual ? resolverFamilia(atual.item) : "vidro-liso"), [atual]);
  const estiloDoItemAtual = atual ? estiloDoItem(atual.item) : "blindex";
  if (!atual) return null;
  const { item } = atual;
  const escolhida: FamiliaMaquete | null = como || null;
  const estiloEscolhido: EstiloMaquete | null = estilo || null;
  const rotuloEstilo = (e: EstiloMaquete) => ESTILOS.find((x) => x.valor === e)?.rotulo ?? e;

  return (
    <div className="p3d-bloco" data-maquete-sistema>
      <h3>Maquete 3D da peça</h3>
      <div className="p3d-controles">
        {itens.length > 1 && (
          <div>
            <label htmlFor="maq-item">Item da maquete</label>
            <select id="maq-item" className="f" value={indice} onChange={(e) => { setIndice(Number(e.target.value)); setComo(""); setEstilo(""); }}>
              {itens.map((i, n) => (
                <option key={i.id} value={n}>
                  Item {n + 1} de {itens.length}: {i.item.rotulo}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="maq-como">Ver como</label>
          <select id="maq-como" className="f" data-como value={como} onChange={(e) => setComo(e.target.value as FamiliaMaquete | "")}>
            <option value="">{`Modelo do item: ${rotuloDaFamilia(familiaDoItem)}`}</option>
            {FAMILIAS.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.grupo}: {f.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="maq-estilo">Estilo</label>
          <select id="maq-estilo" className="f" data-estilo value={estilo} onChange={(e) => setEstilo(e.target.value as EstiloMaquete | "")}>
            <option value="">{`Do item: ${rotuloEstilo(estiloDoItemAtual)}`}</option>
            {ESTILOS.map((e) => (
              <option key={e.valor} value={e.valor}>
                {e.rotulo}
              </option>
            ))}
          </select>
        </div>
        {webgl && (
          <>
            <button type="button" className="p3d-btn" onClick={() => setReinicio((n) => n + 1)}>
              Reiniciar vista
            </button>
            <button type="button" className="p3d-btn" aria-pressed={explodir} onClick={() => setExplodir((v) => !v)}>
              Afastar as peças
            </button>
          </>
        )}
      </div>
      {webgl ? (
        <Cena3d item={item} como={escolhida} estilo={estiloEscolhido} explodir={explodir} reinicio={reinicio} onFalha={onFalha} />
      ) : (
        <p className="aviso" role="status" data-sem-webgl>
          {MSG_3D.semWebgl}
        </p>
      )}
      <p className="p3d-nota">
        {item.rotulo}: {fmt(item.larguraCm)} por {fmt(item.alturaCm)} cm, vidro {item.vidro}
        {item.corPerfil ? `, perfil ${item.corPerfil}` : ""}. {escolhida || estiloEscolhido ? "Visualização em outro modelo ou estilo, sem gravar." : MSG_3D.ilustracao}
      </p>
      <ListaFerragens item={item} como={escolhida} estilo={estiloEscolhido} cortes={atual.cortes} materiais={materiais} />
    </div>
  );
}
