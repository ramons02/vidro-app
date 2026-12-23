"use client";
import { useEffect } from "react";

/**
 * Registra o service worker em produção (HU-22, FR-001). Uma nova versão fica esperando e passa a valer na próxima
 * abertura do app, sem apagar a fila nem os rascunhos do aparelho (FR-021).
 */
export default function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}
