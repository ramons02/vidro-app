import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

/** Aviso de privacidade completo (HU-35): página pública e estática, sem login, sem dado real e sem chamada à API. */
export const metadata: Metadata = {
  title: "Aviso de privacidade | Arte Vidros",
  description: "Como a Arte Vidros trata os dados pessoais de clientes, conforme a Lei Geral de Proteção de Dados (LGPD).",
};

const DIREITOS = [
  "confirmar que tratamos seus dados e acessá-los;",
  "corrigir dados incompletos, inexatos ou desatualizados;",
  "pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários, excessivos ou tratados fora da lei;",
  "pedir a portabilidade dos dados a outro fornecedor, nos termos da regulamentação;",
  "pedir a eliminação dos dados tratados com o seu consentimento, quando houver;",
  "saber com quem compartilhamos seus dados;",
  "ser informado sobre a possibilidade de não consentir e sobre as consequências, quando o consentimento for a base;",
  "revogar o consentimento, quando houver;",
  "reclamar à Autoridade Nacional de Proteção de Dados (ANPD).",
];

export default function PaginaPrivacidade() {
  return (
    <>
      <header className="s-head">
        <Link className="s-brand" href="/" aria-label="Arte Vidros, página inicial">
          <Image src="/logo.png" alt="" width={36} height={36} />
          <span>Arte Vidros</span>
        </Link>
      </header>
      <main id="conteudo" className="s-priv">
        <h1>Aviso de privacidade</h1>
        <p className="s-lead">
          Este aviso explica, em linguagem simples, como a Arte Vidros trata os dados pessoais de quem pede um orçamento
          ou contrata um serviço, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, a LGPD).
        </p>

        <section aria-labelledby="p-controlador">
          <h2 id="p-controlador">Quem é o controlador</h2>
          <p>
            O controlador, isto é, quem decide como seus dados são tratados, é a Arte Vidros, vidraçaria que elabora o
            orçamento e executa o serviço. A razão social e o CNPJ constam no cabeçalho e no rodapé da proposta, do
            contrato e do recibo que você recebe.
          </p>
        </section>

        <section aria-labelledby="p-dados">
          <h2 id="p-dados">Quais dados tratamos</h2>
          <ul>
            <li>nome;</li>
            <li>contato (telefone e e-mail), quando você informa;</li>
            <li>CPF ou CNPJ e endereço, quando são necessários para o contrato, o recibo ou a nota fiscal;</li>
            <li>dados do orçamento (medidas, produtos, valores e condições);</li>
            <li>a assinatura que você faz na proposta, quando aceita o orçamento por meio digital.</li>
          </ul>
          <p>
            Tratamos só o que é necessário para cada etapa. O PDF do orçamento mostra apenas o seu nome como dado pessoal.
          </p>
        </section>

        <section aria-labelledby="p-finalidade">
          <h2 id="p-finalidade">Para que usamos</h2>
          <ul>
            <li>elaborar e enviar o orçamento;</li>
            <li>executar o serviço contratado, incluindo medição, produção e instalação;</li>
            <li>emitir contrato, recibo e documentos fiscais;</li>
            <li>cumprir obrigações legais, fiscais e contábeis;</li>
            <li>atender pedidos e dúvidas que você fizer.</li>
          </ul>
        </section>

        <section aria-labelledby="p-base">
          <h2 id="p-base">Em que a lei se apoia</h2>
          <p>
            Em termos gerais, tratamos os dados para executar o contrato ou os procedimentos que o antecedem (como o
            orçamento), para cumprir obrigação legal ou regulatória e, quando couber, para atender a um interesse legítimo
            da vidraçaria que respeite os seus direitos. Se algum uso depender do seu consentimento, pediremos de forma
            clara.
          </p>
        </section>

        <section aria-labelledby="p-guarda">
          <h2 id="p-guarda">Por quanto tempo guardamos</h2>
          <p>
            Guardamos os dados pelo prazo exigido pela legislação fiscal e contratual. Depois disso, eles são eliminados
            ou anonimizados, salvo se a lei permitir ou exigir que continuem guardados.
          </p>
        </section>

        <section aria-labelledby="p-compartilha">
          <h2 id="p-compartilha">Com quem compartilhamos</h2>
          <p>
            Não vendemos dados. Usamos prestadores que atuam como operadores, em nosso nome e sob nossas instruções, como
            os de hospedagem do sistema e de envio de e-mail. Também podemos compartilhar dados com a autoridade, quando a
            lei exigir, e com o contador, para obrigações fiscais.
          </p>
        </section>

        <section aria-labelledby="p-seguranca">
          <h2 id="p-seguranca">Como protegemos</h2>
          <p>
            Os dados pessoais ficam cifrados, o acesso ao sistema é restrito a pessoas autorizadas e a comunicação usa
            conexão segura. Mesmo assim, nenhum sistema é totalmente livre de risco; se houver um incidente que afete você,
            avisaremos como a lei determina.
          </p>
        </section>

        <section aria-labelledby="p-direitos">
          <h2 id="p-direitos">Seus direitos</h2>
          <p>Pelo artigo 18 da LGPD, você pode, a qualquer momento e mediante pedido:</p>
          <ul>
            {DIREITOS.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="p-contato">
          <h2 id="p-contato">Como exercer seus direitos e falar conosco</h2>
          <p>
            Use o contato de privacidade informado no rodapé da proposta, do contrato ou do recibo. Se ele não aparecer,
            fale com a Arte Vidros pelos canais de atendimento do <Link href="/">site</Link>. Responderemos dentro do
            prazo previsto em lei.
          </p>
        </section>
      </main>
    </>
  );
}
