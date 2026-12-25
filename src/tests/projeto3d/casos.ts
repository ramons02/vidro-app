import type { ItemProjeto3d } from "@/lib/projeto3d/tipos";
import type { FamiliaMaquete } from "@/lib/projeto3d/maquete";

const esq = (rotulo: string, folhas: number | null, l: number, a: number, modelo: string, extra: Partial<ItemProjeto3d> = {}): ItemProjeto3d => ({
  tipo: "ESQUADRIA",
  rotulo,
  folhas,
  corPerfil: "Natural anodizado",
  quantidade: 1,
  vidro: "Temperado incolor 8mm",
  larguraCm: l,
  alturaCm: a,
  modelo,
  categoria: "ALUMINIO",
  ...extra,
});
const vid = (nome: string, l: number, a: number, folhas: number | null = null): ItemProjeto3d => ({ tipo: "VIDRO", rotulo: `Vidro ${nome}`, folhas, corPerfil: null, quantidade: 1, vidro: nome, larguraCm: l, alturaCm: a, modelo: null, categoria: null });

/** Um caso por família (todas as 21), com o nome como a vidraçaria o cadastraria. */
export const CASOS: { familia: FamiliaMaquete; titulo: string; item: ItemProjeto3d }[] = [
  { familia: "janela-correr", titulo: "Janela 2 folhas", item: esq("Janela 2 folhas", 2, 150, 100, "JANELA", { corPerfil: "Branco" }) },
  { familia: "janela-correr", titulo: "Janela 3 folhas", item: esq("Janela 3 folhas", 3, 180, 100, "JANELA") },
  { familia: "janela-correr", titulo: "Janela 4 folhas", item: esq("Janela 4 folhas", 4, 240, 110, "JANELA") },
  { familia: "janela-correr", titulo: "Janela 6 folhas", item: esq("Janela de correr 6 folhas", 6, 360, 110, "JANELA") },
  { familia: "janela-maximar", titulo: "Maxim-ar", item: esq("Maxim-ar", 1, 80, 60, "JANELA") },
  { familia: "janela-basculante", titulo: "Basculante", item: esq("Janela basculante", 1, 80, 60, "JANELA") },
  { familia: "janela-pivotante", titulo: "Janela pivotante", item: esq("Janela pivotante", 1, 80, 100, "JANELA") },
  { familia: "janela-fixa", titulo: "Janela fixa", item: esq("Janela fixa", 1, 120, 80, "JANELA") },
  { familia: "janela-abrir", titulo: "Janela de abrir", item: esq("Janela de abrir 2 folhas", 2, 120, 100, "JANELA") },
  { familia: "porta-abrir", titulo: "Porta de abrir", item: esq("Porta de abrir", 1, 90, 210, "PORTA") },
  { familia: "porta-correr", titulo: "Porta de correr", item: esq("Porta de correr", 2, 180, 210, "PORTA") },
  { familia: "porta-pivotante", titulo: "Porta pivotante", item: esq("Porta pivotante", 1, 100, 220, "PORTA") },
  { familia: "porta-camarao", titulo: "Porta camarao", item: esq("Porta camarão 4 folhas", 4, 240, 210, "PORTA") },
  { familia: "box-frontal", titulo: "Box frontal", item: vid("Temperado incolor 8mm Box frontal", 120, 190, 2) },
  { familia: "box-canto", titulo: "Box de canto", item: vid("Temperado incolor 8mm Box de canto", 120, 190, 3) },
  { familia: "box-abrir", titulo: "Box de abrir", item: vid("Temperado incolor 8mm Box de abrir", 90, 190, 2) },
  { familia: "guarda-corpo", titulo: "Guarda-corpo", item: vid("Temperado incolor 10mm Guarda-corpo", 300, 110, 3) },
  { familia: "sacada", titulo: "Sacada", item: vid("Temperado incolor 8mm Sacada", 360, 220, 6) },
  { familia: "divisoria", titulo: "Divisoria", item: vid("Temperado incolor 8mm Divisória", 300, 210, 2) },
  { familia: "vitrine", titulo: "Vitrine", item: vid("Temperado incolor 6mm Vitrine", 120, 180, 1) },
  { familia: "fachada", titulo: "Fachada", item: vid("Temperado incolor 10mm Fachada", 480, 300, 1) },
  { familia: "vidro-liso", titulo: "Vidro liso", item: vid("Temperado incolor 8mm", 120, 190) },
  { familia: "espelho", titulo: "Espelho lapidado", item: vid("Espelho lapidado 4mm", 80, 160) },
  { familia: "tampo", titulo: "Tampo de mesa", item: vid("Incolor bisotê 10mm Tampo de mesa", 140, 80) },
];
