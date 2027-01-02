/** Item como a visualização 3D o usa: só o necessário para desenhar e descrever a peça (FR-007). */
export type ItemProjeto3d = {
  tipo: "VIDRO" | "ESQUADRIA";
  rotulo: string;
  folhas: number | null;
  corPerfil: string | null;
  vidro: string;
  larguraCm: number;
  alturaCm: number;
  quantidade: number;
  /** Modelo e categoria da tipologia (HU-33); ausentes em item de vidro e em API antiga. */
  modelo?: string | null;
  categoria?: string | null;
  /** Modelo e cor das ferragens escolhidos no item (HU-36); ausentes em item antigo e em API antiga. */
  modeloPeca?: string | null;
  corFerragem?: string | null;
};

/** Posição da peça sobre a foto: x e y são o centro e largura a largura dela, em frações da foto; ângulos em graus. */
export type Posicao = { x: number; y: number; largura: number; rotacao: number; giro: number };

export type AmbientePublico = Posicao & { indiceItem: number; larguraPx: number; alturaPx: number };

export type ProjetoPublico = { empresa: string; itens: ItemProjeto3d[]; ambiente: AmbientePublico | null };

export type EstadoLink = "NAO_CRIADO" | "VIGENTE" | "DESATIVADO";

export type FotoAmbiente = { larguraPx: number; alturaPx: number };

export type EstadoProjeto3d = {
  estado: EstadoLink;
  url: string | null;
  foto: FotoAmbiente | null;
  posicao: (Posicao & { itemId: number }) | null;
};

export const MSG_3D = {
  invalido: "Link inválido ou expirado.",
  semConexao: "Sem conexão. A visualização 3D exige conexão.",
  falha: "Não foi possível carregar o projeto. Tente novamente.",
  semWebgl: "Este aparelho não consegue mostrar o 3D. Veja as medidas abaixo.",
  listaSugerida: "Lista sugerida para este modelo. Confirme as ferragens reais antes de comprar.",
  listaOrcamento: "Os perfis vêm do orçamento; as ferragens são sugeridas para este modelo. Confirme antes de comprar.",
  ilustracao: "Ilustração gerada a partir das medidas do orçamento. Cores e acabamentos podem variar.",
  avisoFoto: "A foto aparece para quem tiver o link. Evite pessoas e documentos.",
  qrSemConexao: "O QR Code 3D exige conexão.",
  qrSincronizar: "Sincronize o orçamento para gerar o QR Code 3D.",
  qrFalha: "Não foi possível carregar o link 3D. Tente novamente.",
  desativado: "O link 3D está desativado.",
  pdfAntigo: "O QR Code dos PDFs já enviados aponta para o link anterior, que deixou de funcionar. Envie a proposta de novo.",
  ambienteSemConexao: "A foto e a posição da peça exigem conexão.",
  ambienteFalha: "Não foi possível concluir agora. Tente novamente.",
} as const;

/** Converte número ou texto decimal (com ponto) da API em número; valor inválido vira 0. */
export function numero(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
