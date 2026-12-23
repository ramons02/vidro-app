import type { Regra } from "@/lib/auth/politicaSenha";

/** Checklist das regras de senha, com a marca de cumprida ou pendente. Usado na troca e na recuperação. */
export default function RegrasSenha({ regras }: { regras: Regra[] }) {
  return (
    <ul className="regras" aria-label="Regras da senha">
      {regras.map((r) => (
        <li key={r.id} className={r.ok ? "ok" : ""}>
          <span aria-hidden="true">{r.ok ? "✓" : "○"}</span> {r.texto}
          <span className="sr-only">{r.ok ? " (cumprida)" : " (pendente)"}</span>
        </li>
      ))}
    </ul>
  );
}
