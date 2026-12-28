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

const MAT = "Temperado incolor 8mm";
/** Item de vidro temperado como a vidraçaria o orçaria (HU-11): material com o nome do produto, sem tipologia. */
const blindex = (produto: string, folhas: number | null, l: number, a: number, espessura = "8mm"): ItemProjeto3d => vid(`Temperado incolor ${espessura} ${produto}`, l, a, folhas);

/** Um caso por família (todas as 21), no padrão Blindex: vidro temperado com alumínio só de fixação (HU-34). */
export const CASOS: { familia: FamiliaMaquete; titulo: string; item: ItemProjeto3d }[] = [
  { familia: "janela-correr", titulo: "Janela 2 folhas", item: blindex("Janela de correr 2 folhas", 2, 150, 100) },
  { familia: "janela-correr", titulo: "Janela 3 folhas", item: blindex("Janela de correr 3 folhas", 3, 180, 100) },
  { familia: "janela-correr", titulo: "Janela 4 folhas", item: blindex("Janela de correr 4 folhas", 4, 240, 110) },
  { familia: "janela-correr", titulo: "Janela 6 folhas", item: blindex("Janela de correr 6 folhas", 6, 360, 110) },
  { familia: "janela-maximar", titulo: "Maxim-ar", item: blindex("Janela maxim-ar", 1, 80, 60) },
  { familia: "janela-basculante", titulo: "Basculante", item: blindex("Janela basculante", 1, 80, 60) },
  { familia: "janela-pivotante", titulo: "Janela pivotante", item: blindex("Janela pivotante", 1, 80, 100) },
  { familia: "janela-fixa", titulo: "Janela fixa", item: blindex("Janela fixa", 1, 120, 80) },
  { familia: "janela-abrir", titulo: "Janela de abrir", item: blindex("Janela de abrir 2 folhas", 2, 120, 100) },
  { familia: "porta-abrir", titulo: "Porta de abrir", item: blindex("Porta de abrir", 1, 90, 210, "10mm") },
  { familia: "porta-correr", titulo: "Porta de correr", item: blindex("Porta de correr", 2, 180, 210, "10mm") },
  { familia: "porta-pivotante", titulo: "Porta pivotante", item: blindex("Porta pivotante", 1, 100, 220, "10mm") },
  { familia: "porta-camarao", titulo: "Porta camarao", item: blindex("Porta camarão 4 folhas", 4, 240, 210) },
  { familia: "box-frontal", titulo: "Box frontal", item: blindex("Box frontal", 2, 120, 190) },
  { familia: "box-canto", titulo: "Box de canto", item: blindex("Box de canto", 3, 120, 190) },
  { familia: "box-abrir", titulo: "Box de abrir", item: blindex("Box de abrir", 2, 90, 190) },
  { familia: "guarda-corpo", titulo: "Guarda-corpo", item: blindex("Guarda-corpo", 3, 300, 110, "10mm") },
  { familia: "sacada", titulo: "Sacada", item: blindex("Sacada", 6, 360, 220) },
  { familia: "divisoria", titulo: "Divisoria", item: blindex("Divisória", 2, 300, 210) },
  { familia: "vitrine", titulo: "Vitrine", item: blindex("Vitrine", 1, 120, 180, "6mm") },
  { familia: "fachada", titulo: "Fachada", item: blindex("Fachada", 1, 480, 300, "10mm") },
  { familia: "vidro-liso", titulo: "Vidro liso", item: vid(MAT, 120, 190) },
  { familia: "espelho", titulo: "Espelho lapidado", item: vid("Espelho lapidado 4mm", 80, 160) },
  { familia: "tampo", titulo: "Tampo de mesa", item: vid("Incolor bisotê 10mm Tampo de mesa", 140, 80) },
];

/** Esquadrias de alumínio cadastradas (HU-12): a maquete da HU-33 continua com marco e moldura. */
export const CASOS_ALUMINIO: { familia: FamiliaMaquete; titulo: string; item: ItemProjeto3d }[] = [
  { familia: "janela-correr", titulo: "Esquadria Janela 2 folhas", item: esq("Janela 2 folhas", 2, 150, 100, "JANELA", { corPerfil: "Branco" }) },
  { familia: "janela-correr", titulo: "Esquadria Janela 4 folhas", item: esq("Janela 4 folhas", 4, 240, 110, "JANELA") },
  { familia: "janela-maximar", titulo: "Esquadria Maxim-ar", item: esq("Maxim-ar", 1, 80, 60, "JANELA") },
  { familia: "janela-abrir", titulo: "Esquadria Janela de abrir", item: esq("Janela de abrir 2 folhas", 2, 120, 100, "JANELA") },
  { familia: "porta-abrir", titulo: "Esquadria Porta de abrir", item: esq("Porta de abrir", 1, 90, 210, "PORTA") },
  { familia: "porta-correr", titulo: "Esquadria Porta de correr", item: esq("Porta de correr", 2, 180, 210, "PORTA") },
];
