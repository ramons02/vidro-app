"use client";
import { useEffect, useMemo, useRef } from "react";
import { estiloMarcador, moverPara, projetarAmbiente } from "@/lib/projeto3d/ambiente";
import { afastamento, COR_FERRAGEM, COR_VEDACAO, corDoPerfil, corDoVidro, montarModelo, rotuloDaFamilia, type FamiliaMaquete, type Peca } from "@/lib/projeto3d/maquete";
import type { ItemProjeto3d, Posicao } from "@/lib/projeto3d/tipos";

export type AmbienteCena = {
  fotoUrl: string;
  larguraPx: number;
  alturaPx: number;
  posicao: Posicao;
  /** Presente só na tela de posicionamento: arrastar a peça sobre a foto. */
  onMover?: (x: number, y: number) => void;
};

type Props = {
  item: ItemProjeto3d;
  /** Ver a peça como outro modelo (só na tela do sistema). */
  como?: FamiliaMaquete | null;
  /** Visão explodida: afasta as peças (HU-33, FR-009). */
  explodir?: boolean;
  ambiente?: AmbienteCena | null;
  /** Cada incremento volta a câmera para a vista inicial. */
  reinicio: number;
  /** O navegador não conseguiu criar o contexto 3D. */
  onFalha?: () => void;
};

type Controle = { atualizar: () => void; reiniciar: () => void; explodir: (f: number) => void };

const GRAU = Math.PI / 180;

/**
 * Peça em 3D no navegador, com `three` carregado só aqui (a rota pública e a tela de posicionamento). Sem ambiente: câmera
 * em órbita (girar e aproximar, com limites). Com ambiente: a foto é o fundo e a peça vai num canvas transparente por cima,
 * em câmera ortográfica, na posição relativa à foto (research D2).
 */
