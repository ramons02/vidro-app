import type { Metadata } from "next";
import SessaoGuarda from "@/components/SessaoGuarda";
import "./sistema.css";

export const metadata: Metadata = {
  title: "Sistema | Arte Vidros",
  robots: { index: false, follow: false },
};

export default function SistemaLayout({ children }: { children: React.ReactNode }) {
  return <SessaoGuarda>{children}</SessaoGuarda>;
}
