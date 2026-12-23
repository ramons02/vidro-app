const caminhos = {
  home: "M3 11l9-8 9 8M5 10v10h14V10",
  users: "M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14c2 .6 3.3 2.5 3.5 6",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
} as const;

export type NomeIcone = keyof typeof caminhos;

export default function Icone({ nome }: { nome: NomeIcone }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      {nome === "users" && <circle cx="9" cy="8" r="3.5" />}
      <path d={caminhos[nome]} />
    </svg>
  );
}
