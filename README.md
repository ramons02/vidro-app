# vidro-app

App da Arte Vidros (PWA para celular e tablet, com versão web): site institucional em `/` e sistema da equipe em `/sistema`.

Stack: **Next.js (App Router) com TypeScript em modo estrito**. Especificações em `../vidro-docs/specs`; o protótipo de referência fica em `../vidro-docs/prototipo` e o protótipo estático antigo em `prototipo/`.

## Executar

```text
npm install
npm run dev      # http://localhost:3000
npm run lint
npx tsc --noEmit
npm run build
```

Regras do projeto: telas verificadas em 320, 390 e 820 px, textos em português do Brasil, sem emoji.

Primeiro recurso a implementar: HU-01, Entrar no sistema (`../vidro-docs/specs/001-hu-01-entrar-no-sistema`).

## Site institucional (HU-24)

A rota `/` é pública e não chama a API. Os textos ficam em `src/config/conteudo.ts`. Os contatos vêm de variáveis de ambiente lidas no servidor, todas opcionais (valor ausente ou inválido: o item não aparece):

| Variável | Formato |
|---|---|
| `SITE_WHATSAPP` | 10 ou 11 dígitos com DDD |
| `SITE_TELEFONE` | 10 ou 11 dígitos com DDD |
| `SITE_EMAIL` | e-mail válido |
| `SITE_ENDERECO` | texto de até 200 caracteres |
| `SITE_INSTAGRAM` | URL `https://` |
| `SITE_FACEBOOK` | URL `https://` |
| `SITE_URL` | URL pública do site, opcional, usada nos metadados de compartilhamento |

Os valores reais ficam só no `.env` do servidor, fora do git. Os exemplos fictícios ficam em `vidro-infra/.env.exemplo`.

Os testes e2e do site usam um segundo servidor (porta `PW_PORTA + 1`) com contatos fictícios; veja `playwright.config.ts`.
