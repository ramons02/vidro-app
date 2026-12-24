import { formatarMoeda } from "@/lib/decimal";
import { rotuloPagamento } from "@/lib/orcamentos/pagamento";
import { MSG_PROPOSTA, type PropostaView } from "@/lib/propostas/tipos";

/** "15.00" vira "15"; "12.50" vira "12,5". */
function rotuloPercentual(p: string): string {
  const [i, f = ""] = p.split(".");
  const frac = f.replace(/0+$/, "");
  return frac ? `${i},${frac}` : i;
}

/** A folha da proposta: logo, número, validade, cliente, obra, itens, instalação, total e slogan. Sem dados de contato. */
export default function PropostaFolha({ proposta: p }: { proposta: PropostaView }) {
  return (
    <article className="folha" aria-label="Proposta">
      <header className="folha-topo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" />
        <div>
          <h3>Arte Vidros</h3>
          <span>Proposta comercial {p.numeroFormatado ?? "Sem número"}</span>
          <span>{p.validadeTexto}</span>
        </div>
      </header>
      {p.status === "RASCUNHO" && <p className="folha-aviso">{MSG_PROPOSTA.rascunho}</p>}
      <p>
        <b>Cliente:</b> {p.clienteNome}
      </p>
      <p>
        <b>Obra:</b> {p.descricao}
      </p>
      <div className="folha-itens">
        {p.itens.map((i) => (
          <div className="folha-item" key={i.posicao}>
            <div className="grow">
              <div className="t">{i.descricao}</div>
              <div className="d">{i.detalhe}</div>
            </div>
            <div className="v">{formatarMoeda(i.valor)}</div>
          </div>
        ))}
      </div>
      <div className="folha-totais">
        <div>
          <span>Valor dos itens</span>
          <span>{formatarMoeda(p.valorItens)}</span>
        </div>
        <div>
          <span>Instalação ({rotuloPercentual(p.percentualInstalacao)}%)</span>
          <span>{formatarMoeda(p.valorInstalacao)}</span>
        </div>
        {Number(p.desconto) > 0 && (
          <div>
            <span>Desconto</span>
            <span>- {formatarMoeda(p.desconto)}</span>
          </div>
        )}
        <div className="big">
          <span>Total</span>
          <span>{formatarMoeda(p.valorTotal)}</span>
        </div>
      </div>
      {p.formaPagamento && (
        <p>
          <b>Forma de pagamento:</b> {rotuloPagamento(p.formaPagamento)}
        </p>
      )}
      <p className="folha-slogan">{MSG_PROPOSTA.slogan}</p>
    </article>
  );
}

