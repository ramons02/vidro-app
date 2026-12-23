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
