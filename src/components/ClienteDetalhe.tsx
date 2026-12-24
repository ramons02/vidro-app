"use client";
import { useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import {
  buscarCliente,
  type ClienteCompleto,
  desativarCliente,
  historicoCliente,
  MSG_CLIENTES,
  reativarCliente,
  removerCliente,
  type HistoricoItem,
} from "@/lib/clientes/api";
import { mascararDocumento } from "@/lib/clientes/documento";
import { formatarTelefone } from "@/lib/clientes/telefone";
import type { ClienteLocal } from "@/lib/offline/clientes";
import MarcaPendente from "./offline/MarcaPendente";
import { formatarMoeda } from "@/lib/decimal";
import { textoDaFalha, type Resultado } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";

function dataCurta(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR");
}

/** Detalhe do cliente: dados, histórico de orçamentos e obras, editar, desativar, reativar e remover. */
export default function ClienteDetalhe({
  cliente,
  onEditar,
  onFechar,
  onMudou,
  onRemovido,
}: {
  cliente: ClienteLocal;
  onEditar: () => void;
  onFechar: () => void;
  /** Chamado depois de desativar ou reativar, para a lista recarregar. */
  onMudou: (mensagem: string) => void;
  onRemovido: (mensagem: string) => void;
}) {
  const online = useOnline();
  const [historico, setHistorico] = useState<HistoricoItem[] | null>(null);
  const [falhaHist, setFalhaHist] = useState("");
  const [aviso, setAviso] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [oferecerDesativar, setOferecerDesativar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);
  // Documento e endereço completo só vêm do servidor e ficam apenas nesta tela, nunca na cópia local (HU-30, FR-004).
  const [completo, setCompleto] = useState<ClienteCompleto | null>(null);

  useEffect(() => {
    if (cliente.pendente || !navigator.onLine) return;
    let vivo = true;
    void buscarCliente(cliente.id).then((r) => {
      if (vivo && r.ok && r.dados) setCompleto(r.dados);
    });
    return () => {
      vivo = false;
    };
  }, [cliente.id, cliente.pendente]);

  useEffect(() => {
    // Cliente ainda não enviado não tem histórico no servidor.
    if (cliente.pendente) return;
    let vivo = true;
    void historicoCliente(cliente.id).then((r) => {
      if (!vivo) return;
      if (r.ok) setHistorico(r.dados ?? []);
      else if (r.tipo === "sessao") expirarSessao(MSG.sessao);
      else setFalhaHist(textoDaFalha(r));
    });
    return () => {
      vivo = false;
    };
  }, [cliente.id, cliente.pendente]);

  async function agir<T>(pedido: () => Promise<Resultado<T>>, aoSucesso: (m: string) => void) {
    if (emAcao.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_CLIENTES.semConexao);
    emAcao.current = true;
    setOcupado(true);
    const r = await pedido();
    if (r.ok) {
      aoSucesso(r.mensagem);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setAviso(textoDaFalha(r));
      const dados = r.dados as { podeDesativar?: boolean } | undefined;
      setOferecerDesativar(r.tipo === "conflito" && dados?.podeDesativar === true);
      setConfirmando(false);
    }
    emAcao.current = false;
    setOcupado(false);
  }

  const alternar = () =>
    agir(
      () => (cliente.ativo ? desativarCliente(cliente.id) : reativarCliente(cliente.id)),
      (m) => onMudou(m || (cliente.ativo ? "Cliente desativado." : "Cliente reativado.")),
    );

  const remover = () =>
    agir(
      () => removerCliente(cliente.id),
      (m) => onRemovido(m || "Cliente removido."),
    );

  return (
    <section className="card detalhe" aria-label="Detalhe do cliente">
      <div className="detalhe-topo">
        <h3>Cliente</h3>
        <button type="button" className="lnk" onClick={onFechar}>
          Fechar
        </button>
      </div>
      <p className="detalhe-nome">
        {cliente.nome}
        {!cliente.ativo && <span className="pill p-bad"> Desativado</span>}
      </p>
      <dl className="dados">
        <dt>Telefone</dt>
        <dd>{cliente.telefone ? formatarTelefone(cliente.telefone) : "Não informado"}</dd>
        <dt>E-mail</dt>
        <dd>{cliente.email || "Não informado"}</dd>
        <dt>Documento</dt>
        <dd>
          {completo?.documento
            ? `${cliente.tipoDocumento ?? ""} ${mascararDocumento(completo.documento)}`.trim()
            : cliente.tipoDocumento
              ? `${cliente.tipoDocumento} informado`
              : "Não informado"}
        </dd>
        <dt>Logradouro</dt>
        <dd>{cliente.endereco || "Não informado"}</dd>
        <dt>Número</dt>
        <dd>{completo?.numero || "Não informado"}</dd>
        <dt>Bairro</dt>
        <dd>{completo?.bairro || "Não informado"}</dd>
        <dt>Cidade</dt>
        <dd>{cliente.cidade || "Não informado"}</dd>
        <dt>UF</dt>
        <dd>{completo?.uf || "Não informado"}</dd>
        <dt>CEP</dt>
        <dd>{completo?.cep ? `${completo.cep.slice(0, 5)}-${completo.cep.slice(5)}` : "Não informado"}</dd>
      </dl>

      <MarcaPendente visivel={!!cliente.pendente} />

      <h3>Histórico</h3>
      {cliente.pendente && <p className="vazio">{MSG_CLIENTES.semHistorico}</p>}
      {!cliente.pendente && falhaHist && <p className="vazio">{falhaHist}</p>}
      {!cliente.pendente && !falhaHist && historico === null && <p className="vazio">Carregando histórico…</p>}
      {!cliente.pendente && historico && historico.length === 0 && <p className="vazio">{MSG_CLIENTES.semHistorico}</p>}
      {!cliente.pendente && historico && historico.length > 0 && (
        <ul className="historico">
          {historico.map((h) => (
            <li key={`${h.tipo}-${h.id}`}>
              <div className="grow">
                <div className="t">{h.titulo}</div>
                <div className="d">
                  {h.tipo === "ORCAMENTO" ? "Orçamento" : "Obra"} · {h.situacao} · {dataCurta(h.data)}
                </div>
              </div>
              {h.valor && <div className="v">{formatarMoeda(h.valor)}</div>}
            </li>
          ))}
        </ul>
      )}

      {!cliente.pendente && !online && !aviso && (
        <div className="aviso" role="status">
          {MSG_CLIENTES.semConexao}
        </div>
      )}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
          {oferecerDesativar && cliente.ativo && (
            <>
              {" "}
              <button type="button" className="lnk" disabled={ocupado} onClick={() => void alternar()}>
                Desativar
              </button>
            </>
          )}
        </div>
      )}

      {cliente.pendente ? null : confirmando ? (
        <div className="confirma" role="alertdialog" aria-label="Confirmar remoção">
          <p>Remover este cliente apaga os dados dele de forma definitiva. Deseja remover?</p>
          <div className="form-acoes">
            <button type="button" className="btn ghost" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
            <button type="button" className="btn perigo" disabled={ocupado} onClick={() => void remover()}>
              Remover
            </button>
          </div>
        </div>
      ) : (
        <div className="acoes-linha">
          <button type="button" className="btn" disabled={ocupado} onClick={onEditar}>
            Editar
          </button>
          <button type="button" className="btn ghost" disabled={ocupado} onClick={() => void alternar()}>
            {cliente.ativo ? "Desativar" : "Reativar"}
          </button>
          <button
            type="button"
            className="btn ghost perigo-borda"
            disabled={ocupado}
            onClick={() => {
              setAviso("");
              setOferecerDesativar(false);
              setConfirmando(true);
            }}
          >
            Remover
          </button>
        </div>
      )}
    </section>
  );
}
