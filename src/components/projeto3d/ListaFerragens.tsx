"use client";
import { useMemo } from "react";
import { acharMaterial, listaDaMaquete, type GrupoLista, type ItemLista } from "@/lib/projeto3d/ferragens";
import { montarModelo, rotuloDaFamilia, type EstiloMaquete, type FamiliaMaquete } from "@/lib/projeto3d/maquete";
import { MSG_3D, type ItemProjeto3d } from "@/lib/projeto3d/tipos";

type Corte = { peca: string; perfil: string; quantidade: number; medidaCm: string };
type Material = { nome: string; categoria: string };

type Props = {
  item: ItemProjeto3d;
  como?: FamiliaMaquete | null;
  estilo?: EstiloMaquete | null;
  /** Só no sistema: cortes do orçamento (perfis) e materiais cadastrados para o vínculo. */
  cortes?: Corte[] | null;
  materiais?: Material[] | null;
};

const GRUPOS: GrupoLista[] = ["Perfis", "Vidro", "Ferragens", "Vedação", "Acabamento", "Instalação"];

/**
 * Lista de perfis, ferragens e vedações da peça (HU-33, FR-005 a FR-007): tabela com legenda, legível por leitor de
 * tela e também sem WebGL. Sem preço, custo ou dado do cliente. O vínculo com Materiais só aparece no sistema.
 */
export default function ListaFerragens({ item, como, estilo, cortes, materiais }: Props) {
  const { modelo, lista } = useMemo(() => {
    const m = montarModelo(item, como, estilo);
    return { modelo: m, lista: listaDaMaquete(m, item, cortes) };
  }, [item, como, estilo, cortes]);
  const comVinculo = !!materiais;
  const vinculo = (x: ItemLista) => (materiais ? acharMaterial(x, materiais)?.nome ?? "" : "");
  const doOrcamento = !!cortes && cortes.length > 0;

  return (
    <section className="p3d-lista" aria-labelledby="p3d-lista-titulo" data-lista-ferragens>
      <h2 id="p3d-lista-titulo">Ferragens e perfis</h2>
      <p className="p3d-nota" role="note">
        {doOrcamento ? MSG_3D.listaOrcamento : MSG_3D.listaSugerida}
      </p>
      <div className="p3d-tabela">
        <table>
          <caption>
            Perfis, ferragens e vedações de {rotuloDaFamilia(modelo.familia).toLowerCase()}, {item.quantidade} {item.quantidade === 1 ? "peça" : "peças"} no item
          </caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Por peça</th>
              <th scope="col">No item</th>
              {comVinculo && <th scope="col">Material cadastrado</th>}
            </tr>
          </thead>
          {GRUPOS.filter((g) => lista.some((x) => x.grupo === g)).map((g) => (
            <tbody key={g}>
              <tr>
                <th scope="rowgroup" colSpan={comVinculo ? 4 : 3} className="p3d-grupo">
                  {g}
                </th>
              </tr>
              {lista
                .filter((x) => x.grupo === g)
                .map((x) => (
                  <tr key={x.chave}>
                    <th scope="row">
                      {x.nome}
                      {x.medida ? <span className="p3d-medida"> {x.medida}</span> : null}
                    </th>
                    <td>{x.porPeca}</td>
                    <td>{x.noItem}</td>
                    {comVinculo && <td>{vinculo(x) || "Não cadastrado"}</td>}
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
