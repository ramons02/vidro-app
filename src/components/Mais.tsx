import Link from "next/link";
import Icone, { type NomeIcone } from "./Icone";

const MODULOS: { href: string; titulo: string; descricao: string; icone: NomeIcone }[] = [
  { href: "/sistema/orcamentos", titulo: "Orçamentos", descricao: "Acompanhar, aprovar e recusar", icone: "layers" },
  { href: "/sistema/orcamentos/novo", titulo: "Novo orçamento", descricao: "Vidro com instalação", icone: "calc" },
  { href: "/sistema/clientes", titulo: "Clientes", descricao: "Cadastro e histórico", icone: "users" },
  { href: "/sistema/materiais", titulo: "Materiais", descricao: "Preços e unidades", icone: "box" },
  { href: "/sistema/linhas-aluminio", titulo: "Linhas de alumínio", descricao: "Preço, trespasse e desconto", icone: "ruler" },
  { href: "/sistema/tipologias", titulo: "Tipologias", descricao: "Projetos prontos de vidro e alumínio", icone: "layers" },
  { href: "/sistema/estoque", titulo: "Estoque", descricao: "Entradas, saídas e itens abaixo do mínimo", icone: "box" },
  { href: "/sistema/compras", titulo: "Lista de compras", descricao: "O que comprar, por fornecedor, com Excel", icone: "box" },
  { href: "/sistema/agenda", titulo: "Agenda", descricao: "Medições e instalações marcadas", icone: "ruler" },
  { href: "/sistema/financeiro", titulo: "Financeiro", descricao: "Lucro, saldo e lançamentos por obra", icone: "box" },
  { href: "/sistema/documentos", titulo: "Contratos e recibos", descricao: "Gerar do orçamento aprovado, com PDF e WhatsApp", icone: "layers" },
  { href: "/sistema/faturamento", titulo: "Faturamento do MEI", descricao: "Limite anual e vendas feitas fora do sistema", icone: "box" },
  { href: "/sistema/vidracaria", titulo: "Dados da vidraçaria", descricao: "Nome, CNPJ e endereço dos documentos", icone: "box" },
  { href: "/sistema/privacidade", titulo: "Privacidade", descricao: "Proteção de dados e pedidos dos titulares (LGPD)", icone: "box" },
  { href: "/sistema/usuarios", titulo: "Usuários", descricao: "Administradores do sistema", icone: "users" },
];

/** Menu Mais: atalhos para os módulos do sistema. Cresce a cada entrega. */
export default function Mais() {
  return (
    <>
      <h2>Mais</h2>
      <p className="sub">Todos os módulos do sistema</p>
      <div className="mais-grid">
        {MODULOS.map((m) => (
          <Link key={m.href} href={m.href}>
            <Icone nome={m.icone} />
            {m.titulo}
            <small>{m.descricao}</small>
          </Link>
        ))}
      </div>
    </>
  );
}
