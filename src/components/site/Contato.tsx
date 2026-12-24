import PedirOrcamento from "@/components/site/PedirOrcamento";
import { formatarTelefone, temContato, type ContatosSite } from "@/config/contatos";

const EXTERNO = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function Contato({ contatos }: { contatos: ContatosSite }) {
  if (!temContato(contatos)) return null;
  const { whatsapp, telefone, email, endereco, instagram, facebook } = contatos;
  return (
    <section className="s-sec" id="contato">
      <h2>Fale com a gente</h2>
      <ul className="s-contatos">
        {whatsapp && (
          <li>
            <span>WhatsApp</span>
            <a href={`https://wa.me/55${whatsapp}`} {...EXTERNO}>
              {formatarTelefone(whatsapp)}
            </a>
          </li>
        )}
        {telefone && (
          <li>
            <span>Telefone</span>
            <a href={`tel:+55${telefone}`}>{formatarTelefone(telefone)}</a>
          </li>
        )}
        {email && (
          <li>
            <span>E-mail</span>
            <a href={`mailto:${email}`}>{email}</a>
          </li>
        )}
        {endereco && (
          <li>
            <span>Endereço</span>
            <address>{endereco}</address>
          </li>
        )}
        {(instagram || facebook) && (
          <li>
            <span>Redes sociais</span>
            <div className="s-redes">
              {instagram && (
                <a href={instagram} {...EXTERNO}>
                  Instagram
                </a>
              )}
              {facebook && (
                <a href={facebook} {...EXTERNO}>
                  Facebook
                </a>
              )}
            </div>
          </li>
        )}
      </ul>
      {contatos.whatsapp && (
        <p className="s-contato-cta">
          <PedirOrcamento contatos={contatos} className="s-btn" />
        </p>
      )}
    </section>
  );
}
