"use client";

/** Campo de senha com o controle Mostrar e Ocultar. O estado de visibilidade vem de fora para agir em vários campos. */
export default function CampoSenha({
  id,
  rotulo,
  valor,
  aoMudar,
  visivel,
  aoAlternar,
  autoComplete = "new-password",
  comControle = true,
  maxLength,
  margemTopo,
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  visivel: boolean;
  aoAlternar?: () => void;
  autoComplete?: string;
  comControle?: boolean;
  maxLength?: number;
  margemTopo?: number;
}) {
  return (
    <>
      <label htmlFor={id} style={margemTopo ? { marginTop: margemTopo } : undefined}>
        {rotulo}
      </label>
      <div className="pw">
        <input
          id={id}
          className="f"
          type={visivel ? "text" : "password"}
          autoComplete={autoComplete}
          maxLength={maxLength}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
        />
        {comControle && (
          <button
            type="button"
            onClick={aoAlternar}
            aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
          >
            {visivel ? "Ocultar" : "Mostrar"}
          </button>
        )}
      </div>
    </>
  );
}