export default function Cena3d({ item, como, explodir = false, ambiente, reinicio, onFalha }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controle = useRef<Controle | null>(null);
  const posicao = useRef<Posicao | null>(ambiente?.posicao ?? null);
  const falha = useRef(onFalha);
  const emAmbiente = !!ambiente;
  const modelo = useMemo(() => montarModelo(item, como), [item, como]);
  const fator = useRef(explodir ? 1 : 0);

  useEffect(() => {
    falha.current = onFalha;
  });

  useEffect(() => {
    posicao.current = ambiente?.posicao ?? null;
    controle.current?.atualizar();
  }, [ambiente?.posicao]);

  useEffect(() => {
    controle.current?.reiniciar();
  }, [reinicio]);

  useEffect(() => {
    fator.current = explodir ? 1 : 0;
    controle.current?.explodir(fator.current);
  }, [explodir]);

  useEffect(() => {
    let vivo = true;
    let limpar = () => {};
    (async () => {
      const THREE = await import("three");
      const alvo = canvas.current;
      const area = caixa.current;
      if (!vivo || !alvo || !area) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: alvo, antialias: true, alpha: emAmbiente });
      } catch {
        falha.current?.();
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(emAmbiente ? 0x000000 : 0xd5dde6, emAmbiente ? 0 : 1);

      const grupo = new THREE.Group();
      const geometrias: { dispose: () => void }[] = [];
      const materiais: { dispose: () => void }[] = [];
      const metal = (cor: string, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color: cor, metalness, roughness });
      const v = corDoVidro(item.vidro);
      const trans = (cor: string, opacidade: number) => new THREE.MeshStandardMaterial({ color: cor, transparent: true, opacity: opacidade, roughness: 0.1, metalness: 0.1, depthWrite: false });
      const porPapel: Record<Peca["papel"], InstanceType<typeof THREE.MeshStandardMaterial>> = {
        marco: metal(corDoPerfil(item.corPerfil), 0.45, 0.5),
        trilho: metal(corDoPerfil(item.corPerfil), 0.45, 0.5),
        perfilFolha: metal(corDoPerfil(item.corPerfil), 0.45, 0.5),
        vidro: trans(v.cor, v.opacidade),
        espelho: metal("#c7d0d6", 0.85, 0.12),
        ferragem: metal(COR_FERRAGEM, 0.8, 0.35),
        vedacao: metal(COR_VEDACAO, 0.1, 0.9),
        borda: trans("#eaf8fb", 0.75),
      };
      materiais.push(...Object.values(porPapel));
      const linha = new THREE.LineBasicMaterial({ color: 0x20262e, transparent: true, opacity: 0.55 });
      const linhaVidro = new THREE.LineBasicMaterial({ color: 0x4f7c8c, transparent: true, opacity: 0.8 });
      materiais.push(linha, linhaVidro);
      // Geometrias reaproveitadas por forma e medida: poucas geometrias para o celular (FR-012).
      const cacheG = new Map<string, { g: import("three").BufferGeometry; e: InstanceType<typeof THREE.EdgesGeometry> }>();
      const geometriaDe = (p: Peca) => {
        const chave = `${p.forma}:${p.eixo ?? ""}:${p.tamanho.map((n) => n.toFixed(3)).join(",")}`;
        let c = cacheG.get(chave);
        if (!c) {
          let g: import("three").BufferGeometry;
          if (p.forma === "caixa") g = new THREE.BoxGeometry(p.tamanho[0], p.tamanho[1], p.tamanho[2]);
          else {
            const comp = p.eixo === "x" ? p.tamanho[0] : p.eixo === "y" ? p.tamanho[1] : p.tamanho[2];
            const diam = p.eixo === "x" ? p.tamanho[1] : p.tamanho[0];
            g = new THREE.CylinderGeometry(diam / 2, diam / 2, comp, 20);
            if (p.eixo === "z") g.rotateX(Math.PI / 2);
            if (p.eixo === "x") g.rotateZ(Math.PI / 2);
          }
          c = { g, e: new THREE.EdgesGeometry(g, 30) };
          geometrias.push(c.g, c.e);
          cacheG.set(chave, c);
        }
        return c;
      };
      const malhas: { grupo: InstanceType<typeof THREE.Group>; peca: Peca }[] = [];
      for (const p of modelo.pecas) {
        const { g, e } = geometriaDe(p);
        const unidade = new THREE.Group();
        const m = new THREE.Mesh(g, porPapel[p.papel]);
        if (p.papel === "vidro" || p.papel === "borda") m.renderOrder = 1;
        unidade.add(m);
        if (p.papel !== "borda" && p.papel !== "vedacao") unidade.add(new THREE.LineSegments(e, p.papel === "vidro" ? linhaVidro : linha));
        unidade.rotation.set(0, p.giro ?? 0, p.incl ?? 0);
        unidade.position.set(...p.centro);
        grupo.add(unidade);
        malhas.push({ grupo: unidade, peca: p });
      }
      const aplicarExplosao = (f: number) => {
        for (const { grupo: u, peca } of malhas) {
          const d = afastamento(modelo, peca, f);
          u.position.set(peca.centro[0] + d[0], peca.centro[1] + d[1], peca.centro[2] + d[2]);
        }
      };
      aplicarExplosao(fator.current);
      const cena = new THREE.Scene();
      cena.add(grupo);
      cena.add(new THREE.AmbientLight(0xffffff, 1.6));
      const luz = new THREE.DirectionalLight(0xffffff, 2.2);
      luz.position.set(-200, 300, 400);
      cena.add(luz);
      const luz2 = new THREE.DirectionalLight(0xffffff, 0.8);
      luz2.position.set(250, -100, 200);
      cena.add(luz2);

      const tam = () => ({ w: Math.max(1, area.clientWidth), h: Math.max(1, area.clientHeight) });
      let desenhar: () => void;
      let encerrarControles = () => {};
      let ajustar: () => void;

      if (emAmbiente) {
        const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
        cam.position.set(0, 0, 1000);
        desenhar = () => renderer.render(cena, cam);
        ajustar = () => {
          const { w, h } = tam();
          renderer.setSize(w, h, false);
          const p = posicao.current;
          if (!p) return;
          const r = projetarAmbiente(p, modelo.larguraCm, w, h);
          cam.left = (-w / 2) * r.cmPorPx;
          cam.right = (w / 2) * r.cmPorPx;
          cam.top = (h / 2) * r.cmPorPx;
          cam.bottom = (-h / 2) * r.cmPorPx;
          cam.updateProjectionMatrix();
          grupo.position.set(r.centroXCm, r.centroYCm, 0);
          grupo.rotation.set(0, p.giro * GRAU, -p.rotacao * GRAU);
          desenhar();
        };
      } else {
        const cam = new THREE.PerspectiveCamera(35, 1, 1, 100000);
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        if (!vivo) {
          renderer.dispose();
          return;
        }
        const controles = new OrbitControls(cam, alvo);
        controles.enablePan = false;
        controles.enableDamping = false;
        controles.minAzimuthAngle = -75 * GRAU;
        controles.maxAzimuthAngle = 75 * GRAU;
        controles.minPolarAngle = 20 * GRAU;
        controles.maxPolarAngle = 120 * GRAU;
        desenhar = () => renderer.render(cena, cam);
        controles.addEventListener("change", desenhar);
        encerrarControles = () => controles.dispose();
        const enquadrar = () => {
          const { w, h } = tam();
          const t = Math.tan((cam.fov * GRAU) / 2);
          const alto = modelo.vista === "superior" ? Math.max(modelo.alturaCm, modelo.profundidadeCm) : modelo.alturaCm;
          const dist = (Math.max(alto / 2 / t, modelo.larguraCm / 2 / (t * (w / h))) + modelo.profundidadeCm) * 1.3;
          if (modelo.vista === "superior") cam.position.set(dist * 0.2, dist * 0.7, dist * 0.68).setLength(dist);
          else cam.position.set(dist * 0.3, dist * 0.18, dist * 0.93).setLength(dist);
          controles.minDistance = dist * 0.35;
          controles.maxDistance = dist * 2;
          controles.target.set(0, 0, 0);
          controles.update();
          controles.saveState();
        };
        ajustar = () => {
          const { w, h } = tam();
          renderer.setSize(w, h, false);
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          desenhar();
        };
        controle.current = {
          atualizar: () => {},
          explodir: (f) => {
            aplicarExplosao(f);
            desenhar();
          },
          reiniciar: () => {
            controles.reset();
            desenhar();
          },
        };
        ajustar();
        enquadrar();
        desenhar();
      }
      if (emAmbiente) {
        controle.current = {
          atualizar: ajustar,
          reiniciar: () => {},
          explodir: (f) => {
            aplicarExplosao(f);
            desenhar();
          },
        };
        ajustar();
      }
      const obs = new ResizeObserver(() => ajustar());
      obs.observe(area);

      limpar = () => {
        obs.disconnect();
        encerrarControles();
        controle.current = null;
        geometrias.forEach((g) => g.dispose());
        materiais.forEach((m) => m.dispose());
        renderer.dispose();
      };
      if (!vivo) limpar();
    })().catch(() => {
      if (vivo) falha.current?.();
    });
    return () => {
      vivo = false;
      limpar();
    };
  }, [item, modelo, emAmbiente]);

  const rotuloAcessivel = `Maquete 3D: ${item.rotulo}, modelo ${rotuloDaFamilia(modelo.familia)}, ${modelo.larguraCm} por ${item.alturaCm} centímetros.`;
  if (!ambiente) {
    return (
      <div ref={caixa} className="cena3d" data-cena="peca">
        <canvas ref={canvas} role="img" aria-label={rotuloAcessivel} />
      </div>
    );
  }

  const mover = ambiente.onMover;
  function arrastar(e: React.PointerEvent<HTMLDivElement>) {
    if (!mover) return;
    if (e.type === "pointermove" && !(e.buttons & 1)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = moverPara(e.clientX, e.clientY, r);
    mover(p.x, p.y);
  }
  const marcador = { ...estiloMarcador(ambiente.posicao), aspectRatio: `${item.larguraCm} / ${item.alturaCm}` };

  return (
    <div
      ref={caixa}
      className={`cena3d cena3d-ambiente${mover ? " editavel" : ""}`}
      data-ambiente-foto
      style={{ aspectRatio: `${ambiente.larguraPx} / ${ambiente.alturaPx}` }}
      onPointerDown={(e) => {
        if (!mover) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        arrastar(e);
      }}
      onPointerMove={arrastar}
    >
      {/* A foto vem de rota própria e pode ser privada (blob); next/image não se aplica. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ambiente.fotoUrl} alt="Foto do local" referrerPolicy="no-referrer" draggable={false} />
      <canvas ref={canvas} role="img" aria-label={`${rotuloAcessivel} Sobre a foto do local.`} />
      <div className="cena3d-marcador" data-marcador-peca aria-hidden="true" style={marcador} />
    </div>
  );
}
