import type { ItemProjeto3d } from "../tipos";

export type FamiliaMaquete =
  | "janela-correr"
  | "janela-maximar"
  | "janela-basculante"
  | "janela-pivotante"
  | "janela-fixa"
  | "janela-abrir"
  | "porta-abrir"
  | "porta-correr"
  | "porta-pivotante"
  | "porta-camarao"
  | "box-frontal"
  | "box-canto"
  | "box-abrir"
  | "guarda-corpo"
  | "sacada"
  | "divisoria"
  | "vitrine"
  | "fachada"
  | "vidro-liso"
  | "espelho"
  | "tampo";

export const FAMILIAS: { valor: FamiliaMaquete; rotulo: string; grupo: string }[] = [
  { valor: "janela-correr", rotulo: "Janela de correr", grupo: "Janelas" },
  { valor: "janela-maximar", rotulo: "Janela maxim-ar", grupo: "Janelas" },
  { valor: "janela-basculante", rotulo: "Janela basculante", grupo: "Janelas" },
  { valor: "janela-pivotante", rotulo: "Janela pivotante", grupo: "Janelas" },
  { valor: "janela-fixa", rotulo: "Janela fixa", grupo: "Janelas" },
  { valor: "janela-abrir", rotulo: "Janela de abrir", grupo: "Janelas" },
  { valor: "porta-abrir", rotulo: "Porta de abrir", grupo: "Portas" },
  { valor: "porta-correr", rotulo: "Porta de correr", grupo: "Portas" },
  { valor: "porta-pivotante", rotulo: "Porta pivotante", grupo: "Portas" },
  { valor: "porta-camarao", rotulo: "Porta camarão", grupo: "Portas" },
  { valor: "box-frontal", rotulo: "Box frontal", grupo: "Box" },
  { valor: "box-canto", rotulo: "Box de canto", grupo: "Box" },
  { valor: "box-abrir", rotulo: "Box de abrir", grupo: "Box" },
  { valor: "guarda-corpo", rotulo: "Guarda-corpo", grupo: "Guarda-corpo e sacada" },
  { valor: "sacada", rotulo: "Sacada e cortina de vidro", grupo: "Guarda-corpo e sacada" },
  { valor: "divisoria", rotulo: "Divisória", grupo: "Outros" },
  { valor: "vitrine", rotulo: "Vitrine", grupo: "Outros" },
  { valor: "fachada", rotulo: "Fachada e pele de vidro", grupo: "Outros" },
  { valor: "vidro-liso", rotulo: "Vidro liso", grupo: "Vidro liso, espelho e tampo" },
  { valor: "espelho", rotulo: "Espelho", grupo: "Vidro liso, espelho e tampo" },
  { valor: "tampo", rotulo: "Tampo", grupo: "Vidro liso, espelho e tampo" },
];

/** Estilo da maquete: vidro temperado Blindex (alumínio só de fixação) ou esquadria de alumínio cadastrada (HU-34). */
export type EstiloMaquete = "blindex" | "aluminio";

export const ESTILOS: { valor: EstiloMaquete; rotulo: string }[] = [
  { valor: "blindex", rotulo: "Vidro temperado (Blindex)" },
  { valor: "aluminio", rotulo: "Esquadria de alumínio" },
];

/**
 * Estilo do item (research D2): só a esquadria de alumínio cadastrada (tipologia de alumínio, HU-12) tem moldura; todo o
 * resto é vidro temperado Blindex, com o vidro como peça principal. Para mudar o padrão, altere só esta função.
 */
export function estiloDoItem(item: Pick<ItemProjeto3d, "tipo"> & { categoria?: string | null }): EstiloMaquete {
  if (item.categoria === "VIDRO_TEMPERADO" || item.categoria === "VIDRO_COMUM") return "blindex";
  if (item.categoria === "ALUMINIO" || item.tipo === "ESQUADRIA") return "aluminio";
  return "blindex";
}

export const rotuloDaFamilia = (f: FamiliaMaquete) => FAMILIAS.find((x) => x.valor === f)?.rotulo ?? f;

/** Texto sem acento e em minúsculas, para procurar palavras-chave no nome. */
export const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type Entrada = Pick<ItemProjeto3d, "tipo" | "rotulo" | "vidro" | "folhas"> & {
  modelo?: string | null;
  categoria?: string | null;
  modeloPeca?: string | null;
};

/**
 * Escolhe a família da maquete (research D2): palavra-chave do nome (a mais específica primeiro), depois o modelo da
 * tipologia, depois as folhas. No item de vidro o nome do material faz o papel do nome da tipologia.
 */
export function resolverFamilia(item: Entrada): FamiliaMaquete {
  // O modelo escolhido no item vale mais que qualquer dedução pelo nome (HU-36).
  const escolhido = FAMILIAS.find((f) => f.valor === item.modeloPeca);
  if (escolhido) return escolhido.valor;
  const t = normalizar(item.rotulo);
  const modelo = item.modelo ?? null;
  const n = item.folhas && item.folhas >= 1 ? item.folhas : 1;
  if (/guarda.?corpo|corrimao/.test(t)) return "guarda-corpo";
  if (/fachada|pele de vidro/.test(t)) return "fachada";
  if (/sacada|cortina/.test(t)) return "sacada";
  if (/camar/.test(t)) return "porta-camarao";
  if (/vitrine/.test(t)) return "vitrine";
  if (/divis/.test(t)) return "divisoria";
  if (/espelho/.test(t)) return "espelho";
  if (/tampo|\bmesa\b/.test(t)) return "tampo";
  if (/\bbox\b|chuveiro|banheiro/.test(t) || modelo === "BOX") {
    if (/canto/.test(t)) return "box-canto";
    if (/abrir|pivot/.test(t)) return "box-abrir";
    return "box-frontal";
  }
  if (/\bporta\b|portas/.test(t) || modelo === "PORTA") {
    if (/pivot/.test(t)) return "porta-pivotante";
    if (/correr/.test(t)) return "porta-correr";
    if (/abrir/.test(t)) return "porta-abrir";
    return n >= 2 && item.tipo === "ESQUADRIA" ? "porta-correr" : "porta-abrir";
  }
  if (/maxim/.test(t)) return "janela-maximar";
  if (/basculante/.test(t)) return "janela-basculante";
  if (/pivot/.test(t)) return "janela-pivotante";
  if (/\bfix[oa]\b/.test(t)) return "janela-fixa";
  if (/janela|vitro/.test(t) || modelo === "JANELA" || item.tipo === "ESQUADRIA") {
    if (/abrir/.test(t)) return "janela-abrir";
    return /correr/.test(t) || n >= 2 ? "janela-correr" : "janela-abrir";
  }
  return "vidro-liso";
}
