"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { buscarProjetoPublico, urlFotoPublica } from "@/lib/projeto3d/publicoApi";
import { MSG_3D, type ItemProjeto3d, type ProjetoPublico } from "@/lib/projeto3d/tipos";
import { temWebgl } from "@/lib/projeto3d/webgl";
import ListaFerragens from "./ListaFerragens";
import "./projeto3d.css";

/** A biblioteca 3D só é baixada nesta rota e na tela de posicionamento: o resto do sistema não paga por ela. */
const Cena3d = dynamic(() => import("./Cena3d"), { ssr: false, loading: () => <div className="cena3d" aria-busy="true" /> });

type Estado = { fase: "carregando" } | { fase: "erro"; tipo: "invalido" | "rede" | "erro" } | { fase: "ok"; projeto: ProjetoPublico };

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Medidas({ item }: { item: ItemProjeto3d }) {
  return (
    <dl className="p3d-medidas" aria-label="Medidas">
      <dt>Peça</dt>
      <dd>{item.rotulo}</dd>
      <dt>Largura</dt>
      <dd>{fmt(item.larguraCm)} cm</dd>
      <dt>Altura</dt>
      <dd>{fmt(item.alturaCm)} cm</dd>
      <dt>Quantidade</dt>
      <dd>{item.quantidade}</dd>
      <dt>Vidro</dt>
      <dd>{item.vidro}</dd>
      {item.folhas ? (
        <>
          <dt>Folhas</dt>
          <dd>{item.folhas}</dd>
        </>
      ) : null}
      {item.corPerfil ? (
        <>
          <dt>Cor do perfil</dt>
          <dd>{item.corPerfil}</dd>
        </>
      ) : null}
    </dl>
  );
}

/**
 * Visualização pública do projeto 3D (HU-28): o cliente abre o link sem login. Nenhuma chamada autenticada, nenhum dado
 * pessoal, nenhum armazenamento no aparelho e nenhuma biblioteca de terceiros além da que é servida pelo próprio app.
 */
export default function Projeto3dPublico({ token }: { token: string }) {
  const [estado, setEstado] = useState<Estado>({ fase: "carregando" });
  const [indice, setIndice] = useState(0);
  const [reinicio, setReinicio] = useState(0);
  const [noAmbiente, setNoAmbiente] = useState(false);
  const [explodir, setExplodir] = useState(false);
  const [webgl, setWebgl] = useState(true);

  const carregar = useCallback(async () => {
    setEstado({ fase: "carregando" });
    const r = await buscarProjetoPublico(token);
    setEstado(r.ok ? { fase: "ok", projeto: r.dados } : { fase: "erro", tipo: r.tipo });
  }, [token]);

  useEffect(() => {
    // Busca inicial da rota pública: a carga acontece depois de montar, no aparelho do cliente.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
    setWebgl(temWebgl());
  }, [carregar]);

  if (estado.fase === "carregando") return <Casca><p className="p3d-msg" role="status">Carregando...</p></Casca>;

  if (estado.fase === "erro") {
    const texto = estado.tipo === "invalido" ? MSG_3D.invalido : estado.tipo === "rede" ? MSG_3D.semConexao : MSG_3D.falha;
    return (
      <Casca>
        <div className="p3d-msg" role="alert">
          <p>{texto}</p>
          {estado.tipo !== "invalido" && (
            <button type="button" className="p3d-btn cheio" onClick={() => void carregar()}>
              Tentar novamente
            </button>
          )}
        </div>
      </Casca>
    );
  }

  const { projeto } = estado;
  const amb = projeto.ambiente && projeto.itens[projeto.ambiente.indiceItem] ? projeto.ambiente : null;
  const emAmbiente = webgl && noAmbiente && amb !== null;
  const item = emAmbiente && amb ? projeto.itens[amb.indiceItem] : (projeto.itens[indice] ?? projeto.itens[0]);

  return (
    <Casca empresa={projeto.empresa}>
      <h1>Projeto em 3D</h1>
      <p className="p3d-item">{item.rotulo}</p>
      {!webgl ? (
        <p className="p3d-aviso" role="status" data-sem-webgl>
          {MSG_3D.semWebgl}
        </p>
      ) : (
        <Cena3d
          item={item}
          explodir={explodir}
          reinicio={reinicio}
          onFalha={() => setWebgl(false)}
          ambiente={
            emAmbiente && amb
              ? { fotoUrl: urlFotoPublica(token), larguraPx: amb.larguraPx, alturaPx: amb.alturaPx, posicao: amb }
              : null
          }
        />
      )}
      {webgl && (
        <div className="p3d-controles">
          {!emAmbiente && projeto.itens.length > 1 && (
            <div>
              <label htmlFor="p3d-item">Item</label>
              <select id="p3d-item" value={indice} onChange={(e) => setIndice(Number(e.target.value))}>
                {projeto.itens.map((_, i) => (
                  <option key={i} value={i}>
                    Item {i + 1} de {projeto.itens.length}
                  </option>
                ))}
              </select>
            </div>
          )}
          {!emAmbiente && (
            <button type="button" className="p3d-btn" onClick={() => setReinicio((n) => n + 1)}>
              Reiniciar vista
            </button>
          )}
          <button type="button" className="p3d-btn" aria-pressed={explodir} onClick={() => setExplodir((v) => !v)}>
            Afastar as peças
          </button>
          {amb && (
            <button type="button" className="p3d-btn cheio" onClick={() => setNoAmbiente((v) => !v)}>
              {emAmbiente ? "Ver só a peça" : "Ver no ambiente"}
            </button>
          )}
        </div>
      )}
      <Medidas item={item} />
      <ListaFerragens item={item} />
      <p className="p3d-nota">{MSG_3D.ilustracao}</p>
    </Casca>
  );
}

function Casca({ children, empresa }: { children: React.ReactNode; empresa?: string }) {
  return (
    <div className="p3d">
      <header className="p3d-topo">
        {/* Logo do app, servida pela mesma origem. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-completa-branca.png" alt="Arte Vidros" />
        {empresa ? <span>{empresa}</span> : null}
      </header>
      <main className="p3d-main">{children}</main>
    </div>
  );
}
