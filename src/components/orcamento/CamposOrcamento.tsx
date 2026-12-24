"use client";
import { useId } from "react";
import { limitarEntradaDecimal } from "@/lib/decimal";
import { MSG_ORC } from "@/lib/orcamentos/entrada";
import type { ClienteLocal } from "@/lib/offline/clientes";
import { solicitarAoEscolherCliente, tipoDocumentoDe } from "@/lib/orcamentos/notaFiscal";
import NotaFiscalCampo from "./NotaFiscalCampo";
import { FORMAS_PAGAMENTO, formaValida, ROTULO_PAGAMENTO, type FormaPagamento } from "@/lib/orcamentos/pagamento";

export type DadosCampos = {
  clienteId: number | null;
  descricao: string;
  percentualInstalacao: string;
  validadeDias: string;
  /** Desconto em reais como digitado; vazio vale zero (HU-30). */
  desconto: string;
  formaPagamento: FormaPagamento | null;
  /** Pedido de nota fiscal (HU-29): desmarcado sem cliente, marcado ao escolher o cliente. */
  solicitarNf?: boolean;
};
export type ErrosCampos = Partial<Record<keyof DadosCampos, string>>;

type Props = {
  dados: DadosCampos;
  erros: ErrosCampos;
  /** Clientes ativos para escolher. */
  clientes: ClienteLocal[];
  /** Nome guardado no rascunho, usado quando o cliente não está mais na lista ativa. */
  clienteNome: string;
  clienteInativo: boolean;
  desabilitado: boolean;
  /** Esconde desconto e forma de pagamento (o orçamento novo ainda não tem itens). */
  semFinanceiro?: boolean;
  onAlterar: (parcial: Partial<DadosCampos> & { clienteNome?: string; clienteIdLocal?: string }) => void;
  onSair: (campo: keyof DadosCampos) => void;
};

/** Cliente, descrição da obra, instalação, validade, desconto e forma de pagamento: o cabeçalho do orçamento. */
export default function CamposOrcamento({ dados, erros, clientes, clienteNome, clienteInativo, desabilitado, semFinanceiro, onAlterar, onSair }: Props) {
  const id = useId();
  const liga = (c: keyof DadosCampos) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });
  const erro = (c: keyof DadosCampos) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const fora = dados.clienteId !== null && !clientes.some((c) => c.id === dados.clienteId);
  return (
    <div className="card">
      <div className="campo">
        <label htmlFor={`${id}-cliente`}>Cliente</label>
        <select
          id={`${id}-cliente`}
          className="f"
          value={dados.clienteId ?? ""}
          disabled={desabilitado}
          onChange={(e) => {
            const v = e.target.value === "" ? null : Number(e.target.value);
            const c = clientes.find((x) => x.id === v);
            // Cliente cadastrado sem conexão: o rascunho guarda o idLocal dele para a fila (HU-22, FR-026).
            onAlterar({
              clienteId: v,
              clienteNome: c?.nome ?? "",
              clienteIdLocal: c?.pendente && c.idLocal ? c.idLocal : undefined,
              solicitarNf: solicitarAoEscolherCliente(v),
            });
          }}
          onBlur={() => onSair("clienteId")}
          {...liga("clienteId")}
        >
          <option value="">Escolha o cliente</option>
          {fora && <option value={dados.clienteId ?? ""}>{clienteNome}</option>}
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        {erro("clienteId")}
        {clienteInativo && (
          <p className="campo-aviso">
            <span className="pill p-warn">{MSG_ORC.clienteInativo}</span>
          </p>
        )}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-descricao`}>Descrição da obra</label>
        <input
          id={`${id}-descricao`}
          className="f"
          maxLength={200}
          autoComplete="off"
          disabled={desabilitado}
          value={dados.descricao}
          onChange={(e) => onAlterar({ descricao: e.target.value })}
          onBlur={() => onSair("descricao")}
          {...liga("descricao")}
        />
        {erro("descricao")}
      </div>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-perc`}>Instalação (%)</label>
          <input
            id={`${id}-perc`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            disabled={desabilitado}
            value={dados.percentualInstalacao}
            onChange={(e) => onAlterar({ percentualInstalacao: limitarEntradaDecimal(e.target.value, 2).replace("-", "") })}
            onBlur={() => onSair("percentualInstalacao")}
            {...liga("percentualInstalacao")}
          />
          {erro("percentualInstalacao")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-validade`}>Validade (dias)</label>
          <input
            id={`${id}-validade`}
            className="f"
            inputMode="numeric"
            autoComplete="off"
            disabled={desabilitado}
            value={dados.validadeDias}
            onChange={(e) => onAlterar({ validadeDias: e.target.value.replace(/\D/g, "").slice(0, 3) })}
            onBlur={() => onSair("validadeDias")}
            {...liga("validadeDias")}
          />
          {erro("validadeDias")}
        </div>
      </div>
      {!desabilitado && (
        <NotaFiscalCampo
          solicitar={dados.solicitarNf}
          tipoDocumento={tipoDocumentoDe(dados.clienteId, clientes)}
          onAlterar={(v) => onAlterar({ solicitarNf: v })}
        />
      )}
      {!semFinanceiro && (
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-desconto`}>Desconto (R$)</label>
          <input
            id={`${id}-desconto`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            disabled={desabilitado}
            value={dados.desconto}
            onChange={(e) => onAlterar({ desconto: limitarEntradaDecimal(e.target.value, 2).replace("-", "") })}
            onBlur={() => onSair("desconto")}
            {...liga("desconto")}
          />
          {erro("desconto")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-pagamento`}>Forma de pagamento</label>
          <select
            id={`${id}-pagamento`}
            className="f"
            disabled={desabilitado}
            value={dados.formaPagamento ?? ""}
            onChange={(e) => onAlterar({ formaPagamento: formaValida(e.target.value) ? e.target.value : null })}
            onBlur={() => onSair("formaPagamento")}
            {...liga("formaPagamento")}
          >
            <option value="">Não informada</option>
            {FORMAS_PAGAMENTO.map((f) => (
              <option key={f} value={f}>
                {ROTULO_PAGAMENTO[f]}
              </option>
            ))}
          </select>
          {erro("formaPagamento")}
        </div>
      </div>
      )}
    </div>
  );
}
