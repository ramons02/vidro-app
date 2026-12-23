import { fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";
import { propostaApi } from "../orcamento/apoio";
import type { StatusOrcamento } from "@/lib/orcamentos/tipos";

export const PNG_FALSO = "QUJD";

export const ASSINATURA = {
  assinadoEm: "2026-12-23T10:20:00-03:00",
  assinadoEmTexto: "23/12/2026 10:20",
  assinadoPor: "Maria Fernandes",
  codigoVerificacao: "3F9A-12BC-77D0-A1E4",
  imagemPng: PNG_FALSO,
};

/** Canvas simulado: o jsdom não desenha; os métodos de desenho viram espiões. */
export function canvasFalso() {
  const ctx = {
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    clearRect: vi.fn(),
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 0,
    lineCap: "",
    lineJoin: "",
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(`data:image/png;base64,${PNG_FALSO}`);
  return { ctx, toDataURL };
}

export function area(): HTMLElement {
  return screen.getByLabelText("Área de assinatura");
}

/** Um traço com ponteiro: toque, dois movimentos e soltar. */
export function tracar(el: HTMLElement = area(), tipo: "touch" | "mouse" | "pen" = "touch") {
  const base = { pointerId: 1, pointerType: tipo, button: 0 };
  fireEvent.pointerDown(el, { ...base, clientX: 10, clientY: 10 });
  fireEvent.pointerMove(el, { ...base, clientX: 40, clientY: 30 });
  fireEvent.pointerMove(el, { ...base, clientX: 80, clientY: 20 });
  fireEvent.pointerUp(el, { ...base, clientX: 80, clientY: 20 });
}

export const ROTA_PROPOSTA = (status: StatusOrcamento, assinatura: unknown = null) => ({
  metodo: "GET",
  caminho: /orcamentos\/41\/proposta$/,
  responder: () => ({ status: 200, corpo: { dados: propostaApi({ status, assinatura: assinatura as never }) } }),
});

export const ROTA_GET_ASSINATURA = (dados: unknown = ASSINATURA) => ({
  metodo: "GET",
  caminho: /orcamentos\/41\/assinatura$/,
  responder: () => ({ status: 200, corpo: { dados } }),
});

export const ROTA_POST_ASSINATURA = (resposta: { status: number; mensagem?: string; dados?: unknown } = { status: 201, mensagem: "Proposta assinada.", dados: ASSINATURA }) => ({
  metodo: "POST",
  caminho: /orcamentos\/41\/assinatura$/,
  responder: () => ({ status: resposta.status, corpo: { mensagem: resposta.mensagem, dados: resposta.dados } }),
});
