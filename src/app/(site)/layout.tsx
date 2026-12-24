import "./site.css";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <a className="s-pular" href="#conteudo">
        Ir para o conteúdo
      </a>
      {children}
    </div>
  );
}
