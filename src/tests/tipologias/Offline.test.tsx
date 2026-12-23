import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { incluirTipologiaLocal, lerTipologiasLocais, removerTipologiaLocal } from "@/lib/tipologias/cache";
import { tip } from "./apoio";
import { abrirForm, campo, respostaCriada } from "./apoioForm";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("formulário offline", () => {
  it("a prévia funciona e salvar avisa sem perder o que foi digitado", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const f = vi.spyOn(globalThis, "fetch");
    abrirForm();
    await userEvent.type(campo("Nome"), "Minha janela");
    await userEvent.clear(campo("Trespasse entre folhas (cm)"));
    await userEvent.type(campo("Trespasse entre folhas (cm)"), "6");
    expect(screen.getByRole("row", { name: /Folha travessa/ })).toHaveTextContent("106,0 cm");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(screen.getByText("Sem conexão. Conecte-se para salvar a tipologia.")).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
    expect(campo("Nome")).toHaveValue("Minha janela");
    expect(campo("Trespasse entre folhas (cm)")).toHaveValue("6");
    expect(screen.getByRole("button", { name: "Salvar tipologia" })).toBeEnabled();
  }, 20000);

  it("falha de rede ao salvar mantém os dados", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    abrirForm();
    await userEvent.type(campo("Nome"), "Minha janela");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(await screen.findByText("Sem conexão. Conecte-se para salvar a tipologia.")).toBeInTheDocument();
    expect(campo("Nome")).toHaveValue("Minha janela");
  });

  it("a cópia local acompanha o cadastro e a exclusão", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(respostaCriada());
    const { onSalvo } = abrirForm();
    await userEvent.type(campo("Nome"), "X");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    incluirTipologiaLocal(onSalvo.mock.calls[0][0]);
    expect(lerTipologiasLocais()?.[0].id).toBe(99);
    incluirTipologiaLocal(tip(5, "Outra"));
    removerTipologiaLocal(99);
    expect(lerTipologiasLocais()?.map((t) => t.id)).toEqual([5]);
  });
});
