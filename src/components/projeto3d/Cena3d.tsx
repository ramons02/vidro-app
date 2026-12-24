"use client";
import { useEffect, useRef } from "react";
import { estiloMarcador, moverPara, projetarAmbiente } from "@/lib/projeto3d/ambiente";
import { corDoPerfil, corDoVidro, montarModelo } from "@/lib/projeto3d/modelo";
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
  ambiente?: AmbienteCena | null;
  /** Cada incremento volta a câmera para a vista inicial. */
  reinicio: number;
  /** O navegador não conseguiu criar o contexto 3D. */
  onFalha?: () => void;
};

type Controle = { atualizar: () => void; reiniciar: () => void };

const GRAU = Math.PI / 180;

/**
 * Peça em 3D no navegador, com `three` carregado só aqui (a rota pública e a tela de posicionamento). Sem ambiente: câmera
 * em órbita (girar e aproximar, com limites). Com ambiente: a foto é o fundo e a peça vai num canvas transparente por cima,
 * em câmera ortográfica, na posição relativa à foto (research D2).
 */
export default function Cena3d({ item, ambiente, reinicio, onFalha }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controle = useRef<Controle | null>(null);
  const posicao = useRef<Posicao | null>(ambiente?.posicao ?? null);
  const falha = useRef(onFalha);
  const emAmbiente = !!ambiente;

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
      renderer.setClearColor(emAmbiente ? 0x000000 : 0xeef3f8, emAmbiente ? 0 : 1);

      const modelo = montarModelo(item);
      const grupo = new THREE.Group();
      const geometrias: { dispose: () => void }[] = [];
      const materiais: { dispose: () => void }[] = [];
      const perfil = new THREE.MeshStandardMaterial({ color: corDoPerfil(item.corPerfil), metalness: 0.45, roughness: 0.5 });
      const v = corDoVidro(item.vidro);
      const vidro = new THREE.MeshStandardMaterial({ color: v.cor, transparent: true, opacity: v.opacidade, roughness: 0.1, metalness: 0.1, depthWrite: false });
      materiais.push(perfil, vidro);
      for (const p of modelo.pecas) {
        const g = new THREE.BoxGeometry(p.tamanho[0], p.tamanho[1], p.tamanho[2]);
        geometrias.push(g);
        const m = new THREE.Mesh(g, p.papel === "vidro" ? vidro : perfil);
        m.position.set(...p.centro);
        if (p.papel === "vidro") m.renderOrder = 1;
        grupo.add(m);
      }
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
          const dist = (Math.max(modelo.alturaCm / 2 / t, modelo.larguraCm / 2 / (t * (w / h))) + modelo.profundidadeCm) * 1.3;
          cam.position.set(dist * 0.3, dist * 0.18, dist * 0.93).setLength(dist);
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
        controle.current = { atualizar: ajustar, reiniciar: () => {} };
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
  }, [item, emAmbiente]);

  if (!ambiente) {
    return (
      <div ref={caixa} className="cena3d" data-cena="peca">
        <canvas ref={canvas} role="img" aria-label={`Modelo 3D: ${item.rotulo}`} />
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
      <canvas ref={canvas} role="img" aria-label={`Modelo 3D sobre a foto: ${item.rotulo}`} />
      <div className="cena3d-marcador" data-marcador-peca aria-hidden="true" style={marcador} />
    </div>
  );
}
